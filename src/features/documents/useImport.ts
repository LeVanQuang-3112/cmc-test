import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { v4 as uuidv4 } from 'uuid';
import { getErrorMessage } from '@/api/client';
import { bulkUpsertDocuments } from '@/api/documents';
import { useAuthStore } from '@/stores/authStore';
import {
  deleteSessionData,
  getBatch,
  patchSession,
  type ImportSession,
} from '@/lib/importDb';
import { DOCUMENTS_KEY } from './useDocuments';
import type {
  InvalidRow,
  StartMessage,
  WorkerOutMessage,
} from '@/workers/importWorker';

export type ImportPhase =
  | { name: 'idle' }
  | {
      name: 'parsing';
      progress: number;
      processed: number;
      validCount: number;
      invalidCount: number;
    }
  | {
      name: 'ready';
      session: ImportSession;
      /** Set when a previous upload attempt failed — shown in the modal. */
      errorMessage?: string;
    }
  | { name: 'uploading'; uploadedBatches: number; batchCount: number }
  | { name: 'done'; imported: number; skipped: number };

/** Orchestrates parse (Web Worker) → checkpoint (IndexedDB) → upload. */
export function useImport() {
  const queryClient = useQueryClient();
  const username = useAuthStore((s) => s.username);
  const role = useAuthStore((s) => s.role);
  const [phase, setPhase] = useState<ImportPhase>({ name: 'idle' });
  const [invalidRows, setInvalidRows] = useState<InvalidRow[]>([]);
  const workerRef = useRef<Worker | null>(null);
  /** Id of the session being parsed/uploaded right now. */
  const sessionIdRef = useRef<string | null>(null);
  const cancelUploadRef = useRef(false);

  useEffect(() => () => workerRef.current?.terminate(), []);

  const startParse = useCallback(
    (file: File) => {
      const sessionId = uuidv4();
      sessionIdRef.current = sessionId;
      setInvalidRows([]);
      setPhase({
        name: 'parsing',
        progress: 0,
        processed: 0,
        validCount: 0,
        invalidCount: 0,
      });

      const worker = new Worker(
        new URL('../../workers/importWorker.ts', import.meta.url),
        { type: 'module' },
      );
      workerRef.current = worker;

      // Guards against late messages after a terminal one (e.g. PapaParse
      // firing complete() after an abort already posted an error).
      let settled = false;

      worker.onmessage = (event: MessageEvent<WorkerOutMessage>) => {
        const msg = event.data;
        if (settled) return;
        if (msg.type === 'progress') {
          setPhase({
            name: 'parsing',
            progress: msg.progress,
            processed: msg.processed,
            validCount: msg.validCount,
            invalidCount: msg.invalidCount,
          });
          if (msg.invalidRows.length > 0) {
            setInvalidRows((prev) => [...prev, ...msg.invalidRows]);
          }
          return;
        }
        settled = true;
        worker.terminate();
        workerRef.current = null;
        if (msg.type === 'done') {
          setPhase({
            name: 'ready',
            session: {
              sessionId,
              fileName: file.name,
              fileSize: file.size,
              status: 'ready',
              totalParsed: msg.processed,
              validCount: msg.validCount,
              invalidCount: msg.invalidCount,
              batchCount: msg.batchCount,
              lastUploadedBatchIndex: -1,
              createdAt: new Date().toISOString(),
            },
          });
        } else {
          toast.error(msg.message);
          setPhase({ name: 'idle' });
          void deleteSessionData(sessionId).catch(() => {});
        }
      };

      worker.postMessage({
        type: 'start',
        file,
        sessionId,
        defaultCreatedBy: username,
        // STAFF may only create documents under their own name (req. #8) —
        // the createdBy column of the file is ignored for them.
        forceCreatedBy: role === 'STAFF' ? username : undefined,
      } satisfies StartMessage);
    },
    [username, role],
  );

  const startUpload = useCallback(
    async (session: ImportSession) => {
      sessionIdRef.current = session.sessionId;
      cancelUploadRef.current = false;
      const start = session.lastUploadedBatchIndex + 1;
      let lastOk = session.lastUploadedBatchIndex;
      setPhase({
        name: 'uploading',
        uploadedBatches: start,
        batchCount: session.batchCount,
      });

      try {
        await patchSession(session.sessionId, { status: 'uploading' });

        for (let i = start; i < session.batchCount; i++) {
          if (cancelUploadRef.current) return; // resumable via banner later
          const rows = (await getBatch(session.sessionId, i)) ?? [];
          // One request per batch; idempotent upsert by client-generated id.
          if (rows.length > 0) await bulkUpsertDocuments(rows);
          await patchSession(session.sessionId, { lastUploadedBatchIndex: i });
          lastOk = i;
          setPhase({
            name: 'uploading',
            uploadedBatches: i + 1,
            batchCount: session.batchCount,
          });
        }

        await deleteSessionData(session.sessionId);
        await queryClient.invalidateQueries({ queryKey: DOCUMENTS_KEY });
        setPhase({
          name: 'done',
          imported: session.validCount,
          skipped: session.invalidCount,
        });
        toast.success(
          `Imported ${session.validCount} rows (${session.invalidCount} invalid skipped)`,
        );
      } catch (e) {
        // Checkpoint is intact — surface the error persistently in the modal
        // and let the user retry from the last uploaded batch.
        setPhase({
          name: 'ready',
          session: {
            ...session,
            status: 'uploading',
            lastUploadedBatchIndex: lastOk,
          },
          errorMessage: getErrorMessage(e),
        });
      }
    },
    [queryClient],
  );

  /** Cancel: during parse discards everything; during upload keeps checkpoint. */
  const cancel = useCallback(async () => {
    try {
      if (phase.name === 'parsing') {
        workerRef.current?.terminate();
        workerRef.current = null;
        if (sessionIdRef.current) {
          await deleteSessionData(sessionIdRef.current);
        }
      }
      if (phase.name === 'uploading') {
        cancelUploadRef.current = true;
        toast('Upload paused — you can resume it later', { icon: '⏸️' });
      }
      if (phase.name === 'ready' && sessionIdRef.current) {
        await deleteSessionData(sessionIdRef.current);
      }
    } catch {
      // Cleanup failure is non-fatal — an orphan session only means the
      // resume banner shows a stale entry the user can discard.
    } finally {
      setPhase({ name: 'idle' });
    }
  }, [phase.name]);

  const reset = useCallback(() => {
    setPhase({ name: 'idle' });
    setInvalidRows([]);
  }, []);

  return { phase, invalidRows, startParse, startUpload, cancel, reset };
}
