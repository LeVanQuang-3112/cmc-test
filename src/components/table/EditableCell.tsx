import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface Props {
  /** Current value: draft if present, otherwise server value. */
  value: string;
  dirty: boolean;
  error?: string;
  type?: 'text' | 'select';
  options?: readonly string[];
  onChange: (value: string) => void;
  /** Revert this cell (clears row draft handled by parent). */
  onRevert: () => void;
  /** Custom display renderer (e.g. status badge). */
  renderDisplay?: (value: string) => ReactNode;
}

/**
 * Click-to-edit cell. Editing is local UI state; the draft value itself
 * lives in useInlineEdit so it survives re-renders and page data refreshes.
 */
export function EditableCell({
  value,
  dirty,
  error,
  type = 'text',
  options = [],
  onChange,
  onRevert,
  renderDisplay,
}: Props) {
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        title="Click to edit"
        className={cn(
          'block w-full cursor-text rounded px-1.5 py-1 text-left hover:bg-indigo-50/60',
          dirty && 'bg-amber-50 font-medium text-amber-900',
          error && 'ring-1 ring-red-400',
        )}
      >
        {renderDisplay ? renderDisplay(value) : value || '—'}
        {error && <p className="text-xs font-normal text-red-600">{error}</p>}
      </button>
    );
  }

  const inputClass = cn(
    'w-full rounded border px-1.5 py-1 text-sm outline-none',
    error
      ? 'border-red-500 ring-1 ring-red-300'
      : 'border-indigo-400 ring-1 ring-indigo-200',
  );

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') setEditing(false);
    if (e.key === 'Escape') {
      onRevert();
      setEditing(false);
    }
  }

  return (
    <div>
      {type === 'select' ? (
        <select
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => setEditing(false)}
          onKeyDown={handleKeyDown}
          className={cn(inputClass, 'bg-white')}
        >
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      ) : (
        <input
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => setEditing(false)}
          onKeyDown={handleKeyDown}
          className={inputClass}
        />
      )}
      {error && <p className="mt-0.5 text-xs text-red-600">{error}</p>}
    </div>
  );
}
