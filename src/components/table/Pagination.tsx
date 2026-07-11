import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';

// 500/1000 trigger the virtualized tbody in DataTable (threshold 100).
const PAGE_SIZES = ['10', '20', '50', '100', '500', '1000'] as const;

interface Props {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: Props) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-4 py-2.5">
      <p className="text-[13px] tabular-nums text-gray-500">
        Showing <span className="font-medium text-gray-700">{from}–{to}</span>{' '}
        of <span className="font-medium text-gray-700">{total}</span>
      </p>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-1.5 text-[13px] text-gray-500">
          Rows
          <select
            aria-label="Rows per page"
            value={String(pageSize)}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="rounded-md border border-gray-300 bg-white px-1.5 py-1 text-[13px] shadow-sm outline-none focus:border-indigo-500"
          >
            {PAGE_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <Button
            aria-label="Previous page"
            className="px-1.5"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="min-w-14 text-center text-[13px] tabular-nums text-gray-700">
            {page} / {pageCount}
          </span>
          <Button
            aria-label="Next page"
            className="px-1.5"
            disabled={page >= pageCount}
            onClick={() => onPageChange(page + 1)}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
