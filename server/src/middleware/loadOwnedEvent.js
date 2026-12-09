import mongoose from 'mongoose';
import { Event } from '../models/Event.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from './asyncHandler.js';

/**
 * Enforce tenant isolation for all /api/events/:eventId/** routes.
 * Validates ObjectId, scopes strictly to req.user.id and deletedAt: null,
 * and always returns 404 (never 403) so cross-tenant existence is never leaked.
 */
export const loadOwnedEvent = asyncHandler(async (req, _res, next) => {
  const { eventId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new AppError('Event not found', 404);
  }

  const event = await Event.findOne({
    _id: eventId,
    organizationId: req.user.id,
    deletedAt: null,
  });

  if (!event) {
    throw new AppError('Event not found', 404);
  }

  req.event = event;
  next();
});
