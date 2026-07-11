import { CircleAlert, Inbox } from 'lucide-react';
import { Button } from './Button';

export function EmptyState({ message }: { message?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-16 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-gray-100">
        <Inbox className="size-5 text-gray-400" />
      </span>
      <p className="text-sm font-medium text-gray-900">No documents found</p>
      <p className="text-sm text-gray-500">
        {message ?? 'Try adjusting the search or filters.'}
      </p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-red-50">
        <CircleAlert className="size-5 text-red-500" />
      </span>
      <p className="text-sm font-medium text-gray-900">Failed to load data</p>
      <p className="text-sm text-gray-500">{message}</p>
      <Button variant="primary" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-2 p-4" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-9 rounded bg-gray-100" />
      ))}
    </div>
  );
}
