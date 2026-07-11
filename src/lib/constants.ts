/** Cross-cutting app constants — keep all tunable values here. */

/** Pagination */
export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 10;
/** 500/1000 trigger the virtualized tbody in DataTable (threshold 100). */
export const PAGE_SIZE_OPTIONS = [
  '10',
  '20',
  '50',
  '100',
  '500',
  '1000',
] as const;

/** React Query */
export const QUERY_RETRY_COUNT = 1;
export const QUERY_STALE_TIME_MS = 30_000;

/** UI timings */
export const SEARCH_DEBOUNCE_MS = 400;
