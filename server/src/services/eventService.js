import { Event } from '../models/Event.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/validators.js';
import {
  deleteUploadedImage,
  saveUploadedImage,
} from '../middleware/upload.js';
import { validateEventCompleteness } from './publishService.js';

function isTruthyFlag(val) {
  return val === true || val === 'true';
}

/**
 * Create a new draft event owned by the authenticated organization.
 * Defaults for formFields and landingPage are populated by Event model schema.
 */
export async function createDraftEvent(organizationId, payload, files = {}) {
  const bannerFile = files?.banner?.[0];
  const logoFile = files?.logo?.[0];

  const bannerUrl = await saveUploadedImage(bannerFile);
  let logoUrl = '';

  try {
    logoUrl = await saveUploadedImage(logoFile);

    const event = await Event.create({
      organizationId,
      name: payload.name,
      description: payload.description,
      category: payload.category,
      startAt: payload.startAt,
      endAt: payload.endAt,
      timezone: payload.timezone,
      mode: payload.mode,
      venue: payload.venue,
      onlineLink: payload.onlineLink,
      organizer: payload.organizer,
      contact: payload.contact,
      bannerUrl,
      logoUrl,
      status: 'draft',
      landingPage: {
        hero: {
          heading: payload.name,
          subheading: '',
          highlights: [],
        },
      },
    });

    return event;
  } catch (err) {
    await Promise.all([
      deleteUploadedImage(bannerUrl),
      deleteUploadedImage(logoUrl),
    ]);
    throw err;
  }
}

/**
 * List non-deleted events owned by an organization with status/search filters and pagination.
 */
