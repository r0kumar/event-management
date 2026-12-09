import { Router } from 'express';
import {
  getPublicEvent,
  getPublicEvents,
  getPublicRegistration,
  registerPublicAttendee,
} from '../controllers/publicController.js';
import { publicRegisterLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  listPublicEventsQuerySchema,
  publicRegisterEnvelopeSchema,
} from '../validators/publicValidator.js';

const router = Router();

router.get(
  '/events',
  validate(listPublicEventsQuerySchema, 'query'),
  getPublicEvents
);
router.get('/events/:slug', getPublicEvent);
router.post(
  '/events/:slug/register',
  publicRegisterLimiter,
  validate(publicRegisterEnvelopeSchema),
  registerPublicAttendee
);
router.get('/registrations/:registrationId', getPublicRegistration);

export default router;
