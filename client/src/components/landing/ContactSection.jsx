import { Mail, Phone } from 'lucide-react';

/**
 * Plain-text contact details card supporting section-level overrides.
 */
export function ContactSection({ section, event }) {
  const overrides = section.content || {};
  const email = overrides.email || event.contact?.email || event.organizer?.email || '';
  const phone = overrides.phone || event.contact?.phone || event.organizer?.phone || '';
  const note = overrides.note || '';

  return (
    <div className="rounded-lg border border-[color:var(--ev-border)] bg-[color:var(--ev-surface)] p-5 text-body shadow-card">
      {event.organizer?.name && (
        <p className="font-semibold">Organized by {event.organizer.name}</p>
      )}
      <div className="mt-2.5 flex flex-wrap gap-x-6 gap-y-2">
        {email && (
          <a
            href={`mailto:${email}`}
            className="inline-flex items-center gap-1.5 font-medium underline"
            style={{ color: 'var(--ev-primary)' }}
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>{email}</span>
          </a>
        )}
        {phone && (
          <a
            href={`tel:${phone}`}
            className="inline-flex items-center gap-1.5 font-medium underline"
            style={{ color: 'var(--ev-primary)' }}
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span>{phone}</span>
          </a>
        )}
      </div>
      {note && <p className="mt-2 text-caption opacity-75">{note}</p>}
      {!email && !phone && !note && (
        <p className="opacity-70">No contact information provided.</p>
      )}
    </div>
  );
}
