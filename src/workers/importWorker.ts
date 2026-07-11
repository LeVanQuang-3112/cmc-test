/// <reference lib="webworker" />
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { v4 as uuidv4 } from 'uuid';
import { addBatch, patchSession, saveSession } from '@/lib/importDb';
import { importRowSchema } from '@/features/documents/validation';
import type { Document } from '@/types/document';

/**
 * Parses an import file off the main thread, validates each row with zod,
 * and checkpoints valid rows into IndexedDB in batches so an interrupted
 * import can be resumed after a page reload.
 *
 * - CSV: streamed with PapaParse chunking — the file is never fully loaded
 *   into memory, so hundreds of thousands of rows are fine.
 * - Excel (.xlsx/.xls): parsed with SheetJS. The format is a zip archive and
 *   cannot be streamed, so the whole sheet is read into worker memory first —
 *   fine for tens of thousands of rows; prefer CSV for very large files.
 */

export interface StartMessage {
  type: 'start';
  file: File;
  sessionId: string;
  defaultCreatedBy: string;
  /** When set (STAFF role), the file's createdBy column is ignored. */
  forceCreatedBy?: string;
}

export interface InvalidRow {
  rowIndex: number;
  /** Raw values from the file so the report is actionable. */
  code: string;
  title: string;
  errors: string[];
}

export type WorkerOutMessage =
  | {
      type: 'progress';
      processed: number;
      validCount: number;
      invalidCount: number;
      /** 0..1 — byte cursor (CSV) or row cursor (Excel). */
      progress: number;
      invalidRows: InvalidRow[];
    }
  | {
      type: 'done';
      processed: number;
      validCount: number;
      invalidCount: number;
      batchCount: number;
    }
  | { type: 'error'; message: string };

const BATCH_SIZE = 1000;
const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (event: MessageEvent<StartMessage>) => {
  if (event.data.type === 'start') {
    void run(event.data).catch((e: unknown) => {
      scope.postMessage({
        type: 'error',
        message: e instanceof Error ? e.message : 'Import failed',
      } satisfies WorkerOutMessage);
    });
  }
};

/** Mutable parse state shared by the CSV and Excel paths. */
interface ParseState {
  processed: number;
  validCount: number;
  invalidCount: number;
  batchIndex: number;
  buffer: Document[];
  pendingInvalid: InvalidRow[];
}

function isExcelFile(name: string): boolean {
  const n = name.toLowerCase();
  return n.endsWith('.xlsx') || n.endsWith('.xls');
}

async function run(msg: StartMessage): Promise<void> {
  const { file, sessionId } = msg;
  await saveSession({
    sessionId,
    fileName: file.name,
    fileSize: file.size,
    status: 'parsing',
    totalParsed: 0,
    validCount: 0,
    invalidCount: 0,
    batchCount: 0,
    lastUploadedBatchIndex: -1,
    createdAt: new Date().toISOString(),
  });

  const state: ParseState = {
    processed: 0,
    validCount: 0,
    invalidCount: 0,
    batchIndex: 0,
    buffer: [],
    pendingInvalid: [],
  };

  if (isExcelFile(file.name)) await parseExcel(msg, state);
  else parseCsv(msg, state);
}

function processRow(
  state: ParseState,
  raw: Record<string, unknown>,
  msg: StartMessage,
): void {
  state.processed += 1;
  const parsed = importRowSchema.safeParse(raw);
  if (parsed.success) {
    state.validCount += 1;
    state.buffer.push({
      // Client-generated id → upsert is idempotent on retry.
      id: uuidv4(),
      ...parsed.data,
      createdBy:
        msg.forceCreatedBy ?? parsed.data.createdBy ?? msg.defaultCreatedBy,
      createdAt: new Date().toISOString(),
    });
  } else {
    state.invalidCount += 1;
    state.pendingInvalid.push({
      rowIndex: state.processed,
      code: String(raw.code ?? ''),
      title: String(raw.title ?? ''),
      errors: parsed.error.issues.map(
        (i) => `${i.path.join('.')}: ${i.message}`,
      ),
    });
  }
}

async function flushBuffer(
  state: ParseState,
  sessionId: string,
): Promise<void> {
  if (state.buffer.length === 0) return;
  await addBatch(sessionId, state.batchIndex, state.buffer);
  state.batchIndex += 1;
  state.buffer = [];
  await patchSession(sessionId, {
    totalParsed: state.processed,
    validCount: state.validCount,
    invalidCount: state.invalidCount,
    batchCount: state.batchIndex,
  });
}

function postProgress(state: ParseState, progress: number): void {
  scope.postMessage({
    type: 'progress',
    processed: state.processed,
    validCount: state.validCount,
    invalidCount: state.invalidCount,
    progress: Math.min(progress, 1),
    invalidRows: state.pendingInvalid,
  } satisfies WorkerOutMessage);
  state.pendingInvalid = [];
}

async function finish(state: ParseState, sessionId: string): Promise<void> {
  await flushBuffer(state, sessionId);
  await patchSession(sessionId, { status: 'ready' });
  scope.postMessage({
    type: 'done',
    processed: state.processed,
    validCount: state.validCount,
    invalidCount: state.invalidCount,
    batchCount: state.batchIndex,
  } satisfies WorkerOutMessage);
}

function parseCsv(msg: StartMessage, state: ParseState): void {
  const { file, sessionId } = msg;
  // PapaParse still fires complete() after abort() — don't let it
  // post a bogus 'done' on top of the 'error' we already sent.
  let aborted = false;
  Papa.parse<Record<string, string>>(file, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
    // Default local chunk is 10MB — an 8MB file would parse as ONE chunk,
    // so the progress bar would sit at 0% and jump straight to done.
    chunkSize: 1024 * 512,
    chunk(results, parser) {
      parser.pause();
      void (async () => {
        try {
          for (const raw of results.data) {
            processRow(state, raw, msg);
            if (state.buffer.length >= BATCH_SIZE) {
              await flushBuffer(state, sessionId);
            }
          }
          postProgress(
            state,
            file.size > 0 ? results.meta.cursor / file.size : 0,
          );
          parser.resume();
        } catch (e) {
          aborted = true;
          parser.abort();
          scope.postMessage({
            type: 'error',
            message: e instanceof Error ? e.message : 'Import failed',
          } satisfies WorkerOutMessage);
        }
      })();
    },
    complete() {
      if (!aborted) void finish(state, sessionId);
    },
    error(err) {
      scope.postMessage({
        type: 'error',
        message: err.message,
      } satisfies WorkerOutMessage);
    },
  });
}

async function parseExcel(msg: StartMessage, state: ParseState): Promise<void> {
  const { file, sessionId } = msg;
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error('The Excel file contains no sheets');

  // raw:false → formatted strings; defval → keep empty cells as ''.
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });

  for (const rawRow of rows) {
    // Normalize header whitespace (CSV path does this via transformHeader).
    const normalized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(rawRow)) {
      normalized[key.trim()] = value;
    }
    processRow(state, normalized, msg);
    if (state.buffer.length >= BATCH_SIZE) {
      await flushBuffer(state, sessionId);
      postProgress(state, state.processed / rows.length);
    }
  }
  postProgress(state, rows.length === 0 ? 1 : state.processed / rows.length);
  await finish(state, sessionId);
}
