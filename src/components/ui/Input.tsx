import type { InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({ label, error, id, className, ...rest }: Props) {
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-gray-700">
          {label}
        </label>
      )}
      <input
        id={id}
        className={cn(
          'rounded-md border px-3 py-1.5 text-sm outline-none transition-colors',
          'focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500',
          error ? 'border-red-500' : 'border-gray-300',
          className,
        )}
        aria-invalid={!!error}
        {...rest}
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
