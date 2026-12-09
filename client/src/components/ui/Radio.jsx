import { forwardRef, useId } from 'react';

/**
 * Reusable styled radio input compatible with react-hook-form refs and controlled inputs.
 */
export const Radio = forwardRef(function Radio(
  { label, description, id, className = '', ...props },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <label
      htmlFor={inputId}
      className={`inline-flex cursor-pointer items-start gap-2.5 text-body text-text ${className}`}
    >
      <input
        id={inputId}
        ref={ref}
        type="radio"
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer appearance-none rounded-full border border-border-strong bg-surface transition-all checked:border-[5px] checked:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft disabled:cursor-not-allowed disabled:opacity-50"
        {...props}
      />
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
  );
});
