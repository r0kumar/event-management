import { Router } from 'express';
import {
  cancelEvent,
  createEvent,
  deleteEvent,
  getEvent,
  listEvents,
  patchEvent,
  uploadEventMedia,
} from '../controllers/eventController.js';
import { loadOwnedEvent } from '../middleware/loadOwnedEvent.js';
import { parseMultipartJson } from '../middleware/parseMultipartJson.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { upload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  createEventSchema,
  listEventsQuerySchema,
  updateEventSchema,
} from '../validators/eventValidator.js';

const router = Router();
const eventMediaUpload = upload.fields([
  { name: 'banner', maxCount: 1 },
  { name: 'logo', maxCount: 1 },
]);
const multipartJsonFields = parseMultipartJson(['venue', 'organizer', 'contact']);

router.use(requireAuth);

router.post(
  '/',
  eventMediaUpload,
  multipartJsonFields,
  validate(createEventSchema),
  createEvent
);

router.get('/', validate(listEventsQuerySchema, 'query'), listEvents);

// Every /api/events/:eventId/** route uses requireAuth + loadOwnedEvent
router.get('/:eventId', loadOwnedEvent, getEvent);

router.patch(
  '/:eventId',
  loadOwnedEvent,
  eventMediaUpload,
  multipartJsonFields,
  validate(updateEventSchema),
  patchEvent
);

router.post('/:eventId/media', loadOwnedEvent, eventMediaUpload, uploadEventMedia);
router.post('/:eventId/cancel', loadOwnedEvent, cancelEvent);
router.delete('/:eventId', loadOwnedEvent, deleteEvent);

export default router;
