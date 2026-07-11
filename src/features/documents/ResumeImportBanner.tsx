import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import {
  deleteSessionData,
  getPendingSessions,
  type ImportSession,
} from '@/lib/importDb';

interface Props {
  onResume: (session: ImportSession) => void;
}

/** Detects interrupted import sessions (page was reloaded) and offers resume. */
export function ResumeImportBanner({ onResume }: Props) {
  const [pending, setPending] = useState<ImportSession[]>([]);

  useEffect(() => {
    getPendingSessions()
      .then(setPending)
      // IndexedDB unavailable (private mode, storage cleared) — the banner
      // is an enhancement, so fail silently rather than break the page.
      .catch(() => setPending([]));
  }, []);

  if (pending.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      {pending.map((session) => {
        const interrupted = session.status === 'parsing';
        return (
          <div
            key={session.sessionId}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3"
          >
            <div className="text-sm text-amber-900">
              <p className="font-medium">
                Unfinished import: {session.fileName}
              </p>
              <p className="text-xs">
                {session.lastUploadedBatchIndex + 1}/{session.batchCount}{' '}
                batches uploaded · {session.validCount.toLocaleString()} valid
                rows parsed
                {interrupted &&
                  ' · file was interrupted mid-parse — only parsed rows can be imported'}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  void deleteSessionData(session.sessionId).then(() =>
                    setPending((p) =>
                      p.filter((s) => s.sessionId !== session.sessionId),
                    ),
                  );
                }}
              >
                Discard
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  setPending((p) =>
                    p.filter((s) => s.sessionId !== session.sessionId),
                  );
                  onResume(session);
                }}
              >
                Resume
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
