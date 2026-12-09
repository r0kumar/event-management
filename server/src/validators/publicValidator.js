import { z } from 'zod';

/**
 * Outer request envelope validation for public event registration.
 * Inner `answers` keys/values are validated dynamically against stored event.formFields.
 */
export const publicRegisterEnvelopeSchema = z.object({
  ticketCategoryId: z
    .string({ required_error: 'Please select a ticket category' })
    .trim()
    .min(1, 'Please select a ticket category'),
  // Honeypot trap field (must remain empty for genuine submissions)
  website: z.string().optional().default(''),
  answers: z.record(z.unknown(), {
    required_error: 'Registration form answers are required',
    invalid_type_error: 'Registration form answers must be an object',
  }),
});

export const listPublicEventsQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(''),
  category: z.string().trim().max(60).optional().default('all'),
  mode: z.enum(['all', 'offline', 'online']).optional().default('all'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(30).optional().default(12),
});
