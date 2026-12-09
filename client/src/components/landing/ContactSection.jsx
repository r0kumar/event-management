/**
 * Plain-text contact details card supporting section-level overrides.
 */
export function ContactSection({ section, event }) {
  const overrides = section.content || {};
  const email = overrides.email || event.contact?.email || event.organizer?.email || '';
  const phone = overrides.phone || event.contact?.phone || event.organizer?.phone || '';
  const note = overrides.note || '';

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white/60 p-4 text-sm">
      {event.organizer?.name && (
        <p className="font-semibold">Organized by {event.organizer.name}</p>
      )}
      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
        {email && (
          <a
            href={`mailto:${email}`}
            className="font-medium underline"
            style={{ color: 'var(--ev-primary)' }}
          >
            {email}
          </a>
        )}
        {phone && (
          <a
            href={`tel:${phone}`}
            className="font-medium underline"
            style={{ color: 'var(--ev-primary)' }}
          >
            {phone}
          </a>
        )}
      </div>
      {note && <p className="mt-2 text-xs opacity-75">{note}</p>}
      {!email && !phone && !note && (
        <p className="opacity-70">No contact information provided.</p>
      )}
    </div>
  );
}
