import { Spinner } from './Spinner.jsx';

const VARIANT_CLASSES = {
  primary:
    'border-transparent bg-primary text-white shadow-primary hover:bg-primary-hover focus:ring-primary/35',
  secondary:
    'border-border-strong bg-surface text-text hover:bg-surface-hover hover:border-primary/40 focus:ring-primary/25',
  outline:
    'border-primary/50 bg-transparent text-primary hover:bg-primary-soft focus:ring-primary/25',
  danger:
    'border-transparent bg-danger text-white hover:bg-danger-hover focus:ring-danger/35',
  ghost:
    'border-transparent bg-transparent text-text-muted hover:bg-surface-hover hover:text-text focus:ring-primary/20',
};

const SIZE_CLASSES = {
  sm: 'px-3 py-1.5 text-caption',
  md: 'px-4 py-2 text-body',
  lg: 'px-5 py-2.5 text-subhead',
};

/**
 * Reusable Materio button supporting variants, sizes, and an integrated loading spinner.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center gap-2 rounded-md border font-medium tracking-[0.01em] transition-all focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    >
      {loading && <Spinner size="sm" label="Submitting..." />}
      {children}
    </button>
  );
}
