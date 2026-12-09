import { customAlphabet } from 'nanoid';
import { AppError } from '../utils/AppError.js';

const generateSuffix = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 4);
const MAX_SLUG_ATTEMPTS = 5;

/**
 * Convert an event title into a clean URL-safe base slug.
 */
export function slugifyName(name) {
  const base = String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');

  return base || 'event';
}

export function generateCandidateSlug(name) {
  return `${slugifyName(name)}-${generateSuffix()}`;
}

/**
 * Publish an event while preserving slug immutability after first publish.
 * If the event has never been published, allocates "<slugified-name>-<4chars>"
 * and retries on MongoDB E11000 slug collisions.
 */
export async function publishEventWithSlug(
  event,
  suffixGenerator = generateSuffix
) {
  event.status = 'published';

  // Slug is immutable after first publish: republishing reuses existing slug
  if (event.slug) {
    await event.save();
    return event;
  }

  const base = slugifyName(event.name);
  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt += 1) {
    event.slug = `${base}-${suffixGenerator()}`;
    try {
      await event.save();
      return event;
    } catch (err) {
      const isSlugCollision =
        err?.code === 11000 &&
        (err?.keyPattern?.slug || String(err?.message || '').includes('slug'));
      if (!isSlugCollision) {
        throw err;
      }
    }
  }

  event.slug = undefined;
  throw new AppError(
    'Could not allocate a unique event URL slug; please try again',
    409
  );
}
