import { openDB, type IDBPDatabase } from 'idb';
import type { Document } from '@/types/document';

/**
 * IndexedDB checkpoint store for bulk import, enabling resume after a
 * page reload. Layout:
 * - `sessions` — one record per import (metadata + upload cursor)
 * - `batches`  — parsed & validated rows, one record per batch of rows,
 *                key `${sessionId}:${paddedBatchIndex}`
 */
export const IMPORT_SESSION_STATUSES = [
  'parsing',
  'ready',
  'uploading',
  'done',
  'cancelled',
] as const;
export type ImportSessionStatus = (typeof IMPORT_SESSION_STATUSES)[number];

/** Statuses of an import that has not finished — eligible for resume. */
const PENDING_STATUSES: readonly ImportSessionStatus[] = [
  'parsing',
  'ready',
  'uploading',
];

export interface ImportSession {
  sessionId: string;
  fileName: string;
  fileSize: number;
  status: ImportSessionStatus;
  totalParsed: number;
  validCount: number;
  invalidCount: number;
  batchCount: number;
  /** Index of the last successfully uploaded batch; -1 = none yet. */
  lastUploadedBatchIndex: number;
  createdAt: string;
}

const DB_NAME = 'evd-import';
const DB_VERSION = 1;
const STORE_SESSIONS = 'sessions';
const STORE_BATCHES = 'batches';

function batchKey(sessionId: string, index: number): string {
  return `${sessionId}:${String(index).padStart(8, '0')}`;
}

// Single cached connection — a 200k-row import performs hundreds of
// operations and must not open a new connection for each one.
let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  dbPromise ??= openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      db.createObjectStore(STORE_SESSIONS, { keyPath: 'sessionId' });
      db.createObjectStore(STORE_BATCHES);
    },
  });
  return dbPromise;
}

export async function saveSession(session: ImportSession): Promise<void> {
  const db = await getDb();
  await db.put(STORE_SESSIONS, session);
}

export async function patchSession(
  sessionId: string,
  patch: Partial<ImportSession>,
): Promise<ImportSession | undefined> {
  const db = await getDb();
  const current = (await db.get(STORE_SESSIONS, sessionId)) as
    ImportSession | undefined;
  if (!current) return undefined;
  const next = { ...current, ...patch };
  await db.put(STORE_SESSIONS, next);
  return next;
}

export async function getPendingSessions(): Promise<ImportSession[]> {
  const db = await getDb();
  const all = (await db.getAll(STORE_SESSIONS)) as ImportSession[];
  return all.filter((s) => PENDING_STATUSES.includes(s.status));
}

export async function addBatch(
  sessionId: string,
  index: number,
  rows: Document[],
): Promise<void> {
  const db = await getDb();
  await db.put(STORE_BATCHES, rows, batchKey(sessionId, index));
}

export async function getBatch(
  sessionId: string,
  index: number,
): Promise<Document[] | undefined> {
  const db = await getDb();
  return db.get(STORE_BATCHES, batchKey(sessionId, index));
}

export async function deleteSessionData(sessionId: string): Promise<void> {
  const db = await getDb();
  const range = IDBKeyRange.bound(`${sessionId}:`, `${sessionId}:￿`);
  await db.delete(STORE_BATCHES, range);
  await db.delete(STORE_SESSIONS, sessionId);
}