export async function listOrganizationEvents(
  organizationId,
  {
    status = 'all',
    category = '',
    mode = 'all',
    sort = 'newest',
    search = '',
    page = 1,
    limit = 10,
  }
) {
  const filter = { organizationId, deletedAt: null };

  if (status && status !== 'all') {
    filter.status = status;
  }

  if (category && category !== 'all') {
    filter.category = new RegExp(`^${escapeRegex(category)}$`, 'i');
  }

  if (mode && mode !== 'all') {
    filter.mode = mode;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: regex }, { category: regex }];
  }

  const sortMap = {
    newest: { createdAt: -1 },
    start_asc: { startAt: 1 },
    name_asc: { name: 1 },
  };
  const sortOption = sortMap[sort] || sortMap.newest;

  const skip = (page - 1) * limit;

  const [events, total] = await Promise.all([
    Event.find(filter).sort(sortOption).skip(skip).limit(limit).lean(),
    Event.countDocuments(filter),
  ]);

  return {
    events,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Patch allowed metadata fields and optional banner/logo uploads on an owned event.
 */
export async function updateOwnedEvent(event, payload, files = {}) {
  if (event.status === 'cancelled') {
    throw new AppError('Cancelled events cannot be edited', 400);
  }

  const nextStart = payload.startAt ?? event.startAt;
  const nextEnd = payload.endAt ?? event.endAt;
  if (new Date(nextEnd) <= new Date(nextStart)) {
    throw new AppError('Validation failed', 400, [
      {
        field: 'endAt',
        message: 'End date and time must be after start date and time',
      },
    ]);
  }

  const newBannerUrl = await saveUploadedImage(files?.banner?.[0]);
  let newLogoUrl = '';

  const previousBannerUrl = event.bannerUrl;
  const previousLogoUrl = event.logoUrl;
  let replaceBanner = Boolean(newBannerUrl);
  let replaceLogo = false;

  try {
    newLogoUrl = await saveUploadedImage(files?.logo?.[0]);
    replaceLogo = Boolean(newLogoUrl);

    const scalarFields = [
      'name',
      'description',
      'category',
      'startAt',
      'endAt',
      'timezone',
      'mode',
      'onlineLink',
    ];
    for (const field of scalarFields) {
      if (payload[field] !== undefined) {
        event[field] = payload[field];
      }
    }

    if (payload.venue) {
      event.venue = {
        name: payload.venue.name ?? event.venue?.name ?? '',
        address: payload.venue.address ?? event.venue?.address ?? '',
        mapLink: payload.venue.mapLink ?? event.venue?.mapLink ?? '',
      };
    }

    if (payload.organizer) {
      event.organizer = {
        name: payload.organizer.name ?? event.organizer?.name ?? '',
        email: payload.organizer.email ?? event.organizer?.email ?? '',
        phone: payload.organizer.phone ?? event.organizer?.phone ?? '',
      };
    }

    if (payload.contact) {
      event.contact = {
        email: payload.contact.email ?? event.contact?.email ?? '',
        phone: payload.contact.phone ?? event.contact?.phone ?? '',
      };
    }

    if (newBannerUrl) {
      event.bannerUrl = newBannerUrl;
    } else if (isTruthyFlag(payload.removeBanner)) {
      event.bannerUrl = '';
      replaceBanner = true;
    }

    if (newLogoUrl) {
      event.logoUrl = newLogoUrl;
    } else if (isTruthyFlag(payload.removeLogo)) {
      event.logoUrl = '';
      replaceLogo = true;
    }

    // Keep already-published events valid if venue/mode/link fields are edited
    if (event.status === 'published') {
      validateEventCompleteness(event);
    }

    await event.save();

    // Clean up old local files only after DB save succeeds
    if (replaceBanner && previousBannerUrl && previousBannerUrl !== event.bannerUrl) {
      await deleteUploadedImage(previousBannerUrl);
    }
    if (replaceLogo && previousLogoUrl && previousLogoUrl !== event.logoUrl) {
      await deleteUploadedImage(previousLogoUrl);
    }

    return event;
  } catch (err) {
    await Promise.all([
      deleteUploadedImage(newBannerUrl),
      deleteUploadedImage(newLogoUrl),
    ]);
    throw err;
  }
}

/**
 * Dedicated handler to upload/replace or clear banner and logo images.
 */
export async function updateEventMedia(event, files = {}, body = {}) {
  if (event.status === 'cancelled') {
    throw new AppError('Cancelled events cannot be edited', 400);
  }

  const newBannerUrl = await saveUploadedImage(files?.banner?.[0]);
  let newLogoUrl = '';
  const previousBannerUrl = event.bannerUrl;
  const previousLogoUrl = event.logoUrl;

  try {
    newLogoUrl = await saveUploadedImage(files?.logo?.[0]);

    let bannerChanged = false;
    let logoChanged = false;

    if (newBannerUrl) {
      event.bannerUrl = newBannerUrl;
      bannerChanged = true;
    } else if (isTruthyFlag(body.removeBanner)) {
      event.bannerUrl = '';
      bannerChanged = true;
    }

    if (newLogoUrl) {
      event.logoUrl = newLogoUrl;
      logoChanged = true;
    } else if (isTruthyFlag(body.removeLogo)) {
      event.logoUrl = '';
      logoChanged = true;
    }

    if (!bannerChanged && !logoChanged) {
      throw new AppError('Please provide a banner or logo image to update', 400);
    }

    await event.save();

    if (bannerChanged && previousBannerUrl && previousBannerUrl !== event.bannerUrl) {
      await deleteUploadedImage(previousBannerUrl);
    }
    if (logoChanged && previousLogoUrl && previousLogoUrl !== event.logoUrl) {
      await deleteUploadedImage(previousLogoUrl);
    }

    return event;
  } catch (err) {
    await Promise.all([
      deleteUploadedImage(newBannerUrl),
      deleteUploadedImage(newLogoUrl),
    ]);
    throw err;
  }
}

/**
 * Mark an owned event as cancelled and close registrations.
 */
export async function cancelOwnedEvent(event) {
  if (event.status === 'cancelled') {
    throw new AppError('Event is already cancelled', 400);
  }

  event.status = 'cancelled';
  event.registrationsClosed = true;
  await event.save();
  return event;
}

/**
 * Soft-delete an owned event by recording deletedAt timestamp.
 */
export async function softDeleteOwnedEvent(event) {
  event.deletedAt = new Date();
  await event.save();
}

/**
 * Duplicate an owned event into a fresh draft with reset ticket counters
 * and without linking local /uploads/ file paths owned by the source event.
 */
export async function duplicateOwnedEvent(sourceEvent) {
  const clonedTickets = (sourceEvent.ticketCategories || []).map((cat) => ({
    name: cat.name,
    description: cat.description || '',
    quantity: Number(cat.quantity || 0),
    remaining: Number(cat.quantity || 0),
    isActive: cat.isActive !== false,
  }));

  const clonedSections = (sourceEvent.landingPage?.sections || []).map((sec) => {
    const content = structuredClone(sec.content || {});
    if (Array.isArray(content.items)) {
      content.items = content.items.map((item) => ({
        ...item,
        ...(typeof item.photoUrl === 'string' && item.photoUrl.startsWith('/uploads/')
          ? { photoUrl: '' }
          : {}),
        ...(typeof item.logoUrl === 'string' && item.logoUrl.startsWith('/uploads/')
          ? { logoUrl: '' }
          : {}),
      }));
    }
    return {
      type: sec.type,
      title: sec.title,
      enabled: Boolean(sec.enabled),
      order: sec.order ?? 0,
      content,
    };
  });

  const keepHttpUrl = (url) =>
    typeof url === 'string' && !url.startsWith('/uploads/') ? url : '';

  const copyName = `${sourceEvent.name} (Copy)`.slice(0, 150);
  const maxRegistrations = Number(sourceEvent.maxRegistrations || 0);

  return Event.create({
    organizationId: sourceEvent.organizationId,
    name: copyName,
    description: sourceEvent.description || '',
    category: sourceEvent.category || 'General',
    startAt: sourceEvent.startAt,
    endAt: sourceEvent.endAt,
    timezone: sourceEvent.timezone || 'Asia/Kolkata',
    mode: sourceEvent.mode || 'offline',
    venue: sourceEvent.venue?.toObject?.() || sourceEvent.venue || {},
    onlineLink: sourceEvent.onlineLink || '',
    organizer: sourceEvent.organizer?.toObject?.() || sourceEvent.organizer || {},
    contact: sourceEvent.contact?.toObject?.() || sourceEvent.contact || {},
    bannerUrl: keepHttpUrl(sourceEvent.bannerUrl),
    logoUrl: keepHttpUrl(sourceEvent.logoUrl),
    status: 'draft',
    registrationsClosed: false,
    registrationStart: sourceEvent.registrationStart,
    registrationEnd: sourceEvent.registrationEnd,
    maxRegistrations,
    totalRemaining: maxRegistrations,
    ticketCategories: clonedTickets,
    formFields: (sourceEvent.formFields || []).map((f) => ({
      key: f.key,
      label: f.label,
      type: f.type,
      required: Boolean(f.required),
      placeholder: f.placeholder || '',
      options: Array.isArray(f.options) ? [...f.options] : [],
      order: f.order ?? 0,
      locked: Boolean(f.locked),
    })),
    landingPage: {
      template: 'classic',
      theme: sourceEvent.landingPage?.theme?.toObject?.() || sourceEvent.landingPage?.theme || {},
      hero: {
        heading: copyName,
        subheading: sourceEvent.landingPage?.hero?.subheading || '',
        highlights: Array.isArray(sourceEvent.landingPage?.hero?.highlights)
          ? [...sourceEvent.landingPage.hero.highlights]
          : [],
      },
      sections: clonedSections,
    },
  });
}
