import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

/**
 * Consistent Materio page header with optional back link and right-aligned actions.
 */
export function PageHeader({
  title,
  subtitle,
  backTo,
  backLabel = 'Back',
  actions,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div className="min-w-0">
        {backTo && (
          <Link
            to={backTo}
            className="mb-1.5 inline-flex items-center gap-1.5 text-caption font-medium text-primary transition-colors hover:text-primary-hover"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{backLabel}</span>
          </Link>
        )}
        <h1 className="text-page-title text-text">{title}</h1>
        {subtitle && (
          <p className="mt-1 text-body text-text-muted">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {actions}
        </div>
      )}
    </div>
  );
}
