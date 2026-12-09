import mongoose from 'mongoose';
import { z } from 'zod';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseDateValue(val, isEnd) {
  if (!val || val.trim() === '') return undefined;
  const trimmed = val.trim();
  // Interpret YYYY-MM-DD calendar filters in IST (+05:30) to match default event timezone
  const date = DATE_ONLY_REGEX.test(trimmed)
    ? new Date(`${trimmed}${isEnd ? 'T23:59:59.999+05:30' : 'T00:00:00.000+05:30'}`)
    : new Date(trimmed);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  if (isEnd && !DATE_ONLY_REGEX.test(trimmed)) {
    date.setUTCHours(23, 59, 59, 999);
  }
  return date;
}

export const listParticipantsQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional().default(''),
    ticketCategoryId: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || mongoose.Types.ObjectId.isValid(val),
        'Invalid ticket category filter'
      )
      .optional()
      .default(''),
    status: z
      .enum(['all', 'confirmed', 'cancelled'])
      .optional()
      .default('all'),
    from: z.string().trim().optional().default(''),
    to: z.string().trim().optional().default(''),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(100, 'Limit cannot exceed 100')
      .optional()
      .default(20),
  })
  .superRefine((data, ctx) => {
    const fromDate = parseDateValue(data.from, false);
    if (fromDate === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['from'],
        message: 'Invalid start date filter',
      });
    }

    const toDate = parseDateValue(data.to, true);
    if (toDate === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: 'Invalid end date filter',
      });
    }

    if (fromDate && toDate && fromDate > toDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: '"To" date must be on or after "From" date',
      });
    }
  })
  .transform((data) => ({
    ...data,
    fromDate: parseDateValue(data.from, false),
    toDate: parseDateValue(data.to, true),
  }));

export const updateParticipantStatusSchema = z.object({
  status: z.enum(['confirmed', 'cancelled'], {
    errorMap: () => ({ message: 'Status must be confirmed or cancelled' }),
  }),
});
