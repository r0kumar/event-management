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
export function ClassicTemplate({ event, registrationSlot, bannerNotice }) {
  const lp = event.landingPage || {};
  const theme = lp.theme || {};
  const hero = lp.hero || {};

  const primaryColor = /^#[0-9a-f]{6}$/i.test(theme.primaryColor || '')
    ? theme.primaryColor
    : '#4f46e5';
  const backgroundColor = /^#[0-9a-f]{6}$/i.test(theme.backgroundColor || '')
    ? theme.backgroundColor
    : '#ffffff';
  const textColor = /^#[0-9a-f]{6}$/i.test(theme.textColor || '')
    ? theme.textColor
    : '#0f172a';
  const fontFamily = ALLOWED_FONTS.has(theme.fontFamily)
    ? theme.fontFamily
    : 'Inter';

  const cssVariables = {
    '--ev-primary': primaryColor,
    '--ev-bg': backgroundColor,
    '--ev-text': textColor,
    '--ev-font': `'${fontFamily}', system-ui, -apple-system, sans-serif`,
    backgroundColor: 'var(--ev-bg)',
    color: 'var(--ev-text)',
    fontFamily: 'var(--ev-font)',
  };

  return (
    <div className="min-h-screen" style={cssVariables}>
      {bannerNotice && (
        <div
          role="status"
          className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-900 sm:text-sm"
        >
          {bannerNotice}
        </div>
      )}

      {/* Hero Header */}
      <header className="border-b border-slate-200/70">
        {event.bannerUrl && (
          <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
            <img
              src={event.bannerUrl}
              alt={event.name}
              className="h-52 w-full rounded-2xl object-cover shadow-sm sm:h-72"
            />
          </div>
        )}

        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                {event.logoUrl && (
                  <img
                    src={event.logoUrl}
                    alt={`${event.name} logo`}
                    className="h-12 w-12 rounded-xl border border-slate-200 bg-white object-cover"
                  />
                )}
                <span
                  className="inline-flex rounded-full px-3 py-1 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--ev-primary)' }}
                >
                  {event.category || 'Event'}
                </span>
                <span className="rounded-full border border-slate-300/80 px-3 py-1 text-xs font-medium">
                  {event.mode === 'online' ? 'Online' : 'In-Person'}
                </span>
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                {hero.heading || event.name}
              </h1>

              {hero.subheading && (
                <p className="max-w-2xl text-base opacity-85 sm:text-lg">
                  {hero.subheading}
                </p>
              )}

              <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm opacity-85">
                <span>
                  {formatEventDate(event.startAt, event.timezone)} &ndash;{' '}
                  {formatEventDate(event.endAt, event.timezone)} ({event.timezone})
                </span>
                <span>
                  {event.mode === 'online'
                    ? 'Online Event'
                    : event.venue?.name || 'Venue TBD'}
                </span>
              </div>

              {Array.isArray(hero.highlights) && hero.highlights.length > 0 && (
                <ul className="flex flex-wrap gap-2 pt-1">
                  {hero.highlights.map((item, idx) => (
                    <li
                      key={idx}
                      className="rounded-full border px-3 py-1 text-xs font-medium"
                      style={{
                        borderColor: 'var(--ev-primary)',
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
                className="inline-flex items-center justify-center rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--ev-primary)' }}
              >
                Register Now
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content + Registration Form Slot */}
      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-7">
          <SectionRenderer sections={lp.sections || []} event={event} />
        </div>

        <aside id="register-slot" className="lg:col-span-5">
          <div className="lg:sticky lg:top-6">{registrationSlot}</div>
        </aside>
      </main>
    </div>
  );
}
