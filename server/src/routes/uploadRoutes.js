import { Router } from 'express';
import { uploadSingleAsset } from '../controllers/uploadController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { upload } from '../middleware/upload.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'file', maxCount: 1 },
  ]),
  uploadSingleAsset
);

export default router;
