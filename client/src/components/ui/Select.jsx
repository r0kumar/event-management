import { forwardRef, useId } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * Reusable select control compatible with react-hook-form refs and children/options.
 */
export const Select = forwardRef(function Select(
  {
    label,
    id,
    error,
    helperText,
    required = false,
    className = '',
    children,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={selectId}
          className="mb-1.5 block text-body font-medium text-text"
        >
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          ref={ref}
          aria-invalid={error ? 'true' : 'false'}
          className={`block w-full appearance-none rounded-md border bg-surface py-2 pl-3 pr-9 text-body text-text transition-colors focus:outline-none focus:ring-2 ${
            error
              ? 'border-danger focus:border-danger focus:ring-danger-soft'
              : 'border-border-strong focus:border-primary focus:ring-primary-soft'
          } disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-muted ${className}`}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
        />
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-caption text-danger">
          {error}
        </p>
      ) : (
        helperText && (
          <p className="mt-1 text-caption text-text-muted">{helperText}</p>
        )
      )}
    </div>
  );
});
