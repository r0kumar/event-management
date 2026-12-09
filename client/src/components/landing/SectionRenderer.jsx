import { AboutSection } from './AboutSection.jsx';
import { ContactSection } from './ContactSection.jsx';
import { FaqsSection } from './FaqsSection.jsx';
import { ScheduleSection } from './ScheduleSection.jsx';
import { SpeakersSection } from './SpeakersSection.jsx';
import { SponsorsSection } from './SponsorsSection.jsx';
import { VenueSection } from './VenueSection.jsx';

const SECTION_COMPONENTS = {
  about: AboutSection,
  schedule: ScheduleSection,
  speakers: SpeakersSection,
  sponsors: SponsorsSection,
  venue: VenueSection,
  faqs: FaqsSection,
  contact: ContactSection,
};

/**
 * Renders enabled landing page sections in sorted order by delegating to
 * the matching plain-text (or DOMPurify for about) section component.
 */
export function SectionRenderer({ sections = [], event }) {
  const enabledSections = [...sections]
    .filter((section) => section.enabled)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  return (
    <div className="space-y-8">
      {enabledSections.map((section) => {
        const Component = SECTION_COMPONENTS[section.type];
        if (!Component) return null;

        return (
          <section key={section.type} id={`section-${section.type}`}>
            <div className="mb-3 flex items-center gap-2.5">
              <span
                className="h-5 w-1 rounded-full"
                style={{ backgroundColor: 'var(--ev-primary)' }}
              />
              <h2 className="text-xl font-bold tracking-tight">
                {section.title}
              </h2>
            </div>
            <Component section={section} event={event} />
          </section>
        );
      })}
    </div>
  );
}
