import mongoose from 'mongoose';
import { deleteUploadedImage } from '../middleware/upload.js';
import { Registration } from '../models/Registration.js';
import { AppError } from '../utils/AppError.js';
import { sanitizeRichHtml } from '../utils/validators.js';

const CHOICE_FIELD_TYPES = new Set(['select', 'radio', 'checkbox']);

/**
 * Configure ticket categories, overall maxRegistrations, and registration window.
 * Protects seat invariants by checking confirmed Registration counts so quantities
 * and maxRegistrations can never be reduced below already-registered counts.
 */
export async function updateEventTickets(
  event,
  { registrationStart, registrationEnd, maxRegistrations, categories }
) {
  if (event.status === 'cancelled') {
    throw new AppError('Cancelled events cannot be edited', 400);
  }

  // Aggregate confirmed registrations per ticketCategoryId from DB (source of truth)
  const counts = await Registration.aggregate([
    { $match: { eventId: event._id, status: 'confirmed' } },
    { $group: { _id: '$ticketCategoryId', count: { $sum: 1 } } },
  ]);

  const registeredByCategoryId = new Map();
  let totalRegistered = 0;
  for (const row of counts) {
    const key = row._id ? row._id.toString() : '';
    registeredByCategoryId.set(key, row.count);
    totalRegistered += row.count;
  }

  const existingById = new Map(
    (event.ticketCategories || []).map((cat) => [cat._id.toString(), cat])
  );
  const retainedIds = new Set();

  const nextCategories = categories.map((cat, idx) => {
    const isExisting = Boolean(cat._id && existingById.has(cat._id));
    const categoryId = isExisting
      ? new mongoose.Types.ObjectId(cat._id)
      : new mongoose.Types.ObjectId();
    const idKey = categoryId.toString();

    if (isExisting) {
      retainedIds.add(idKey);
    }

    const registeredForCat = registeredByCategoryId.get(idKey) || 0;
    if (cat.quantity < registeredForCat) {
      throw new AppError('Validation failed', 400, [
        {
          field: `categories.${idx}.quantity`,
          message: `Quantity for "${cat.name}" cannot be less than already-registered count (${registeredForCat})`,
        },
      ]);
    }

    return {
      _id: categoryId,
      name: cat.name,
      description: cat.description || '',
      quantity: cat.quantity,
      remaining: cat.quantity - registeredForCat,
      isActive: cat.isActive !== false,
    };
  });

  // Prevent removing an existing ticket category that already has confirmed attendees
  for (const [oldId, oldCat] of existingById.entries()) {
    if (!retainedIds.has(oldId)) {
      const registeredForOld = registeredByCategoryId.get(oldId) || 0;
      if (registeredForOld > 0) {
        throw new AppError(
          `Cannot remove ticket category "${oldCat.name}" because ${registeredForOld} participant(s) are already registered`,
          400
        );
      }
    }
  }

  if (maxRegistrations < totalRegistered) {
    throw new AppError('Validation failed', 400, [
      {
        field: 'maxRegistrations',
        message: `Max registrations cannot be less than already-registered count (${totalRegistered})`,
      },
    ]);
  }

  event.registrationStart = registrationStart;
  event.registrationEnd = registrationEnd;
  event.maxRegistrations = maxRegistrations;
  event.totalRemaining = maxRegistrations - totalRegistered;
  event.ticketCategories = nextCategories;

  await event.save();
  return event;
}

/**
 * Update the dynamic registration form fields.
 * Enforces locked/required "name" and "email", deduplicates choice options,
 * and normalizes contiguous field order (0..n-1).
 */
export async function updateEventFormFields(event, { formFields }) {
  if (event.status === 'cancelled') {
    throw new AppError('Cancelled events cannot be edited', 400);
  }

  const normalized = formFields.map((field, idx) => {
    const isLocked = field.key === 'name' || field.key === 'email';
    const uniqueOptions = CHOICE_FIELD_TYPES.has(field.type)
      ? Array.from(new Set(field.options))
      : [];

    return {
      key: field.key,
      label: field.label,
      type: field.type,
      required: isLocked ? true : Boolean(field.required),
      placeholder: field.placeholder || '',
      options: uniqueOptions,
      order: idx,
      locked: isLocked,
    };
  });

  event.formFields = normalized;
  await event.save();
  return event;
}

function collectSectionUploadUrls(sections = []) {
  const urls = new Set();
  for (const section of sections) {
    const items = section?.content?.items;
    if (!Array.isArray(items)) continue;
    for (const item of items) {
      for (const candidate of [item?.photoUrl, item?.logoUrl]) {
        if (typeof candidate === 'string' && candidate.startsWith('/uploads/')) {
          urls.add(candidate);
        }
      }
    }
  }
  return urls;
}

/**
 * Update landing page template, theme, hero, and ordered sections.
 * Sanitizes rich HTML in the About section, normalizes section order,
 * and cleans up replaced/removed local speaker/sponsor uploads.
 */
export async function updateEventLandingPage(event, landingPage) {
  if (event.status === 'cancelled') {
    throw new AppError('Cancelled events cannot be edited', 400);
  }

  const previousUrls = collectSectionUploadUrls(event.landingPage?.sections);

  const normalizedSections = landingPage.sections.map((section, idx) => {
    const content =
      section.type === 'about'
        ? { html: sanitizeRichHtml(section.content?.html || '') }
        : section.content || {};

    return {
      type: section.type,
      title: section.title,
      enabled: Boolean(section.enabled),
      order: idx,
      content,
    };
  });

  event.landingPage = {
    template: 'classic',
    theme: landingPage.theme,
    hero: landingPage.hero,
    sections: normalizedSections,
  };

  await event.save();

  const currentUrls = collectSectionUploadUrls(normalizedSections);
  const removedUrls = [...previousUrls].filter((url) => !currentUrls.has(url));
  await Promise.all(removedUrls.map((url) => deleteUploadedImage(url)));

  return event;
}
