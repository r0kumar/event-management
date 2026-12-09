import { ExternalLink, MapPin, Video } from 'lucide-react';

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
    <div className="rounded-lg border border-[color:var(--ev-border)] bg-[color:var(--ev-surface)] p-5 text-body shadow-card">
      {event.mode === 'online' ? (
        <div className="flex items-start gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-white"
            style={{ backgroundColor: 'var(--ev-primary)' }}
          >
            <Video className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="font-semibold">Online Virtual Event</p>
            <p className="opacity-80">
              {note ||
                'Access link and joining instructions are shared with confirmed registrants.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-white"
            style={{ backgroundColor: 'var(--ev-primary)' }}
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <p className="font-semibold">{venueName || 'Venue TBD'}</p>
            {address && <p className="opacity-80">{address}</p>}
            {note && <p className="text-caption opacity-75">{note}</p>}
            {mapLink && (
              <a
                href={mapLink}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-caption font-semibold underline"
                style={{ color: 'var(--ev-primary)' }}
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
