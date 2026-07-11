import { useRef } from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type Row,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { cn } from '@/lib/cn';

interface Props<T> {
  data: T[];
  columns: ColumnDef<T, any>[];
  getRowId: (row: T) => string;
  getRowClassName?: (row: T) => string | undefined;
  /** Row-count above which the tbody switches to windowed rendering. */
  virtualizeThreshold?: number;
}

const DEFAULT_VIRTUALIZE_THRESHOLD = 100;
const ESTIMATED_ROW_HEIGHT_PX = 41;
const OVERSCAN_ROWS = 10;

/**
 * Generic headless table built on TanStack Table.
 *
 * When the page holds more rows than `virtualizeThreshold`, the body is
 * virtualized with TanStack Virtual using the spacer-row technique: two
 * padding <tr>s stand in for the off-screen rows, so native table layout
 * (column alignment) is preserved while only visible rows are rendered.
 */
export function DataTable<T>({
  data,
  columns,
  getRowId,
  getRowClassName,
  virtualizeThreshold = DEFAULT_VIRTUALIZE_THRESHOLD,
}: Props<T>) {
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId,
  });

  const rows = table.getRowModel().rows;
  const virtual = rows.length > virtualizeThreshold;
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ESTIMATED_ROW_HEIGHT_PX,
    overscan: OVERSCAN_ROWS,
    enabled: virtual,
    // Rows can grow (inline-edit error messages), so measure real heights.
    measureElement: (el) => el.getBoundingClientRect().height,
  });

  const virtualItems = virtualizer.getVirtualItems();
  const paddingTop =
    virtual && virtualItems.length > 0 ? virtualItems[0].start : 0;
  const paddingBottom =
    virtual && virtualItems.length > 0
      ? virtualizer.getTotalSize() - virtualItems[virtualItems.length - 1].end
      : 0;

  const visibleRows: { row: Row<T>; index: number }[] = virtual
    ? virtualItems.map((v) => ({ row: rows[v.index], index: v.index }))
    : rows.map((row, index) => ({ row, index }));

  return (
    <div
      ref={parentRef}
      className={cn('overflow-auto', virtual && 'max-h-[600px]')}
    >
      <table className="w-full text-sm">
        <thead className={cn(virtual && 'sticky top-0 z-10')}>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id} className="border-b border-gray-200 bg-gray-50">
              {hg.headers.map((header) => (
                <th
                  key={header.id}
                  className="bg-gray-50 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500"
                >
                  {header.isPlaceholder
                    ? null
                    : flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {paddingTop > 0 && (
            <tr aria-hidden="true">
              <td
                colSpan={columns.length}
                style={{ height: paddingTop, padding: 0 }}
              />
            </tr>
          )}
          {visibleRows.map(({ row, index }) => (
            <tr
              key={row.id}
              data-index={index}
              ref={virtual ? virtualizer.measureElement : undefined}
              className={cn(
                'border-b border-gray-100 hover:bg-gray-50/60',
                getRowClassName?.(row.original),
              )}
            >
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className="px-3 py-1.5 align-middle">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
          {paddingBottom > 0 && (
            <tr aria-hidden="true">
              <td
                colSpan={columns.length}
                style={{ height: paddingBottom, padding: 0 }}
              />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
