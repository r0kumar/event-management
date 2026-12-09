import { Router } from 'express';
import {
  cancelEvent,
  closeRegistrations,
  createEvent,
  deleteEvent,
  duplicateEvent,
  getEvent,
  getEventPreview,
  listEvents,
  patchEvent,
  publishEvent,
  putFormFields,
  putLandingPage,
  putTickets,
  reopenRegistrations,
  unpublishEvent,
  uploadEventMedia,
} from '../controllers/eventController.js';
import {
  exportParticipantsCsv,
  getParticipantDetail,
  getParticipants,
  getStats,
  patchParticipantStatus,
} from '../controllers/participantController.js';
import { loadOwnedEvent } from '../middleware/loadOwnedEvent.js';
import { parseMultipartJson } from '../middleware/parseMultipartJson.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { upload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  updateFormFieldsSchema,
  updateLandingPageSchema,
  updateTicketsSchema,
} from '../validators/builderValidator.js';
import {
  createEventSchema,
  listEventsQuerySchema,
  updateEventMediaSchema,
  updateEventSchema,
} from '../validators/eventValidator.js';
import {
  listParticipantsQuerySchema,
  updateParticipantStatusSchema,
} from '../validators/participantValidator.js';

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

router.post(
  '/:eventId/media',
  loadOwnedEvent,
  eventMediaUpload,
  validate(updateEventMediaSchema),
  uploadEventMedia
);
router.put(
  '/:eventId/tickets',
  loadOwnedEvent,
  validate(updateTicketsSchema),
  putTickets
);
router.put(
  '/:eventId/form-fields',
  loadOwnedEvent,
  validate(updateFormFieldsSchema),
  putFormFields
);
router.put(
  '/:eventId/landing-page',
  loadOwnedEvent,
  validate(updateLandingPageSchema),
  putLandingPage
);
router.get('/:eventId/preview', loadOwnedEvent, getEventPreview);
router.get('/:eventId/stats', loadOwnedEvent, getStats);
router.get(
  '/:eventId/participants',
  loadOwnedEvent,
  validate(listParticipantsQuerySchema, 'query'),
  getParticipants
);
// Register /export before /:registrationId so "export" is never treated as an ID
router.get(
  '/:eventId/participants/export',
  loadOwnedEvent,
  validate(listParticipantsQuerySchema, 'query'),
  exportParticipantsCsv
);
router.get(
  '/:eventId/participants/:registrationId',
  loadOwnedEvent,
  getParticipantDetail
);
router.patch(
  '/:eventId/participants/:registrationId/status',
  loadOwnedEvent,
  validate(updateParticipantStatusSchema),
  patchParticipantStatus
);
router.post('/:eventId/duplicate', loadOwnedEvent, duplicateEvent);
router.post('/:eventId/publish', loadOwnedEvent, publishEvent);
router.post('/:eventId/unpublish', loadOwnedEvent, unpublishEvent);
router.post(
  '/:eventId/close-registrations',
  loadOwnedEvent,
  closeRegistrations
);
router.post(
  '/:eventId/reopen-registrations',
  loadOwnedEvent,
  reopenRegistrations
);
router.post('/:eventId/cancel', loadOwnedEvent, cancelEvent);
router.delete('/:eventId', loadOwnedEvent, deleteEvent);

export default router;
