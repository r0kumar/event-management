import mongoose from 'mongoose';
import { customAlphabet } from 'nanoid';
import { z } from 'zod';
import { Event } from '../models/Event.js';
import { Organization } from '../models/Organization.js';
import { Registration } from '../models/Registration.js';
import { AppError } from '../utils/AppError.js';
import { PHONE_REGEX } from '../utils/constants.js';
import { escapeRegex } from '../utils/validators.js';
import { sendRegistrationConfirmationEmail } from './emailService.js';
import { toPublicEvent } from './eventPresenter.js';
import { computeRegistrationState } from './registrationState.js';

const generateRegCode = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 8);

/**
 * Generate a human-readable unique registration code:
 * 3 uppercase letters derived from the event name + 8-char uppercase nanoid.
 */
export function generateRegistrationId(eventName) {
  const letters = String(eventName || '')
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, 'E');
  return `${letters}${generateRegCode()}`;
}

/**
 * Rule 3: Build a strict Zod schema on the server directly from the stored
 * event.formFields array (never trusting form definitions from the client).
 */
export function buildDynamicAnswersSchema(formFields = []) {
  const shape = {};

  for (const field of formFields) {
    const isRequired = Boolean(field.required);
    const label = field.label || field.key;
    const optionsSet = new Set(field.options || []);

    switch (field.type) {
      case 'text': {
        let s = z.string({ required_error: `${label} is required` }).trim().max(200, `${label} cannot exceed 200 characters`);
        s = isRequired
          ? s.min(1, `${label} is required`)
          : s.optional().default('');
        shape[field.key] = s;
        break;
      }

      case 'textarea': {
        let s = z.string({ required_error: `${label} is required` }).trim().max(2000, `${label} cannot exceed 2000 characters`);
        s = isRequired
          ? s.min(1, `${label} is required`)
          : s.optional().default('');
        shape[field.key] = s;
        break;
      }

      case 'email': {
        let s = z
          .string({ required_error: `${label} is required` })
          .trim()
          .max(254, `${label} cannot exceed 254 characters`);
        if (isRequired) {
          s = s
            .min(1, `${label} is required`)
            .email(`Enter a valid email address for ${label}`)
            .transform((v) => v.toLowerCase());
        } else {
          s = s
            .refine(
              (v) => v === '' || z.string().email().safeParse(v).success,
              `Enter a valid email address for ${label}`
            )
            .transform((v) => v.toLowerCase())
            .optional()
            .default('');
        }
        shape[field.key] = s;
        break;
      }

      case 'phone': {
        let s = z
          .string({ required_error: `${label} is required` })
          .trim()
          .max(20, `${label} is too long`);
        if (isRequired) {
          s = s
            .min(1, `${label} is required`)
            .regex(PHONE_REGEX, `${label} must be 7-15 digits with optional +`);
        } else {
          s = s
            .refine(
              (v) => v === '' || PHONE_REGEX.test(v),
              `${label} must be 7-15 digits with optional +`
            )
            .optional()
            .default('');
        }
        shape[field.key] = s;
        break;
      }

      case 'number': {
        const numberSchema = z
          .union([z.number(), z.string()])
          .optional()
          .superRefine((val, ctx) => {
            const empty =
              val === undefined || val === null || String(val).trim() === '';
            if (empty) {
              if (isRequired) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: `${label} is required`,
                });
              }
              return;
            }
            const parsed = Number(val);
            if (!Number.isFinite(parsed) || Math.abs(parsed) > 1e12) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: `${label} must be a valid number`,
              });
            }
          })
          .transform((val) => {
            if (
              val === undefined ||
              val === null ||
              String(val).trim() === ''
            ) {
              return '';
            }
            return Number(val);
          });
        shape[field.key] = numberSchema;
        break;
      }

      case 'date': {
        const isStrictValidDate = (v) => {
          const match = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(v);
          if (!match) return false;
          const ymd = `${match[1]}-${match[2]}-${match[3]}`;
          const parsed = new Date(`${ymd}T00:00:00.000Z`);
          return (
            !Number.isNaN(parsed.getTime()) &&
            parsed.toISOString().slice(0, 10) === ymd &&
            !Number.isNaN(Date.parse(v))
          );
        };
        let s = z
          .string({ required_error: `${label} is required` })
          .trim()
          .max(40, `${label} is invalid`);
        if (isRequired) {
          s = s
            .min(1, `${label} is required`)
            .refine(isStrictValidDate, `${label} must be a valid date`);
        } else {
          s = s
            .refine(
              (v) => v === '' || isStrictValidDate(v),
              `${label} must be a valid date`
            )
            .optional()
            .default('');
        }
        shape[field.key] = s;
        break;
      }

      case 'select':
      case 'radio': {
        let s = z
          .string({ required_error: `${label} is required` })
          .trim()
          .max(120, `${label} selection is too long`);
        if (isRequired) {
          s = s
            .min(1, `${label} is required`)
            .refine(
              (v) => optionsSet.has(v),
              `Please select a valid option for ${label}`
            );
        } else {
          s = s
            .refine(
              (v) => v === '' || optionsSet.has(v),
              `Please select a valid option for ${label}`
            )
            .optional()
            .default('');
        }
        shape[field.key] = s;
        break;
      }

      case 'checkbox': {
        let arr = z
          .array(z.string().trim().max(120), {
            invalid_type_error: `${label} must be a list of selections`,
          })
          .max(Math.max(50, optionsSet.size), `Too many selections for ${label}`)
          .transform((vals) => Array.from(new Set(vals.filter(Boolean))))
          .refine(
            (vals) => vals.every((v) => optionsSet.has(v)),
            `Invalid option selected for ${label}`
          );
        if (isRequired) {
          arr = arr.refine((vals) => vals.length >= 1, `${label} is required`);
        } else {
          arr = arr.optional().default([]);
        }
        shape[field.key] = arr;
        break;
      }

      default:
        break;
    }
  }

  // .strict() rejects any unknown answer keys not present in stored event.formFields
  return z.object(shape).strict();
}

