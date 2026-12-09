import { asyncHandler } from '../middleware/asyncHandler.js';
import { toPublicEvent } from '../services/eventPresenter.js';
import {
  findPublicEventBySlug,
  getPublicRegistrationConfirmation,
  listPublicEvents,
  registerForEventBySlug,
} from '../services/registrationService.js';

/**
 * GET /api/public/events
 */
export const getPublicEvents = asyncHandler(async (req, res) => {
  const result = await listPublicEvents(req.query);
  res.status(200).json(result);
});

/**
 * GET /api/public/events/:slug
 */
export const getPublicEvent = asyncHandler(async (req, res) => {
  const event = await findPublicEventBySlug(req.params.slug);
  res.status(200).json({ event: toPublicEvent(event) });
});

/**
 * POST /api/public/events/:slug/register
 */
export const registerPublicAttendee = asyncHandler(async (req, res) => {
  const confirmation = await registerForEventBySlug(req.params.slug, req.body);
  res.status(201).json({ registration: confirmation });
});

/**
 * GET /api/public/registrations/:registrationId
 */
export const getPublicRegistration = asyncHandler(async (req, res) => {
  const confirmation = await getPublicRegistrationConfirmation(
    req.params.registrationId
  );
  res.status(200).json({ registration: confirmation });
});
