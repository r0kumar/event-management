import { z } from 'zod';
import { PHONE_REGEX } from './constants.js';

/**
 * Ensure external URLs only use http:// or https:// protocols,
 * blocking javascript:, data:, file:, etc.
 */
export function isSafeHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const httpUrlFieldSchema = z
  .string()
  .trim()
  .max(2048, 'URL is too long')
  .refine(
    (val) => val === '' || isSafeHttpUrl(val),
    'URL must start with http:// or https://'
  );

export const optionalHttpUrlSchema = httpUrlFieldSchema.optional().default('');

export const phoneFieldSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || PHONE_REGEX.test(val),
    'Phone must be 7-15 digits with an optional leading +'
  );

export const optionalPhoneSchema = phoneFieldSchema.optional().default('');

export const emailFieldSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || z.string().email().safeParse(val).success,
    'Please enter a valid email address'
  )
  .transform((val) => val.toLowerCase());

export const optionalEmailSchema = emailFieldSchema.optional().default('');

/**
 * Escape special regex characters before passing user search strings into $regex.
 */
export function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
