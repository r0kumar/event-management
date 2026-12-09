const VARIANT_CLASSES = {
  neutral: 'bg-secondary-soft text-secondary',
  primary: 'bg-primary-soft text-primary',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-accent-soft text-accent',
};

/**
 * Soft-tinted Materio status pill badge.
 */
export function Badge({ variant = 'neutral', children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill px-2.5 py-0.5 text-caption font-medium ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
