function toSafeExternalUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? url : '';
  } catch {
    return '';
  }
}

/**
 * Plain-text sponsor cards with optional safe external links.
 */
export function SponsorsSection({ section }) {
  const items = section.content?.items || [];

  if (items.length === 0) {
    return <p className="text-sm opacity-70">Sponsor details coming soon.</p>;
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {items.map((sponsor, idx) => {
        const safeLink = toSafeExternalUrl(sponsor.link);
        const card = (
          <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white/80 p-4 text-center transition-shadow hover:shadow-sm">
            {sponsor.logoUrl ? (
              <img
                src={sponsor.logoUrl}
                alt={sponsor.name}
                className="h-12 w-auto max-w-full object-contain"
              />
            ) : (
              <span
                className="text-sm font-bold"
                style={{ color: 'var(--ev-primary)' }}
              >
                {sponsor.name}
              </span>
            )}
            <span className="text-xs font-medium opacity-85">
              {sponsor.name}
            </span>
          </div>
        );

        return safeLink ? (
          <a
            key={idx}
            href={safeLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            {card}
          </a>
        ) : (
          <div key={idx}>{card}</div>
        );
      })}
    </div>
  );
}
