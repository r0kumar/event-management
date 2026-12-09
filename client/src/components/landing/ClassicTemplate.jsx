import { Calendar, MapPin, Video } from 'lucide-react';
import { formatEventDate } from '../../utils/formatDate.js';
import { SectionRenderer } from './SectionRenderer.jsx';

const ALLOWED_FONTS = new Set([
  'Inter',
  'Plus Jakarta Sans',
  'Poppins',
  'Roboto',
  'Merriweather',
  'JetBrains Mono',
]);

/**
 * Classic landing page template shared between Owner Preview and Public Event Page.
 * Applies theme colors and typography strictly via CSS variables and exposes
 * a registrationSlot for the registration card/form.
 */
export function ClassicTemplate({
  event,
  registrationSlot,
  bannerNotice,
  embedded = false,
}) {
  const lp = event.landingPage || {};
  const theme = lp.theme || {};
  const hero = lp.hero || {};

  const primaryColor = /^#[0-9a-f]{6}$/i.test(theme.primaryColor || '')
    ? theme.primaryColor
    : '#9155fd';
  const backgroundColor = /^#[0-9a-f]{6}$/i.test(theme.backgroundColor || '')
    ? theme.backgroundColor
    : '#ffffff';
  const textColor = /^#[0-9a-f]{6}$/i.test(theme.textColor || '')
    ? theme.textColor
    : '#3a3541';
  const fontFamily = ALLOWED_FONTS.has(theme.fontFamily)
    ? theme.fontFamily
    : 'Inter';

  const cssVariables = {
    '--ev-primary': primaryColor,
    '--ev-bg': backgroundColor,
    '--ev-text': textColor,
    '--ev-font': `'${fontFamily}', system-ui, -apple-system, sans-serif`,
    '--ev-border': 'color-mix(in srgb, var(--ev-text) 14%, transparent)',
    '--ev-surface': 'color-mix(in srgb, var(--ev-bg) 96%, var(--ev-text) 4%)',
    '--ev-primary-soft': 'color-mix(in srgb, var(--ev-primary) 12%, transparent)',
    backgroundColor: 'var(--ev-bg)',
    color: 'var(--ev-text)',
    fontFamily: 'var(--ev-font)',
  };

  return (
    <div className={embedded ? 'min-h-full' : 'min-h-screen'} style={cssVariables}>
      {bannerNotice && (
        <div
          role="status"
          className="border-b border-warning/35 bg-warning-soft px-4 py-2.5 text-center text-caption font-medium text-warning sm:text-body"
        >
          {bannerNotice}
        </div>
      )}

      {/* Hero Header */}
      <header className="border-b border-[color:var(--ev-border)]">
        {event.bannerUrl && (
          <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
            <img
              src={event.bannerUrl}
              alt={event.name}
              className="h-52 w-full rounded-xl object-cover shadow-card sm:h-72"
            />
          </div>
        )}

        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center gap-2.5">
                {event.logoUrl && (
                  <img
                    src={event.logoUrl}
                    alt={`${event.name} logo`}
                    className="h-12 w-12 rounded-lg border border-[color:var(--ev-border)] bg-[color:var(--ev-bg)] object-cover shadow-card"
                  />
                )}
                <span
                  className="inline-flex rounded-pill px-3 py-1 text-caption font-semibold text-white"
                  style={{ backgroundColor: 'var(--ev-primary)' }}
                >
                  {event.category || 'Event'}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-[color:var(--ev-border)] bg-[color:var(--ev-surface)] px-3 py-1 text-caption font-medium">
                  {event.mode === 'online' ? (
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{event.mode === 'online' ? 'Online' : 'In-Person'}</span>
                </span>
              </div>

              <h1 className="text-page-title font-bold tracking-tight sm:text-3xl">
                {hero.heading || event.name}
              </h1>

              {hero.subheading && (
                <p className="max-w-2xl text-subhead font-normal opacity-85 sm:text-base">
                  {hero.subheading}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-body opacity-85">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {formatEventDate(event.startAt, event.timezone)} &ndash;{' '}
                    {formatEventDate(event.endAt, event.timezone)} ({event.timezone})
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  {event.mode === 'online' ? (
                    <Video className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {event.mode === 'online'
                      ? 'Online Event'
                      : event.venue?.name || 'Venue TBD'}
                  </span>
                </span>
              </div>

              {Array.isArray(hero.highlights) && hero.highlights.length > 0 && (
                <ul className="flex flex-wrap gap-2 pt-1">
                  {hero.highlights.map((item, idx) => (
                    <li
                      key={idx}
                      className="rounded-pill border px-3 py-1 text-caption font-medium"
                      style={{
                        borderColor: 'var(--ev-primary)',
                        backgroundColor: 'var(--ev-primary-soft)',
                        color: 'var(--ev-primary)',
                      }}
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="shrink-0">
              <a
                href="#register-slot"
                className="inline-flex w-full items-center justify-center rounded-md px-5 py-2.5 text-body font-medium text-white shadow-primary transition-opacity hover:opacity-90 md:w-auto"
                style={{ backgroundColor: 'var(--ev-primary)' }}
              >
                Register Now
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content + Registration Form Slot */}
      <main
        className={`mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 ${
          embedded ? 'py-6' : 'py-10 sm:px-6 lg:grid-cols-12 lg:px-8'
        }`}
      >
        <div className={embedded ? '' : 'lg:col-span-7'}>
          <SectionRenderer sections={lp.sections || []} event={event} />
        </div>

        <aside id="register-slot" className={embedded ? '' : 'lg:col-span-5'}>
          <div className={embedded ? '' : 'lg:sticky lg:top-6'}>
            {registrationSlot}
          </div>
        </aside>
      </main>
    </div>
  );
}
