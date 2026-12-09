import { asyncHandler } from '../middleware/asyncHandler.js';
import { saveUploadedImage } from '../middleware/upload.js';
import { AppError } from '../utils/AppError.js';

/**
 * POST /api/uploads
 * Accepts a single image under field name "image" (or "file"), validates magic bytes,
 * stores under /server/uploads with a random filename, and returns { url }.
 */
export const uploadSingleAsset = asyncHandler(async (req, res) => {
  const file =
    req.file || req.files?.image?.[0] || req.files?.file?.[0] || null;

  if (!file) {
    throw new AppError('Please select an image file to upload', 400);
  }

  const url = await saveUploadedImage(file);
  res.status(201).json({ url });
});
