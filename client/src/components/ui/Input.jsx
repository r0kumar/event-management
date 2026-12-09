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
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          {label}
          {required && <span className="ml-0.5 text-rose-600">*</span>}
        </label>
      )}
      <Component
        id={inputId}
        ref={ref}
        rows={as === 'textarea' ? rows : undefined}
        aria-invalid={error ? 'true' : 'false'}
        className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition-colors placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
            : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
        } disabled:bg-slate-100 disabled:text-slate-500 ${className}`}
        {...props}
      />
      {error ? (
        <p role="alert" className="mt-1 text-xs text-rose-600">
          {error}
        </p>
      ) : (
        helperText && (
          <p className="mt-1 text-xs text-slate-500">{helperText}</p>
        )
      )}
    </div>
  );
});
