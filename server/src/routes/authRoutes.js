import { Router } from 'express';
import {
  login,
  logout,
  me,
  register,
  updateMe,
} from '../controllers/authController.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { upload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/authValidator.js';

const router = Router();

// Multipart registration with optional organization logo
router.post(
  '/register',
  authLimiter,
  upload.single('logo'),
  validate(registerSchema),
  register
);

router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/logout', logout);
router.get('/me', requireAuth, me);
router.patch(
  '/me',
  requireAuth,
  upload.single('logo'),
  validate(updateProfileSchema),
  updateMe
);

export default router;
