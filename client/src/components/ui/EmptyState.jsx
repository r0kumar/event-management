/**
 * Empty state placeholder with optional icon and primary action.
 */
export function EmptyState({
  title,
  description,
  icon,
  action,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface px-6 py-12 text-center shadow-card ${className}`}
    >
      {icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
          {icon}
        </div>
      )}
      <h3 className="text-subhead font-semibold text-text">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-body text-text-muted">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