/**
 * Validate dynamic registration answers against the event's stored formFields.
 */
export function validateDynamicAnswers(formFields, rawAnswers) {
  if (!rawAnswers || typeof rawAnswers !== 'object' || Array.isArray(rawAnswers)) {
    throw new AppError('Validation failed', 400, [
      { field: 'answers', message: 'Registration form answers are required' },
    ]);
  }

  const schema = buildDynamicAnswersSchema(formFields);
  const result = schema.safeParse(rawAnswers);

  if (!result.success) {
    const errors = result.error.issues.map((issue) => {
      if (issue.code === 'unrecognized_keys') {
        return {
          field: 'answers',
          message: `Unknown form field(s): ${issue.keys.join(', ')}`,
        };
      }
      const key = issue.path[0];
      return {
        field: key ? `answers.${key}` : 'answers',
        message: issue.message,
      };
    });
    throw new AppError(errors[0].message, 400, errors);
  }

  return result.data;
}

/**
 * Load a public-facing event by slug, ensuring parent organization is active.
 * Allows 'published' and 'cancelled' (cancelled displays a banner state),
 * while returning 404 for drafts, deleted events, taken-down events, or inactive orgs.
 */
export async function findPublicEventBySlug(slug) {
  const normalizedSlug = String(slug || '').trim().toLowerCase();
  if (!normalizedSlug) {
    throw new AppError('Event not found', 404);
  }

  const event = await Event.findOne({
    slug: normalizedSlug,
    deletedAt: null,
    takenDownByAdmin: { $ne: true },
    status: { $in: ['published', 'cancelled'] },
  }).lean();

  if (!event) {
    throw new AppError('Event not found', 404);
  }

  const org = await Organization.findById(event.organizationId)
    .select('isActive')
    .lean();
  if (!org || !org.isActive) {
    throw new AppError('Event not found', 404);
  }

  return event;
}

/**
 * Rule 2 & 3: Reserve a seat atomically and create a Registration record.
 */
