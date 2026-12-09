import { z } from 'zod';

const PHONE_REGEX = /^\+?[0-9]{7,15}$/;

export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Organization name is required' })
    .trim()
    .min(2, 'Organization name must be at least 2 characters')
    .max(120, 'Organization name cannot exceed 120 characters'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Please enter a valid email address')
    .max(254, 'Email cannot exceed 254 characters')
    .transform((val) => val.toLowerCase()),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || PHONE_REGEX.test(val),
      'Phone must be 7-15 digits with an optional leading +'
    )
    .optional()
    .default(''),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password cannot exceed 128 characters'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description cannot exceed 1000 characters')
    .optional()
    .default(''),
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Please enter a valid email address')
    .transform((val) => val.toLowerCase()),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required')
    .max(128, 'Password cannot exceed 128 characters'),
});

export const updateProfileSchema = z
  .object({
    name: z
      .string({ required_error: 'Organization name is required' })
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(120, 'Organization name cannot exceed 120 characters')
      .optional(),
    phone: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || PHONE_REGEX.test(val),
        'Phone must be 7-15 digits with an optional leading +'
      )
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000, 'Description cannot exceed 1000 characters')
      .optional(),
    removeLogo: z
      .union([z.boolean(), z.literal('true'), z.literal('false')])
      .optional(),
    currentPassword: z.string().max(128).optional().default(''),
    newPassword: z.string().max(128).optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.newPassword && data.newPassword.length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['newPassword'],
        message: 'New password must be at least 8 characters',
      });
    }
    if (data.newPassword && !data.currentPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['currentPassword'],
        message: 'Current password is required to set a new password',
      });
    }
  });
