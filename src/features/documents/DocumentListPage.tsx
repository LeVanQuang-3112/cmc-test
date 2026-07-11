import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Undo2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { createColumnHelper } from '@tanstack/react-table';
import { DataTable } from '@/components/table/DataTable';
import { EditableCell } from '@/components/table/EditableCell';
import { Pagination } from '@/components/table/Pagination';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SearchBox } from '@/components/ui/SearchBox';
import { Select } from '@/components/ui/Select';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/states';
import { getErrorMessage } from '@/api/client';
import { usePermission } from '@/stores/authStore';
import { useFilterStore } from '@/stores/filterStore';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import type { ImportSession } from '@/lib/importDb';
import {
  CATEGORIES,
  STATUSES,
  type Category,
  type Document,
  type Status,
} from '@/types/document';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';
import { DocumentFormModal } from './DocumentFormModal';
import { ImportModal } from './ImportModal';
import { ResumeImportBanner } from './ResumeImportBanner';
import { useDocumentsQuery } from './useDocuments';
import { useImport } from './useImport';
import { useInlineEdit } from './useInlineEdit';
import type { EditableField } from './validation';

const columnHelper = createColumnHelper<Document>();

export function DocumentListPage() {
  const filters = useFilterStore();
  const { role, canDelete } = usePermission();
  const { data, isPending, isFetching, isError, error, refetch } =
    useDocumentsQuery();
  const edit = useInlineEdit();
  const importer = useImport();

  // If a delete/filter leaves the current page beyond the last one
  // (e.g. deleting the only row of the last page), snap back to it.
  useEffect(() => {
    if (data && data.data.length === 0 && data.total > 0 && filters.page > 1) {
      filters.setPage(Math.max(1, Math.ceil(data.total / filters.pageSize)));
    }
  }, [data, filters]);

  // Switching role swaps the visible dataset — orphaned drafts would
  // silently PATCH rows the new role can't even see, so discard them.
  const prevRole = useRef(role);
  useEffect(() => {
    if (prevRole.current === role) return;
    prevRole.current = role;
    if (edit.dirtyIds.length > 0) {
      edit.discardAll();
      toast('Unsaved edits were discarded because the role changed', {
        icon: '⚠️',
      });
    }
  }, [role, edit]);

  const [formModal, setFormModal] = useState<{
    open: boolean;
    document: Document | null;
  }>({ open: false, document: null });
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  /**
   * Blocks filter/page changes while unsaved inline edits exist.
   * Returns whether the change was applied (used by SearchBox to revert).
   */
  function guarded(fn: () => void): boolean {
    if (!edit.confirmDiscardIfDirty()) return false;
    edit.discardAll();
    fn();
    return true;
  }

  function draftValue(doc: Document, field: EditableField): string {
    return edit.drafts[doc.id]?.[field] ?? doc[field];
  }

  function editableCell(
    doc: Document,
    field: EditableField,
    type: 'text' | 'select' = 'text',
    options?: readonly string[],
  ) {
    return (
      <EditableCell
        value={draftValue(doc, field)}
        dirty={edit.drafts[doc.id]?.[field] !== undefined}
        error={edit.errors[doc.id]?.[field]}
        type={type}
        options={options}
        onChange={(v) => edit.setCell(doc.id, field, v)}
        onRevert={() => edit.revertCell(doc.id, field)}
        renderDisplay={
          field === 'status'
            ? (v) => <StatusBadge status={v as Status} />
            : field === 'code'
              ? (v) => (
                  <span className="font-mono text-[13px] text-gray-700">
                    {v}
                  </span>
                )
              : undefined
        }
      />
    );
  }

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: 'stt',
        header: 'STT',
        cell: ({ row }) => (
          <span className="tabular-nums text-gray-400">
            {(filters.page - 1) * filters.pageSize + row.index + 1}
          </span>
        ),
      }),
      columnHelper.accessor('code', {
        header: 'Code',
        cell: ({ row }) => editableCell(row.original, 'code'),
      }),
      columnHelper.accessor('title', {
        header: 'Title',
        cell: ({ row }) => editableCell(row.original, 'title'),
      }),
      columnHelper.accessor('category', {
        header: 'Category',
        cell: ({ row }) =>
          editableCell(row.original, 'category', 'select', CATEGORIES),
      }),
      columnHelper.accessor('status', {
        header: 'Status',
        cell: ({ row }) =>
          editableCell(row.original, 'status', 'select', STATUSES),
      }),
      columnHelper.accessor('createdBy', { header: 'Created by' }),
      columnHelper.accessor('createdAt', {
        header: 'Created date',
        cell: ({ getValue }) => formatDate(getValue()),
      }),
      columnHelper.display({
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const doc = row.original;
          const isDirty = edit.dirtyIds.includes(doc.id);
          const isSaving = edit.savingIds.has(doc.id);
          return (
            <div className="flex justify-end gap-0.5">
              {isDirty ? (
                <>
                  <Button
                    variant="primary"
                    className="px-2"
                    title="Save row"
                    disabled={isSaving}
                    onClick={() => void edit.saveRow(doc.id)}
                  >
                    {isSaving ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Check className="size-4" />
                    )}
                    Save
                  </Button>
                  <Button
                    variant="ghost"
                    className="px-2"
                    title="Discard row changes"
                    onClick={() => edit.cancelRow(doc.id)}
                  >
                    <Undo2 className="size-4" />
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="ghost"
                    className="px-2"
                    title="Edit in form"
                    onClick={() => setFormModal({ open: true, document: doc })}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  {canDelete && (
                    <Button
                      variant="ghost"
                      className="px-2 hover:bg-red-50 hover:text-red-600"
                      title="Delete"
                      onClick={() => setDeleteTarget(doc)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </>
              )}
            </div>
          );
        },
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      edit.drafts,
      edit.errors,
      edit.dirtyIds,
      edit.savingIds,
      canDelete,
      filters.page,
      filters.pageSize,
    ],
  );

  return (
    <div className="flex flex-col gap-4">
      <ResumeImportBanner
        onResume={(session: ImportSession) => {
          setImportOpen(true);
          void importer.startUpload(session);
        }}
      />

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox
          value={filters.search}
          onDebouncedChange={(v) => guarded(() => filters.setSearch(v))}
          placeholder="Search by title / code…"
        />
        <Select
          aria-label="Filter by status"
          options={STATUSES}
          placeholder="All statuses"
          value={filters.status}
          onChange={(e) =>
            guarded(() => filters.setStatus(e.target.value as Status | ''))
          }
        />
        <Select
          aria-label="Filter by category"
          options={CATEGORIES}
          placeholder="All categories"
          value={filters.category}
          onChange={(e) =>
            guarded(() => filters.setCategory(e.target.value as Category | ''))
          }
        />
        <div className="ml-auto flex items-center gap-2">
          {edit.dirtyIds.length > 0 && (
            <>
              <Button variant="primary" onClick={() => void edit.saveAll()}>
                Save all ({edit.dirtyIds.length})
              </Button>
              <Button onClick={edit.discardAll}>Discard</Button>
            </>
          )}
          <Button onClick={() => setImportOpen(true)}>
            <Upload className="size-4" />
            Import
          </Button>
          <Button
            variant="primary"
            onClick={() => setFormModal({ open: true, document: null })}
          >
            <Plus className="size-4" />
            New document
          </Button>
        </div>
      </div>

      {/* Table + states */}
      <div
        className={cn(
          'rounded-lg border border-gray-200 bg-white shadow-sm',
          // Background refetch (page/filter change with keepPreviousData):
          // dim the stale rows so the user gets feedback.
          isFetching && !isPending && 'opacity-60 transition-opacity',
        )}
      >
        {isPending ? (
          <TableSkeleton />
        ) : isError ? (
          <ErrorState
            message={getErrorMessage(error)}
            onRetry={() => void refetch()}
          />
        ) : data.data.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <DataTable
              data={data.data}
              columns={columns}
              getRowId={(d) => d.id}
              getRowClassName={(d) =>
                edit.dirtyIds.includes(d.id) ? 'bg-amber-50/60' : undefined
              }
              // virtualizeThreshold={9999}
            />
            <Pagination
              page={filters.page}
              pageSize={filters.pageSize}
              total={data.total}
              onPageChange={(p) => guarded(() => filters.setPage(p))}
              onPageSizeChange={(s) => guarded(() => filters.setPageSize(s))}
            />
          </>
        )}
      </div>

      {/* Modals */}
      <DocumentFormModal
        open={formModal.open}
        document={formModal.document}
        onClose={() => setFormModal({ open: false, document: null })}
      />
      <DeleteConfirmDialog
        document={deleteTarget}
        onClose={() => setDeleteTarget(null)}
      />
      <ImportModal
        open={importOpen}
        phase={importer.phase}
        invalidRows={importer.invalidRows}
        onPickFile={importer.startParse}
        onStartUpload={(s) => void importer.startUpload(s)}
        onCancel={() => {
          void importer.cancel();
          setImportOpen(false);
        }}
        onClose={() => {
          importer.reset();
          setImportOpen(false);
        }}
      />
    </div>
  );
}
