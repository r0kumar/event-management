import { Router } from 'express';
import { login, logout, me, register } from '../controllers/authController.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { upload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/authValidator.js';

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

export default router;
