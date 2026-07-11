# EVD — File Management (Technical Test Frontend)

Admin screen for the EVD (File Management) module: document list with server-side paging/search/filter, modal CRUD, inline editing, permission-based UI, and bulk CSV import that survives page reloads.

**Stack:** React 19 + Vite 7 + TypeScript · TanStack Query (server state) · TanStack Table (headless table) · TanStack Virtual (windowing) · Zustand (client state) · react-hook-form + zod (validation) · Tailwind CSS v3 · json-server (mock API)

## How to run

```bash
npm install
npm run seed     # generate mock/db.json (500 documents)
npm run mock     # json-server on http://localhost:3001
npm run dev      # Vite dev server (separate terminal)
```

To test bulk import with a large file:

```bash
node mock/generate-import-csv.js 100000 > import-test.csv   # ~2% invalid rows
```

Then use **Import CSV** in the UI.

## Requirements coverage

| # | Requirement | Where |
|---|---|---|
| 1 | Table: code, title, category, status, created by, created date | `DocumentListPage` + `DataTable` |
| 2 | Server-side pagination, search, filter by status/category | json-server `_page/_limit/q` + `filterStore`, debounced search (400ms) |
| 3 | Create/Edit modal with validation | `DocumentFormModal` (react-hook-form + zod) |
| 4 | Inline editing with per-cell validation, dirty tracking, row/batch save | `useInlineEdit` + `EditableCell` |
| 5 | Bulk import (100k+ rows) without freezing the UI | Web Worker + PapaParse streaming + IndexedDB checkpoint |
| 6 | Delete with confirmation | `DeleteConfirmDialog` |
| 7 | Loading / empty / error states | `TableSkeleton`, `EmptyState`, `ErrorState` (retry) |
| 8 | Permission-based UI (STAFF: no delete, own docs only) | `authStore` + `usePermission`, role toggle in header |
| 9 | State management & reusable components | see Architecture |

Bonus done: virtualized main table (auto-enables above 100 rows/page — pick page size 500/1000), virtualized invalid-rows report, debounced search, status color badges.
