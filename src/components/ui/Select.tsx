import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface Props extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: readonly string[];
  /** Label for the empty option; omit to disallow empty. */
  placeholder?: string;
}

export function Select({
  label,
  error,
  options,
  placeholder,
  id,
  className,
  ...rest
}: Props) {
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-gray-700">
          {label}
        </label>
      )}
      <select
        id={id}
        className={cn(
          'rounded-md border bg-white px-2 py-1.5 text-sm outline-none transition-colors',
          'focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500',
          error ? 'border-red-500' : 'border-gray-300',
          className,
        )}
        aria-invalid={!!error}
        {...rest}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
