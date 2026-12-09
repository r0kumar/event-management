import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { nanoid } from 'nanoid';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const ALLOWED_MIME_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

/**
 * Inspect file header bytes so spoofed Content-Type headers cannot bypass
 * image validation. Returns 'jpg' | 'png' | 'webp' | null.
 */
function detectImageType(buffer) {
  if (!buffer || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: "RIFF" + 4 bytes + "WEBP"
  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return 'webp';
  }

  return null;
}

// Keep uploaded file in memory until validation & auth checks pass,
// preventing orphaned files on disk when requests fail validation.
const storage = multer.memoryStorage();

export const upload = multer({
  storage,
  limits: {
    fileSize: env.uploadMaxMb * 1024 * 1024,
    files: 2,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
      return cb(
        new AppError('Only JPEG, PNG, and WebP images are allowed', 400)
      );
    }
    return cb(null, true);
  },
});

/**
 * Verify magic bytes, generate a random filename, and persist to /server/uploads.
 * Returns the public relative path (e.g. "/uploads/abc123.png").
 */
export async function saveUploadedImage(file) {
  if (!file) {
    return '';
  }

  const detectedExt = detectImageType(file.buffer);
  if (!detectedExt) {
    throw new AppError(
      'Uploaded file is not a valid JPEG, PNG, or WebP image',
      400
    );
  }

  await fs.promises.mkdir(env.uploadsDir, { recursive: true });

  // Use a random ID rather than user-supplied filenames to prevent traversal/collisions
  const filename = `${nanoid(16)}.${detectedExt}`;
  const targetPath = path.join(env.uploadsDir, filename);
  await fs.promises.writeFile(targetPath, file.buffer);

  return `/uploads/${filename}`;
}

/**
 * Best-effort removal of a locally stored upload (e.g. rollback on DB error).
 */
export async function deleteUploadedImage(logoUrl) {
  if (!logoUrl || !logoUrl.startsWith('/uploads/')) {
    return;
  }

  const filename = path.basename(logoUrl);
  const targetPath = path.join(env.uploadsDir, filename);
  await fs.promises.unlink(targetPath).catch(() => {});
}
