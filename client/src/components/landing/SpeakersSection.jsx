/**
 * Plain-text speaker cards grid with safe image rendering.
 */
export function SpeakersSection({ section }) {
  const items = section.content?.items || [];

  if (items.length === 0) {
    return <p className="text-body opacity-70">Speaker lineup coming soon.</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {items.map((speaker, idx) => (
        <article
          key={idx}
          className="flex flex-col gap-3 rounded-lg border border-[color:var(--ev-border)] bg-[color:var(--ev-surface)] p-4 shadow-card"
        >
          <div className="flex items-center gap-3">
            {speaker.photoUrl ? (
              <img
                src={speaker.photoUrl}
                alt={speaker.name}
                className="h-12 w-12 shrink-0 rounded-full border border-[color:var(--ev-border)] object-cover"
              />
            ) : (
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-body font-bold text-white"
                style={{ backgroundColor: 'var(--ev-primary)' }}
              >
                {speaker.name?.charAt(0)?.toUpperCase() || 'S'}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="truncate text-subhead font-semibold">
                {speaker.name}
              </h3>
              {speaker.role && (
                <p className="truncate text-caption opacity-75">
                  {speaker.role}
                </p>
              )}
            </div>
          </div>
          {speaker.bio && (
            <p className="text-caption leading-relaxed opacity-85">
              {speaker.bio}
            </p>
          )}
        </article>
      ))}
    </div>
  );
}
