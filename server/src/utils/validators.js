import sanitizeHtml from 'sanitize-html';
import { z } from 'zod';
import { PHONE_REGEX } from './constants.js';

const UPLOADED_IMAGE_PATH_REGEX =
  /^\/uploads\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/i;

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

/**
 * Image URLs may be either an http(s) URL or a locally uploaded /uploads/<id>.<ext> path.
 */
export const imageUrlFieldSchema = z
  .string()
  .trim()
  .max(2048, 'Image URL is too long')
  .refine(
    (val) =>
      val === '' ||
      UPLOADED_IMAGE_PATH_REGEX.test(val) ||
      isSafeHttpUrl(val),
    'Image URL must be an uploaded image path or start with http:// or https://'
  );

export const optionalImageUrlSchema = imageUrlFieldSchema.optional().default('');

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

/**
 * Sanitize rich HTML content (e.g. About section) against XSS using an
 * explicit tag and attribute allow-list.
 */
export function sanitizeRichHtml(dirtyHtml) {
  if (!dirtyHtml) return '';
  return sanitizeHtml(String(dirtyHtml), {
    allowedTags: [
      'p',
      'br',
      'strong',
      'b',
      'em',
      'i',
      'u',
      'ul',
      'ol',
      'li',
      'h2',
      'h3',
      'h4',
      'blockquote',
      'a',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', {
        target: '_blank',
        rel: 'noopener noreferrer',
      }),
    },
  });
}
