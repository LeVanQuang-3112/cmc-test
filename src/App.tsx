import { FolderKanban } from 'lucide-react';
import { DocumentListPage } from '@/features/documents/DocumentListPage';
import { ROLES, useAuthStore, type Role } from '@/stores/authStore';
import { cn } from '@/lib/cn';

export default function App() {
  const { role, username, setRole } = useAuthStore();

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-900 px-6 py-3 text-slate-100">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-500/90">
              <FolderKanban className="size-5 text-white" />
            </span>
            <div className="leading-tight">
              <h1 className="text-sm font-semibold tracking-wide">
                EVD File Management
              </h1>
              <p className="text-[11px] text-slate-400">
                Administration · Documents
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Simulated role switch (requirement #8) */}
            <div className="flex rounded-lg bg-slate-800 p-0.5">
              {ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r as Role)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                    role === r
                      ? 'bg-slate-100 text-slate-900'
                      : 'text-slate-400 hover:text-slate-200',
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-full bg-indigo-400/20 text-xs font-semibold text-indigo-300">
                {username.slice(0, 1).toUpperCase()}
              </span>
              <div className="leading-tight">
                <p className="text-xs font-medium">{username}</p>
                <p className="text-[10px] text-slate-400">{role}</p>
              </div>
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-6">
        <DocumentListPage />
      </main>
    </div>
  );
}
