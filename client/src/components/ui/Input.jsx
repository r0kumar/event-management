import { forwardRef, useId } from 'react';

/**
 * Reusable form input/textarea compatible with react-hook-form refs.
 */
export const Input = forwardRef(function Input(
  {
    label,
    id,
    error,
    helperText,
    required = false,
    as = 'input',
    rows = 3,
    className = '',
    ...props
  },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const Component = as === 'textarea' ? 'textarea' : 'input';

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-body font-medium text-text"
        >
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
        </label>
      )}
      <Component
        id={inputId}
        ref={ref}
        rows={as === 'textarea' ? rows : undefined}
        aria-invalid={error ? 'true' : 'false'}
        className={`block w-full rounded-md border bg-surface px-3 py-2 text-body text-text transition-colors placeholder:text-text-muted/70 focus:outline-none focus:ring-2 ${
          error
            ? 'border-danger focus:border-danger focus:ring-danger-soft'
            : 'border-border-strong focus:border-primary focus:ring-primary-soft'
        } disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-muted ${className}`}
        {...props}
      />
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
