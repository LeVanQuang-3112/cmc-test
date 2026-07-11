import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { updateDocument } from '@/api/documents';
import { getErrorMessage } from '@/api/client';
import { DOCUMENTS_KEY } from './useDocuments';
import {
  fieldSchemas,
  validateField,
  type EditableField,
} from './validation';
import type { Document } from '@/types/document';

type Draft = Partial<Record<EditableField, string>>;
type RowErrors = Partial<Record<EditableField, string>>;

/**
 * Inline-edit state, kept fully separate from server data:
 * - `drafts`  — per-row uncommitted changes (dirty map)
 * - `errors`  — per-cell validation messages
 * Save merges a row's draft via PATCH; batch save runs all dirty rows.
 */
export function useInlineEdit() {
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [errors, setErrors] = useState<Record<string, RowErrors>>({});
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());

  const dirtyIds = useMemo(() => Object.keys(drafts), [drafts]);

  const setCell = useCallback(
    (id: string, field: EditableField, value: string) => {
      setDrafts((prev) => ({
        ...prev,
        [id]: { ...prev[id], [field]: value },
      }));
      const message = validateField(field, value);
      setErrors((prev) => {
        const row: RowErrors = { ...prev[id] };
        if (message) row[field] = message;
        else delete row[field];
        return { ...prev, [id]: row };
      });
    },
    [],
  );

  /** Remove one field from a row's draft (true revert — clears dirty state). */
  const revertCell = useCallback((id: string, field: EditableField) => {
    setDrafts((prev) => {
      const row = { ...prev[id] };
      delete row[field];
      const next = { ...prev };
      if (Object.keys(row).length === 0) delete next[id];
      else next[id] = row;
      return next;
    });
    setErrors((prev) => {
      const row = { ...prev[id] };
      delete row[field];
      return { ...prev, [id]: row };
    });
  }, []);

  const cancelRow = useCallback((id: string) => {
    setDrafts(({ [id]: _drop, ...rest }) => rest);
    setErrors(({ [id]: _drop, ...rest }) => rest);
  }, []);

  const rowHasErrors = useCallback(
    (id: string) => Object.keys(errors[id] ?? {}).length > 0,
    [errors],
  );

  const saveRow = useCallback(
    async (id: string): Promise<boolean> => {
      const draft = drafts[id];
      if (!draft || Object.keys(draft).length === 0) return true;
      if (rowHasErrors(id)) {
        toast.error('Fix validation errors before saving');
        return false;
      }
      setSavingIds((prev) => new Set(prev).add(id));
      try {
        // Run drafts through the field schemas so zod transforms (trim)
        // are applied to what we persist, not just what we validated.
        const sanitized: Record<string, string> = {};
        for (const [field, value] of Object.entries(draft)) {
          sanitized[field] = String(
            fieldSchemas[field as EditableField].parse(value),
          );
        }
        await updateDocument(id, sanitized as Partial<Omit<Document, 'id'>>);
        cancelRow(id); // clear draft after successful save
        return true;
      } catch (e) {
        toast.error(getErrorMessage(e));
        return false; // keep draft so the user can retry
      } finally {
        setSavingIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
    },
    [drafts, rowHasErrors, cancelRow],
  );

  const saveAll = useCallback(async () => {
    const ids = Object.keys(drafts);
    if (ids.length === 0) return;
    if (ids.some(rowHasErrors)) {
      toast.error('Some rows have validation errors — fix them first');
      return;
    }
    const results = await Promise.allSettled(ids.map((id) => saveRow(id)));
    const failed = results.filter(
      (r) => r.status === 'rejected' || r.value === false,
    ).length;
    await queryClient.invalidateQueries({ queryKey: DOCUMENTS_KEY });
    if (failed === 0) toast.success(`Saved ${ids.length} row(s)`);
    else toast.error(`${failed}/${ids.length} row(s) failed — drafts kept`);
  }, [drafts, rowHasErrors, saveRow, queryClient]);

  const saveRowAndRefresh = useCallback(
    async (id: string) => {
      const ok = await saveRow(id);
      if (ok) {
        await queryClient.invalidateQueries({ queryKey: DOCUMENTS_KEY });
        toast.success('Row saved');
      }
    },
    [saveRow, queryClient],
  );

  // Warn when leaving the page with unsaved drafts.
  useEffect(() => {
    if (dirtyIds.length === 0) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirtyIds.length]);

  /** Guard for page/filter changes; returns true if navigation may proceed. */
  const confirmDiscardIfDirty = useCallback(() => {
    if (dirtyIds.length === 0) return true;
    return window.confirm(
      `You have ${dirtyIds.length} unsaved row(s). Discard changes?`,
    );
  }, [dirtyIds.length]);

  const discardAll = useCallback(() => {
    setDrafts({});
    setErrors({});
  }, []);

  return {
    drafts,
    errors,
    dirtyIds,
    savingIds,
    setCell,
    revertCell,
    cancelRow,
    saveRow: saveRowAndRefresh,
    saveAll,
    discardAll,
    confirmDiscardIfDirty,
  };
}
