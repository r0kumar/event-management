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
  { status = 'all', search = '', page = 1, limit = 10 }
) {
  const filter = { organizationId, deletedAt: null };

  if (status && status !== 'all') {
    filter.status = status;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: regex }, { category: regex }];
  }

  const skip = (page - 1) * limit;

  const [events, total] = await Promise.all([
    Event.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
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
