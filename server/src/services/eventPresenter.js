import { computeRegistrationState } from './registrationState.js';

/**
 * Transform an Event Mongoose document into a sanitized public/preview payload.
 * Strips internal flags (organizationId, deletedAt, takenDownByAdmin) and never
 * includes participant PII.
 */
export function toPublicEvent(event, { includeOnlineLink = false } = {}) {
  const activeTickets = (event.ticketCategories || [])
    .filter((cat) => cat.isActive)
    .map((cat) => ({
      _id: cat._id?.toString(),
      name: cat.name,
      description: cat.description || '',
      quantity: cat.quantity,
      remaining: cat.remaining,
      isActive: cat.isActive,
    }));

  const sortedFormFields = [...(event.formFields || [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((field) => ({
      key: field.key,
      label: field.label,
      type: field.type,
      required: Boolean(field.required),
      placeholder: field.placeholder || '',
      options: Array.isArray(field.options) ? [...field.options] : [],
      order: field.order ?? 0,
      locked: Boolean(field.locked),
    }));

  const rawLanding = event.landingPage || {};
  const sortedSections = [...(rawLanding.sections || [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((section) => ({
      type: section.type,
      title: section.title,
      enabled: Boolean(section.enabled),
      order: section.order ?? 0,
      content: section.content || {},
    }));

  return {
    _id: event._id?.toString(),
    slug: event.slug,
    name: event.name,
    description: event.description || '',
    category: event.category || 'General',
    startAt: event.startAt,
    endAt: event.endAt,
    timezone: event.timezone || 'Asia/Kolkata',
    mode: event.mode,
    venue: {
      name: event.venue?.name || '',
      address: event.venue?.address || '',
      mapLink: event.venue?.mapLink || '',
    },
    ...(includeOnlineLink && event.mode === 'online'
      ? { onlineLink: event.onlineLink || '' }
      : {}),
    organizer: {
      name: event.organizer?.name || '',
      email: event.organizer?.email || '',
      phone: event.organizer?.phone || '',
    },
    contact: {
      email: event.contact?.email || '',
      phone: event.contact?.phone || '',
    },
    bannerUrl: event.bannerUrl || '',
    logoUrl: event.logoUrl || '',
    status: event.status,
    registrationsClosed: Boolean(event.registrationsClosed),
    registrationState: computeRegistrationState(event),
    registrationStart: event.registrationStart || null,
    registrationEnd: event.registrationEnd || null,
    maxRegistrations: event.maxRegistrations ?? 0,
    totalRemaining: event.totalRemaining ?? 0,
    ticketCategories: activeTickets,
    formFields: sortedFormFields,
    landingPage: {
      template: rawLanding.template || 'classic',
      theme: {
        primaryColor: rawLanding.theme?.primaryColor || '#9155fd',
        backgroundColor: rawLanding.theme?.backgroundColor || '#ffffff',
        textColor: rawLanding.theme?.textColor || '#3a3541',
        fontFamily: rawLanding.theme?.fontFamily || 'Inter',
      },
      hero: {
        heading: rawLanding.hero?.heading || '',
        subheading: rawLanding.hero?.subheading || '',
        highlights: Array.isArray(rawLanding.hero?.highlights)
          ? [...rawLanding.hero.highlights]
          : [],
      },
      sections: sortedSections,
    },
  };
}
