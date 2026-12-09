import DOMPurify from 'dompurify';

/**
 * Renders the About section using DOMPurify-sanitized HTML,
 * falling back to plain-text event description when empty.
 */
export function AboutSection({ section, event }) {
  const rawHtml = section.content?.html || '';
  const cleanHtml = rawHtml
    ? DOMPurify.sanitize(rawHtml, {
        ALLOWED_TAGS: [
          'p',
          'br',
          'strong',
          'b',
          'em',
          'i',
          'u',
          'ul',
          'ol',
          'li',
          'h2',
          'h3',
          'h4',
          'blockquote',
          'a',
        ],
        ALLOWED_ATTR: ['href', 'target', 'rel'],
      })
    : '';

  if (cleanHtml) {
    return (
      <div
        className="space-y-3 rounded-lg border border-[color:var(--ev-border)] bg-[color:var(--ev-surface)] p-5 text-body leading-relaxed opacity-95 shadow-card [&_a]:underline [&_h2]:text-card-title [&_h3]:text-subhead [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
        dangerouslySetInnerHTML={{ __html: cleanHtml }}
      />
    );
  }

  return (
    <div className="rounded-lg border border-[color:var(--ev-border)] bg-[color:var(--ev-surface)] p-5 shadow-card">
      <p className="whitespace-pre-line text-body leading-relaxed opacity-90">
        {event.description || 'Event details coming soon.'}
      </p>
    </div>
  );
}
