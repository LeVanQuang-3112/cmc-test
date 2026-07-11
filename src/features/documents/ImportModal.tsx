import { useRef } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import Papa from 'papaparse';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import type { ImportSession } from '@/lib/importDb';
import type { InvalidRow } from '@/workers/importWorker';
import type { ImportPhase } from './useImport';

interface Props {
  open: boolean;
  phase: ImportPhase;
  invalidRows: InvalidRow[];
  onPickFile: (file: File) => void;
  onStartUpload: (session: ImportSession) => void;
  onCancel: () => void;
  onClose: () => void;
}

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
      <div
        className="h-full rounded-full bg-indigo-600 transition-[width] duration-200"
        style={{ width: `${Math.round(value * 100)}%` }}
      />
    </div>
  );
}

const INVALID_ROW_HEIGHT_PX = 32;
const INVALID_ROWS_OVERSCAN = 10;
const INVALID_ROWS_EXPORT_FILENAME = 'invalid-rows.csv';

/** Virtualized list — the invalid report can hold tens of thousands of rows. */
function InvalidRowsList({ rows }: { rows: InvalidRow[] }) {
  const parentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => INVALID_ROW_HEIGHT_PX,
    overscan: INVALID_ROWS_OVERSCAN,
  });

  return (
    <div
      ref={parentRef}
      className="max-h-56 overflow-y-auto rounded-md border border-red-200 bg-red-50/50"
    >
      <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
        {virtualizer.getVirtualItems().map((item) => {
          const row = rows[item.index];
          return (
            <div
              key={item.key}
              className="absolute left-0 top-0 flex w-full items-baseline gap-2 truncate px-3 text-xs"
              style={{
                height: item.size,
                transform: `translateY(${item.start}px)`,
              }}
            >
              <span className="shrink-0 font-mono text-red-700">
                Row {row.rowIndex}
              </span>
              <span className="shrink-0 font-mono text-gray-500">
                {row.code || '(no code)'}
              </span>
              <span className="truncate text-gray-600">
                {row.errors.join('; ')}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ImportModal({
  open,
  phase,
  invalidRows,
  onPickFile,
  onStartUpload,
  onCancel,
  onClose,
}: Props) {
  /** Neutralize spreadsheet formula injection (cells starting =+-@). */
  function sanitizeCell(value: string): string {
    return /^[=+\-@]/.test(value) ? `'${value}` : value;
  }

  function exportInvalid() {
    const csv = Papa.unparse(
      invalidRows.map((r) => ({
        row: r.rowIndex,
        code: sanitizeCell(r.code),
        title: sanitizeCell(r.title),
        errors: r.errors.join('; '),
      })),
    );
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = INVALID_ROWS_EXPORT_FILENAME;
    a.click();
    URL.revokeObjectURL(url);
  }

  const busy = phase.name === 'parsing' || phase.name === 'uploading';

  return (
    <Modal
      open={open}
      title="Bulk import from CSV / Excel"
      // While parsing/uploading, backdrop clicks and Escape are ignored —
      // destroying minutes of work needs an explicit Cancel/Pause click.
      onClose={busy ? () => {} : onClose}
      widthClassName="max-w-2xl"
    >
      <div className="flex flex-col gap-4">
        {phase.name === 'idle' && (
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-gray-300 py-10 text-center transition-colors hover:border-indigo-400 hover:bg-indigo-50/40">
            <span className="flex size-10 items-center justify-center rounded-full bg-indigo-50">
              <FileSpreadsheet className="size-5 text-indigo-500" />
            </span>
            <span className="text-sm font-medium text-gray-700">
              Choose a CSV or Excel file
            </span>
            <span className="text-xs text-gray-500">
              Columns: code, title, category, status, createdBy (optional)
            </span>
            <span className="text-xs text-gray-400">
              CSV is streamed (best for 100k+ rows); Excel is loaded in memory
            </span>
            <input
              type="file"
              accept=".csv,text/csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onPickFile(file);
                e.target.value = '';
              }}
            />
          </label>
        )}

        {phase.name === 'parsing' && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-gray-700">
              Parsing &amp; validating… {phase.processed.toLocaleString()} rows
            </p>
            <ProgressBar value={phase.progress} />
            <p className="text-xs text-gray-500">
              ✅ {phase.validCount.toLocaleString()} valid · ❌{' '}
              {phase.invalidCount.toLocaleString()} invalid
            </p>
          </div>
        )}

        {phase.name === 'ready' && (
          <div className="flex flex-col gap-2 text-sm text-gray-700">
            {phase.errorMessage && (
              <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                Upload failed: {phase.errorMessage}. Progress is checkpointed —
                press Import to retry from where it stopped.
              </p>
            )}
            <p>
              Parsed{' '}
              <strong>{phase.session.totalParsed.toLocaleString()}</strong> rows
              from <strong>{phase.session.fileName}</strong>:
            </p>
            <p>
              ✅ {phase.session.validCount.toLocaleString()} valid — ready to
              import · ❌ {phase.session.invalidCount.toLocaleString()} invalid
              — will be skipped
            </p>
          </div>
        )}

        {phase.name === 'uploading' && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-gray-700">
              Importing… batch {phase.uploadedBatches}/{phase.batchCount}
            </p>
            <ProgressBar
              value={
                phase.batchCount === 0
                  ? 1
                  : phase.uploadedBatches / phase.batchCount
              }
            />
            <p className="text-xs text-gray-500">
              Progress is checkpointed — reloading the page lets you resume.
            </p>
          </div>
        )}

        {phase.name === 'done' && (
          <p className="text-sm text-gray-700">
            🎉 Imported <strong>{phase.imported.toLocaleString()}</strong> rows
            ({phase.skipped.toLocaleString()} invalid skipped).
          </p>
        )}

        {invalidRows.length > 0 && phase.name !== 'idle' && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-red-700">
                Invalid rows ({invalidRows.length.toLocaleString()})
              </p>
              <Button onClick={exportInvalid}>
                <Download className="size-4" />
                Export CSV
              </Button>
            </div>
            <InvalidRowsList rows={invalidRows} />
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
          {busy && (
            <Button variant="danger" onClick={onCancel}>
              {phase.name === 'parsing' ? 'Cancel' : 'Pause'}
            </Button>
          )}
          {phase.name === 'ready' && (
            <>
              <Button onClick={onCancel}>Discard</Button>
              {phase.session.validCount > 0 ? (
                <Button
                  variant="primary"
                  onClick={() => onStartUpload(phase.session)}
                >
                  Import {phase.session.validCount.toLocaleString()} rows
                </Button>
              ) : (
                <span className="self-center text-sm text-red-600">
                  No valid rows to import
                </span>
              )}
            </>
          )}
          {(phase.name === 'idle' || phase.name === 'done') && (
            <Button onClick={onClose}>Close</Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
