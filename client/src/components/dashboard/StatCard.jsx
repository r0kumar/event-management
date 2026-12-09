const TONE_CLASSES = {
  primary: 'bg-primary text-white shadow-primary',
  success: 'bg-success text-white',
  warning: 'bg-warning text-white',
  info: 'bg-accent text-white',
  danger: 'bg-danger text-white',
};

/**
 * Materio-styled summary metric card for dashboards and overviews.
 */
export function StatCard({ label, value, hint, icon, tone = 'primary' }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-5 shadow-card transition-shadow hover:shadow-popover">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-caption font-medium text-text-muted">{label}</p>
          <p className="mt-1.5 text-kpi tabular-nums text-text">{value}</p>
        </div>
        {icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${
              TONE_CLASSES[tone] || TONE_CLASSES.primary
            }`}
          >
            {icon}
          </div>
        )}
      </div>
      {hint && <p className="mt-2.5 text-caption text-text-muted">{hint}</p>}
    </div>
  );
}
