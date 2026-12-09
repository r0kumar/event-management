import { asyncHandler } from '../middleware/asyncHandler.js';
import {
  cancelOwnedEvent,
  createDraftEvent,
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
