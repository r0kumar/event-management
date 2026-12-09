import { Router } from 'express';
import { uploadSingleAsset } from '../controllers/uploadController.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { upload } from '../middleware/upload.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  uploadLimiter,
  upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'file', maxCount: 1 },
  ]),
  uploadSingleAsset
);

export default router;
