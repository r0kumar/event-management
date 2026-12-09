import { z } from 'zod';
import { DEFAULT_TIMEZONE, EVENT_MODES } from '../utils/constants.js';
import {
  emailFieldSchema,
  httpUrlFieldSchema,
  optionalEmailSchema,
  optionalHttpUrlSchema,
  optionalPhoneSchema,
  phoneFieldSchema,
} from '../utils/validators.js';

const venueSchema = z
  .object({
    name: z.string().trim().max(160).optional().default(''),
    address: z.string().trim().max(300).optional().default(''),
    mapLink: optionalHttpUrlSchema,
  })
  .optional()
  .default({});

const organizerSchema = z
  .object({
    name: z.string().trim().max(120).optional().default(''),
    email: optionalEmailSchema,
    phone: optionalPhoneSchema,
  })
  .optional()
  .default({});

const contactSchema = z
  .object({
    email: optionalEmailSchema,
    phone: optionalPhoneSchema,
  })
  .optional()
  .default({});

export const createEventSchema = z
  .object({
    name: z
      .string({ required_error: 'Event name is required' })
      .trim()
      .min(2, 'Event name must be at least 2 characters')
      .max(150, 'Event name cannot exceed 150 characters'),
    description: z
      .string()
      .trim()
      .max(5000, 'Description cannot exceed 5000 characters')
      .optional()
      .default(''),
    category: z
      .string()
      .trim()
      .min(1, 'Category is required')
      .max(60, 'Category cannot exceed 60 characters')
      .optional()
      .default('General'),
    startAt: z.coerce.date({
      required_error: 'Start date and time are required',
      invalid_type_error: 'Invalid start date and time',
    }),
    endAt: z.coerce.date({
      required_error: 'End date and time are required',
      invalid_type_error: 'Invalid end date and time',
    }),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .optional()
      .default(DEFAULT_TIMEZONE),
    mode: z.enum(EVENT_MODES).optional().default('offline'),
    venue: venueSchema,
    onlineLink: optionalHttpUrlSchema,
    organizer: organizerSchema,
    contact: contactSchema,
  })
  .refine((data) => data.endAt > data.startAt, {
    path: ['endAt'],
    message: 'End date and time must be after start date and time',
  });

export const updateEventSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Event name must be at least 2 characters')
    .max(150, 'Event name cannot exceed 150 characters')
    .optional(),
  description: z
    .string()
    .trim()
    .max(5000, 'Description cannot exceed 5000 characters')
    .optional(),
  category: z
    .string()
    .trim()
    .min(1, 'Category is required')
    .max(60, 'Category cannot exceed 60 characters')
    .optional(),
  startAt: z.coerce
    .date({ invalid_type_error: 'Invalid start date and time' })
    .optional(),
  endAt: z.coerce
    .date({ invalid_type_error: 'Invalid end date and time' })
    .optional(),
  timezone: z.string().trim().min(1).max(60).optional(),
  mode: z.enum(EVENT_MODES).optional(),
  venue: z
    .object({
      name: z.string().trim().max(160).optional(),
      address: z.string().trim().max(300).optional(),
      mapLink: httpUrlFieldSchema.optional(),
    })
    .optional(),
  onlineLink: httpUrlFieldSchema.optional(),
  organizer: z
    .object({
      name: z.string().trim().max(120).optional(),
      email: emailFieldSchema.optional(),
      phone: phoneFieldSchema.optional(),
    })
    .optional(),
  contact: z
    .object({
      email: emailFieldSchema.optional(),
      phone: phoneFieldSchema.optional(),
    })
    .optional(),
  removeBanner: z.union([z.boolean(), z.literal('true'), z.literal('false')]).optional(),
  removeLogo: z.union([z.boolean(), z.literal('true'), z.literal('false')]).optional(),
});

export const updateEventMediaSchema = z.object({
  removeBanner: z.union([z.boolean(), z.literal('true'), z.literal('false')]).optional(),
  removeLogo: z.union([z.boolean(), z.literal('true'), z.literal('false')]).optional(),
});

export const listEventsQuerySchema = z.object({
  status: z.enum(['all', 'draft', 'published', 'cancelled']).optional().default('all'),
  category: z.string().trim().max(60).optional().default(''),
  mode: z.enum(['all', 'offline', 'online']).optional().default('all'),
  sort: z.enum(['newest', 'start_asc', 'name_asc']).optional().default('newest'),
  search: z.string().trim().max(100).optional().default(''),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});
