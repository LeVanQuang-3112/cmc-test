import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import type { Document } from '@/types/document';
import { useDeleteDocument } from './useDocuments';

interface Props {
  document: Document | null;
  onClose: () => void;
}

export function DeleteConfirmDialog({ document, onClose }: Props) {
  const deleteMutation = useDeleteDocument();

  async function handleDelete() {
    if (!document) return;
    try {
      await deleteMutation.mutateAsync(document.id);
      onClose();
    } catch {
      // Error toast already shown by the mutation's onError;
      // keep the dialog open so the user can retry.
    }
  }

  return (
    <Modal open={document !== null} title="Delete document" onClose={onClose}>
      <p className="text-sm text-gray-600">
        Are you sure you want to delete{' '}
        <span className="font-semibold text-gray-900">
          {document?.code} — {document?.title}
        </span>
        ? This action cannot be undone.
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose} disabled={deleteMutation.isPending}>
          Cancel
        </Button>
        <Button
          variant="danger"
          onClick={handleDelete}
          disabled={deleteMutation.isPending}
        >
          {deleteMutation.isPending ? 'Deleting…' : 'Delete'}
        </Button>
      </div>
    </Modal>
  );
}
