/**
 * Plain-text timeline rendering for event schedule items.
 */
export function ScheduleSection({ section }) {
  const items = section.content?.items || [];

  if (items.length === 0) {
    return <p className="text-sm opacity-70">Schedule will be announced soon.</p>;
  }

  return (
    <ol className="space-y-3">
      {items.map((item, idx) => (
        <li
          key={idx}
          className="flex flex-col gap-1 rounded-xl border border-slate-200/80 bg-white/60 p-4 sm:flex-row sm:items-start sm:gap-4"
        >
          <span
            className="inline-block shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--ev-primary)' }}
          >
            {item.time}
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">{item.title}</h3>
            {item.description && (
              <p className="mt-1 text-sm opacity-80">{item.description}</p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
