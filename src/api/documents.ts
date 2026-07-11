import { apiClient } from './client';
import type {
  Document,
  DocumentListParams,
  DocumentListResult,
} from '@/types/document';

const DOCUMENTS_ENDPOINT = '/documents';
const TOTAL_COUNT_HEADER = 'x-total-count';

/**
 * GET /documents — server-side paging/search/filter.
 * `search` matches title/code only (handled by mock/server.js);
 * `X-Total-Count` carries the total.
 */
export async function getDocuments(
  params: DocumentListParams,
): Promise<DocumentListResult> {
  const query: Record<string, string | number> = {
    _page: params.page,
    _limit: params.pageSize,
    _sort: 'createdAt',
    _order: 'desc',
  };
  if (params.search) query.search = params.search;
  if (params.status) query.status = params.status;
  if (params.category) query.category = params.category;
  if (params.createdBy) query.createdBy = params.createdBy;

  const res = await apiClient.get<Document[]>(DOCUMENTS_ENDPOINT, {
    params: query,
  });
  return {
    data: res.data,
    total: Number(res.headers[TOTAL_COUNT_HEADER] ?? res.data.length),
  };
}

export async function createDocument(
  input: Omit<Document, 'id' | 'createdAt'>,
): Promise<Document> {
  const res = await apiClient.post<Document>(DOCUMENTS_ENDPOINT, {
    ...input,
    createdAt: new Date().toISOString(),
  });
  return res.data;
}

export async function updateDocument(
  id: string,
  input: Partial<Omit<Document, 'id'>>,
): Promise<Document> {
  const res = await apiClient.patch<Document>(
    `${DOCUMENTS_ENDPOINT}/${id}`,
    input,
  );
  return res.data;
}

export async function deleteDocument(id: string): Promise<void> {
  await apiClient.delete(`${DOCUMENTS_ENDPOINT}/${id}`);
}

/**
 * Bulk-upsert one batch of rows during import (POST /documents/bulk,
 * see mock/server.js). Ids are client-generated, so a retried batch is
 * idempotent — existing rows are overwritten with identical data.
 * Long timeout: writing a large batch reserializes the whole mock db.
 */
export async function bulkUpsertDocuments(rows: Document[]): Promise<void> {
  await apiClient.post(`${DOCUMENTS_ENDPOINT}/bulk`, rows, {
    timeout: 60_000,
  });
}
