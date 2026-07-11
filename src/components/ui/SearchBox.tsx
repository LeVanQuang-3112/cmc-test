import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';

interface Props {
  value: string;
  /** Return false to reject the change — local text reverts to `value`. */
  onDebouncedChange: (value: string) => boolean | void;
  placeholder?: string;
  delayMs?: number;
}

/** Controlled-ish search input that debounces upstream updates. */
export function SearchBox({
  value,
  onDebouncedChange,
  placeholder,
  delayMs = 400,
}: Props) {
  const [text, setText] = useState(value);

  // Keep local text in sync if the store value is reset externally.
  useEffect(() => {
    setText(value);
  }, [value]);

  useEffect(() => {
    if (text === value) return;
    const t = setTimeout(() => {
      // A rejected change (e.g. unsaved-edits guard) reverts the input so the
      // effect doesn't re-arm and re-prompt on every parent re-render.
      if (onDebouncedChange(text) === false) setText(value);
    }, delayMs);
    return () => clearTimeout(t);
  }, [text, value, delayMs, onDebouncedChange]);

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder ?? 'Search…'}
        className="w-60 rounded-lg border border-gray-300 bg-white py-1.5 pl-8 pr-3 text-sm shadow-sm outline-none transition-colors focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
        aria-label="Search documents"
      />
    </div>
  );
}
