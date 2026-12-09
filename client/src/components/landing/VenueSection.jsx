function toSafeHttpUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? url : '';
  } catch {
    return '';
  }
}

/**
 * Venue or online event location card supporting section-level overrides.
 */
export function VenueSection({ section, event }) {
  const overrides = section.content || {};
  const venueName = overrides.venueName || event.venue?.name || '';
  const address = overrides.address || event.venue?.address || '';
  const mapLink = toSafeHttpUrl(overrides.mapLink || event.venue?.mapLink || '');
  const note = overrides.note || '';

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white/60 p-4 text-sm">
      {event.mode === 'online' ? (
        <div className="space-y-1.5">
          <p className="font-semibold">Online Virtual Event</p>
          <p className="opacity-80">
            {note ||
              'Access link and joining instructions are shared with confirmed registrants.'}
          </p>
        </div>
      ) : (
        <div className="space-y-1.5">
          <p className="font-semibold">{venueName || 'Venue TBD'}</p>
          {address && <p className="opacity-80">{address}</p>}
          {note && <p className="text-xs opacity-75">{note}</p>}
          {mapLink && (
            <a
              href={mapLink}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-xs font-semibold underline"
              style={{ color: 'var(--ev-primary)' }}
            >
              Open in Google Maps &rarr;
            </a>
          )}
        </div>
      )}
    </div>
  );
}
