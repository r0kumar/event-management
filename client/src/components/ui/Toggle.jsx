import { forwardRef, useId } from 'react';

/**
 * Reusable switch/toggle input compatible with checkbox props and refs.
 */
export const Toggle = forwardRef(function Toggle(
  { label, id, className = '', ...props },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <label
      htmlFor={inputId}
      className={`inline-flex cursor-pointer items-center gap-2.5 text-body text-text ${className}`}
    >
      <input
        id={inputId}
        ref={ref}
        type="checkbox"
        role="switch"
        className="peer sr-only"
        {...props}
      />
      <span
        aria-hidden="true"
        className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-pill bg-border-strong transition-colors peer-checked:bg-primary peer-focus:ring-2 peer-focus:ring-primary-soft peer-disabled:cursor-not-allowed peer-disabled:opacity-50 after:ml-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-4"
      />
      {label && <span className="font-medium text-text">{label}</span>}
    </label>
  );
});
