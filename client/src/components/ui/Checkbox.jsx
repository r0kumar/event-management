import { forwardRef, useId } from 'react';
import { Check } from 'lucide-react';

/**
 * Reusable styled checkbox compatible with react-hook-form refs and controlled inputs.
 */
export const Checkbox = forwardRef(function Checkbox(
  { label, description, id, error, className = '', ...props },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <div className={className}>
      <label
        htmlFor={inputId}
        className="inline-flex cursor-pointer items-start gap-2.5 text-body text-text"
      >
        <span className="relative mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center">
          <input
            id={inputId}
            ref={ref}
            type="checkbox"
            className="peer h-4 w-4 cursor-pointer appearance-none rounded-sm border border-border-strong bg-surface transition-colors checked:border-primary checked:bg-primary focus:outline-none focus:ring-2 focus:ring-primary-soft disabled:cursor-not-allowed disabled:opacity-50"
            {...props}
          />
          <Check
            aria-hidden="true"
            className="pointer-events-none absolute h-3 w-3 stroke-[3] text-white opacity-0 transition-opacity peer-checked:opacity-100"
          />
        </span>
        {(label || description) && (
          <span className="min-w-0 leading-snug">
            {label && <span className="font-medium text-text">{label}</span>}
            {description && (
              <span className="block text-caption text-text-muted">
                {description}
              </span>
            )}
          </span>
        )}
      </label>
      {error && (
        <p role="alert" className="mt-1 text-caption text-danger">
          {error}
        </p>
      )}
    </div>
  );
});