export async function registerForEventBySlug(slug, payload) {
  // Step 1: Reject honeypot bot submissions quietly before touching the DB
  if (
    typeof payload?.website === 'string' &&
    payload.website.trim() !== ''
  ) {
    throw new AppError('Registration could not be processed', 400);
  }

  // Step 2: Load the public event and confirm parent organization is active
  const event = await findPublicEventBySlug(slug);

  if (event.status === 'cancelled') {
    throw new AppError(
      'This event has been cancelled and is no longer accepting registrations.',
      400
    );
  }

  // Step 3: Validate ticketCategoryId format and existence on this event
  const ticketCategoryId = String(payload?.ticketCategoryId || '').trim();
  if (!mongoose.Types.ObjectId.isValid(ticketCategoryId)) {
    throw new AppError('Please select a valid ticket category', 400, [
      { field: 'ticketCategoryId', message: 'Please select a valid ticket category' },
    ]);
  }
  const categoryObjectId = new mongoose.Types.ObjectId(ticketCategoryId);
  const selectedCategory = (event.ticketCategories || []).find(
    (cat) => cat._id.toString() === ticketCategoryId && cat.isActive
  );
  if (!selectedCategory) {
    throw new AppError('Selected ticket category is not available', 400, [
      { field: 'ticketCategoryId', message: 'Selected ticket category is not available' },
    ]);
  }

  // Step 4: Validate answers strictly against stored event.formFields (Rule 3)
  // before reserving any seat so invalid payloads never trigger seat churn.
  const parsedAnswers = validateDynamicAnswers(
    event.formFields || [],
    payload?.answers
  );

  // Step 5: Reserve ONE seat atomically using a single findOneAndUpdate (Rule 2).
  // All eligibility checks (published, not deleted, not closed, not taken down,
  // inside registration window, totalRemaining > 0, and active ticket remaining > 0)
  // execute atomically inside MongoDB so parallel requests cannot oversell seats.
  const now = new Date();
  const reservedEvent = await Event.findOneAndUpdate(
    {
      _id: event._id,
      status: 'published',
      deletedAt: null,
      registrationsClosed: false,
      takenDownByAdmin: { $ne: true },
      registrationStart: { $lte: now },
      registrationEnd: { $gte: now },
      totalRemaining: { $gt: 0 },
      ticketCategories: {
        $elemMatch: {
          _id: categoryObjectId,
          isActive: true,
          remaining: { $gt: 0 },
        },
      },
    },
    {
      $inc: {
        totalRemaining: -1,
        'ticketCategories.$.remaining': -1,
      },
    },
    { new: true }
  );

  // Step 6: If the atomic reservation did not match, return a clear reason without creating a registration
  if (!reservedEvent) {
    const freshEvent = await Event.findById(event._id);
    const state = freshEvent ? computeRegistrationState(freshEvent, now) : 'closed';

    const stateMessages = {
      not_started: 'Registrations have not opened yet.',
      ended: 'Registrations have ended.',
      closed: 'Registrations are currently closed.',
      cancelled: 'This event has been cancelled.',
      sold_out: 'Sorry, this event is sold out.',
    };

    throw new AppError(
      stateMessages[state] ||
        'Sorry, this ticket category is sold out or unavailable.',
      409
    );
  }

  // Step 7: Build normalized Registration payload (answers stored as an array, not a Map)
  const reservedCat = (reservedEvent.ticketCategories || []).find(
    (cat) => cat._id.toString() === ticketCategoryId
  );
  const ticketCategoryName = reservedCat?.name || selectedCategory.name;

  const sortedFields = [...(event.formFields || [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0)
  );
  const answersArray = sortedFields.map((field) => ({
    fieldKey: field.key,
    label: field.label,
    type: field.type,
    value: parsedAnswers[field.key],
  }));

  const name = String(parsedAnswers.name).trim();
  const email = String(parsedAnswers.email).trim().toLowerCase();
  const phone =
    typeof parsedAnswers.phone === 'string' ? parsedAnswers.phone.trim() : '';

  // Step 8: Persist Registration; if create fails for ANY reason (including duplicate
  // { eventId, email } E11000), release the reserved seat immediately with a compensating $inc.
  let registration = null;
  const maxCodeAttempts = 3;

  try {
    for (let attempt = 0; attempt < maxCodeAttempts; attempt += 1) {
      const registrationId = generateRegistrationId(reservedEvent.name);
      try {
        registration = await Registration.create({
          registrationId,
          eventId: reservedEvent._id,
          organizationId: reservedEvent.organizationId,
          ticketCategoryId: categoryObjectId,
          ticketCategoryName,
          name,
          email,
          phone,
          answers: answersArray,
          status: 'confirmed',
          emailSent: false,
        });
        break;
      } catch (createErr) {
        const isRegIdCollision =
          createErr?.code === 11000 &&
          (createErr?.keyPattern?.registrationId ||
            String(createErr?.message || '').includes('registrationId'));
        if (isRegIdCollision && attempt < maxCodeAttempts - 1) {
          continue;
        }
        throw createErr;
      }
    }
  } catch (err) {
    // Compensating atomic release so failed inserts never leak seat inventory
    await Event.updateOne(
      {
        _id: reservedEvent._id,
        'ticketCategories._id': categoryObjectId,
      },
      {
        $inc: {
          totalRemaining: 1,
          'ticketCategories.$.remaining': 1,
        },
      }
    );

    if (err?.code === 11000) {
      throw new AppError(
        'You have already registered for this event with this email address.',
        409,
        [
          {
            field: 'answers.email',
            message: 'This email is already registered for this event',
          },
        ]
      );
    }

    throw err;
  }

  // Step 9: Send confirmation email (best-effort; never fails registration)
  await sendRegistrationConfirmationEmail(registration, reservedEvent);

  return {
    registrationId: registration.registrationId,
    status: registration.status,
    ticketCategoryName: registration.ticketCategoryName,
    name: registration.name,
    emailSent: registration.emailSent,
    event: {
      name: reservedEvent.name,
      slug: reservedEvent.slug,
      startAt: reservedEvent.startAt,
      endAt: reservedEvent.endAt,
      timezone: reservedEvent.timezone,
      mode: reservedEvent.mode,
      venue: reservedEvent.venue,
    },
  };
}

/**
 * Look up a minimal public confirmation summary by registrationId without
 * exposing email, phone, or custom form answers (no participant PII leak).
 */
export async function getPublicRegistrationConfirmation(registrationId) {
  const code = String(registrationId || '').trim().toUpperCase();
  if (!code) {
    throw new AppError('Registration not found', 404);
  }

  const registration = await Registration.findOne({ registrationId: code })
    .populate('eventId', 'name slug startAt endAt timezone mode venue deletedAt')
    .select('registrationId status ticketCategoryName name eventId')
    .lean();

  if (!registration || !registration.eventId || registration.eventId.deletedAt) {
    throw new AppError('Registration not found', 404);
  }

  return {
    registrationId: registration.registrationId,
    status: registration.status,
    ticketCategoryName: registration.ticketCategoryName,
    name: registration.name,
    event: {
      name: registration.eventId.name,
      slug: registration.eventId.slug,
      startAt: registration.eventId.startAt,
      endAt: registration.eventId.endAt,
      timezone: registration.eventId.timezone,
      mode: registration.eventId.mode,
      venue: {
        name: registration.eventId.venue?.name || '',
        address: registration.eventId.venue?.address || '',
        mapLink: registration.eventId.venue?.mapLink || '',
      },
    },
  };
}

/**
 * Release 1 reserved seat back to an event and ticket category (e.g. organizer cancel).
 */
export async function releaseSeatForRegistration(eventId, ticketCategoryId) {
  await Event.updateOne(
    {
      _id: eventId,
      'ticketCategories._id': ticketCategoryId,
    },
    {
      $inc: {
        totalRemaining: 1,
        'ticketCategories.$.remaining': 1,
      },
    }
  );
}

/**
 * Atomically reserve 1 seat when an organizer restores a cancelled registration.
 * Uses a single atomic findOneAndUpdate matching capacity invariants (Rule 2).
 */
export async function reserveSeatForReconfirmation(eventId, ticketCategoryId) {
  const updatedEvent = await Event.findOneAndUpdate(
    {
      _id: eventId,
      deletedAt: null,
      status: { $ne: 'cancelled' },
      takenDownByAdmin: { $ne: true },
      totalRemaining: { $gt: 0 },
      ticketCategories: {
        $elemMatch: {
          _id: ticketCategoryId,
          isActive: true,
          remaining: { $gt: 0 },
        },
      },
    },
    {
      $inc: {
        totalRemaining: -1,
        'ticketCategories.$.remaining': -1,
      },
    },
    { new: true }
  );

  return updatedEvent;
}

/**
 * List publicly discoverable published events from active organizations (zero PII).
 */
export async function listPublicEvents({
  search = '',
  category = 'all',
  mode = 'all',
  page = 1,
  limit = 12,
} = {}) {
  const activeOrgIds = await Organization.find({ isActive: true }).distinct('_id');
  const filter = {
    organizationId: { $in: activeOrgIds },
    status: 'published',
    deletedAt: null,
    takenDownByAdmin: { $ne: true },
  };

  if (category && category !== 'all') {
    filter.category = new RegExp(`^${escapeRegex(category)}$`, 'i');
  }

  if (mode && mode !== 'all') {
    filter.mode = mode;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { name: regex },
      { category: regex },
      { description: regex },
      { 'venue.name': regex },
    ];
  }

  const skip = (page - 1) * limit;
  const [events, total] = await Promise.all([
    Event.find(filter)
      .sort({ startAt: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Event.countDocuments(filter),
  ]);

  return {
    events: events.map((evt) => toPublicEvent(evt)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
