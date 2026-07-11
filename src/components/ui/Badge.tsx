import { cn } from '@/lib/cn';
import type { Status } from '@/types/document';

const statusStyles: Record<Status, { dot: string; text: string; label: string }> =
  {
    DRAFT: { dot: 'bg-gray-400', text: 'text-gray-600', label: 'Draft' },
    ACTIVE: { dot: 'bg-emerald-500', text: 'text-emerald-700', label: 'Active' },
    ARCHIVED: { dot: 'bg-amber-500', text: 'text-amber-700', label: 'Archived' },
  };

export function StatusBadge({ status }: { status: Status }) {
  const s = statusStyles[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-[13px] font-medium',
        s.text,
      )}
    >
      <span className={cn('size-1.5 shrink-0 rounded-full', s.dot)} />
      {s.label}
    </span>
  );
}
