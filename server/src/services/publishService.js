import { AppError } from '../utils/AppError.js';
import { publishEventWithSlug } from './slugService.js';

/**
 * Return structured completeness issues for an event without throwing.
 * Used by both publish validation and the Overview stats endpoint.
 */
export function getEventCompletenessErrors(event) {
  const errors = [];

  if (!event.name?.trim()) {
    errors.push({ field: 'name', message: 'Event name is required' });
  }

  if (
    !event.startAt ||
    !event.endAt ||
    new Date(event.endAt) <= new Date(event.startAt)
  ) {
    errors.push({
      field: 'endAt',
      message: 'Valid event start and end dates are required',
    });
  }

  if (event.mode === 'offline' && !event.venue?.name?.trim()) {
    errors.push({
      field: 'venue.name',
      message: 'Venue name is required for offline events before publishing',
    });
  }

  if (event.mode === 'online' && !event.onlineLink?.trim()) {
    errors.push({
      field: 'onlineLink',
      message: 'Online meeting link is required for online events before publishing',
    });
  }

  if (
    !event.registrationStart ||
    !event.registrationEnd ||
    new Date(event.registrationEnd) <= new Date(event.registrationStart)
  ) {
    errors.push({
      field: 'registrationEnd',
      message: 'Configure a valid registration window in the Tickets tab before publishing',
    });
  }

  if ((event.maxRegistrations ?? 0) <= 0) {
    errors.push({
      field: 'maxRegistrations',
      message: 'Set max registrations greater than 0 in the Tickets tab before publishing',
    });
  }

  const hasActiveTickets = (event.ticketCategories || []).some(
    (cat) => cat.isActive && (cat.quantity ?? 0) > 0
  );
  if (!hasActiveTickets) {
    errors.push({
      field: 'ticketCategories',
      message: 'Add at least one active ticket category with quantity > 0 before publishing',
    });
  }

  const fieldKeys = new Set((event.formFields || []).map((f) => f.key));
  if (!fieldKeys.has('name') || !fieldKeys.has('email')) {
    errors.push({
      field: 'formFields',
      message: 'Registration form must contain locked name and email fields',
    });
  }

  return errors;
}

/**
 * Validate that an event has all required details, registration window,
 * active ticket inventory, and form fields before going live.
 */
export function validateEventCompleteness(event) {
  const errors = getEventCompletenessErrors(event);
  if (errors.length > 0) {
    throw new AppError(errors[0].message, 400, errors);
  }
}

export async function publishOwnedEvent(event) {
  if (event.status === 'cancelled') {
    throw new AppError('Cancelled events cannot be published', 400);
  }
  if (event.takenDownByAdmin) {
    throw new AppError('This event has been taken down and cannot be published', 403);
  }

  validateEventCompleteness(event);
  return publishEventWithSlug(event);
}

export async function unpublishOwnedEvent(event) {
  if (event.status === 'cancelled') {
    throw new AppError('Cancelled events cannot be unpublished', 400);
  }
  if (event.status === 'draft') {
    throw new AppError('Event is already a draft', 400);
  }

  // Keep event.slug untouched so URL remains immutable across unpublish/republish
  event.status = 'draft';
  await event.save();
  return event;
}

export async function closeEventRegistrations(event) {
  if (event.status === 'cancelled') {
    throw new AppError('Cancelled events already have registrations closed', 400);
  }

  event.registrationsClosed = true;
  await event.save();
  return event;
}

export async function reopenEventRegistrations(event) {
  if (event.status === 'cancelled') {
    throw new AppError('Cannot reopen registrations on a cancelled event', 400);
  }

  event.registrationsClosed = false;
  await event.save();
  return event;
}
