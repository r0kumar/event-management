import { asyncHandler } from '../middleware/asyncHandler.js';
import {
  updateEventFormFields,
  updateEventLandingPage,
  updateEventTickets,
} from '../services/builderService.js';
import { toPublicEvent } from '../services/eventPresenter.js';
import {
  closeEventRegistrations,
  publishOwnedEvent,
  reopenEventRegistrations,
  unpublishOwnedEvent,
} from '../services/publishService.js';
import { computeRegistrationState } from '../services/registrationState.js';
import {
  cancelOwnedEvent,
  createDraftEvent,
  duplicateOwnedEvent,
  listOrganizationEvents,
  softDeleteOwnedEvent,
  updateEventMedia,
  updateOwnedEvent,
} from '../services/eventService.js';

export const createEvent = asyncHandler(async (req, res) => {
  const event = await createDraftEvent(req.user.id, req.body, req.files);
  res.status(201).json({ event });
});

export const listEvents = asyncHandler(async (req, res) => {
  const result = await listOrganizationEvents(req.user.id, req.query);
  res.status(200).json(result);
});

export const getEvent = (req, res) => {
  res.status(200).json({ event: req.event });
};

export const patchEvent = asyncHandler(async (req, res) => {
  const event = await updateOwnedEvent(req.event, req.body, req.files);
  res.status(200).json({ event });
});

export const uploadEventMedia = asyncHandler(async (req, res) => {
  const event = await updateEventMedia(req.event, req.files, req.body);
  res.status(200).json({ event });
});

export const cancelEvent = asyncHandler(async (req, res) => {
  const event = await cancelOwnedEvent(req.event);
  res.status(200).json({ event });
});

export const deleteEvent = asyncHandler(async (req, res) => {
  await softDeleteOwnedEvent(req.event);
  res.status(200).json({ message: 'Event deleted successfully' });
});

export const duplicateEvent = asyncHandler(async (req, res) => {
  const event = await duplicateOwnedEvent(req.event);
  res.status(201).json({ event });
});

export const putTickets = asyncHandler(async (req, res) => {
  const event = await updateEventTickets(req.event, req.body);
  res.status(200).json({ event });
});

export const putFormFields = asyncHandler(async (req, res) => {
  const event = await updateEventFormFields(req.event, req.body);
  res.status(200).json({ event });
});

export const putLandingPage = asyncHandler(async (req, res) => {
  const event = await updateEventLandingPage(req.event, req.body);
  res.status(200).json({ event });
});

export const getEventPreview = (req, res) => {
  res
    .status(200)
    .json({ event: toPublicEvent(req.event, { includeOnlineLink: true }) });
};

export const publishEvent = asyncHandler(async (req, res) => {
  const event = await publishOwnedEvent(req.event);
  res.status(200).json({
    event,
    registrationState: computeRegistrationState(event),
  });
});

export const unpublishEvent = asyncHandler(async (req, res) => {
  const event = await unpublishOwnedEvent(req.event);
  res.status(200).json({
    event,
    registrationState: computeRegistrationState(event),
  });
});

export const closeRegistrations = asyncHandler(async (req, res) => {
  const event = await closeEventRegistrations(req.event);
  res.status(200).json({
    event,
    registrationState: computeRegistrationState(event),
  });
});

export const reopenRegistrations = asyncHandler(async (req, res) => {
  const event = await reopenEventRegistrations(req.event);
  res.status(200).json({
    event,
    registrationState: computeRegistrationState(event),
  });
});
