import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  createDocument,
  deleteDocument,
  getDocuments,
  updateDocument,
} from '@/api/documents';
import { getErrorMessage } from '@/api/client';
import { useAuthStore } from '@/stores/authStore';
import { useFilterStore } from '@/stores/filterStore';
import type { Document, DocumentListParams } from '@/types/document';

export const DOCUMENTS_KEY = ['documents'] as const;

export function useDocumentsQuery() {
  const { search, status, category, page, pageSize } = useFilterStore();
  const role = useAuthStore((s) => s.role);
  const username = useAuthStore((s) => s.username);

  const params: DocumentListParams = {
    page,
    pageSize,
    search: search || undefined,
    status: status || undefined,
    category: category || undefined,
    // STAFF only sees their own documents (requirement #8)
    createdBy: role === 'STAFF' ? username : undefined,
  };

  return useQuery({
    queryKey: [...DOCUMENTS_KEY, params],
    queryFn: () => getDocuments(params),
    placeholderData: keepPreviousData,
  });
}

function useInvalidateDocuments() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: DOCUMENTS_KEY });
}

export function useCreateDocument() {
  const invalidate = useInvalidateDocuments();
  return useMutation({
    mutationFn: createDocument,
    onSuccess: (doc) => {
      invalidate();
      toast.success(`Created ${doc.code}`);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });
}

export function useUpdateDocument() {
  const invalidate = useInvalidateDocuments();
  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: Partial<Omit<Document, 'id'>>;
    }) => updateDocument(id, input),
    onSuccess: (doc) => {
      invalidate();
      toast.success(`Updated ${doc.code}`);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });
}

export function useDeleteDocument() {
  const invalidate = useInvalidateDocuments();
  return useMutation({
    mutationFn: deleteDocument,
    onSuccess: () => {
      invalidate();
      toast.success('Document deleted');
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });
}
