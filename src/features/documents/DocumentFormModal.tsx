import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useAuthStore } from '@/stores/authStore';
import { CATEGORIES, STATUSES, type Document } from '@/types/document';
import { useCreateDocument, useUpdateDocument } from './useDocuments';
import { documentFormSchema, type DocumentFormValues } from './validation';

interface Props {
  open: boolean;
  /** Document being edited, or null when creating. */
  document: Document | null;
  onClose: () => void;
}

const EMPTY: DocumentFormValues = {
  code: '',
  title: '',
  category: 'OTHER',
  status: 'DRAFT',
};

export function DocumentFormModal({ open, document, onClose }: Props) {
  const username = useAuthStore((s) => s.username);
  const createMutation = useCreateDocument();
  const updateMutation = useUpdateDocument();
  const isEdit = document !== null;
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DocumentFormValues>({
    resolver: zodResolver(documentFormSchema),
    defaultValues: EMPTY,
  });

  // Re-populate whenever the modal opens for a different document.
  useEffect(() => {
    if (open) reset(document ?? EMPTY);
  }, [open, document, reset]);

  async function onSubmit(values: DocumentFormValues) {
    try {
      if (isEdit) {
        await updateMutation.mutateAsync({ id: document.id, input: values });
      } else {
        await createMutation.mutateAsync({ ...values, createdBy: username });
      }
      onClose();
    } catch {
      // Error toast already shown by the mutation's onError;
      // keep the modal open so the user can retry.
    }
  }

  return (
    <Modal
      open={open}
      title={isEdit ? `Edit ${document.code}` : 'New document'}
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        <Input
          id="doc-code"
          label="Code"
          placeholder="EVD-00001"
          error={errors.code?.message}
          {...register('code')}
        />
        <Input
          id="doc-title"
          label="Title"
          placeholder="Service agreement…"
          error={errors.title?.message}
          {...register('title')}
        />
        <div className="grid grid-cols-2 gap-4">
          <Select
            id="doc-category"
            label="Category"
            options={CATEGORIES}
            error={errors.category?.message}
            {...register('category')}
          />
          <Select
            id="doc-status"
            label="Status"
            options={STATUSES}
            error={errors.status?.message}
            {...register('status')}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isPending}>
            {isPending ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
