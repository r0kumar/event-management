/**
 * Compute the current registration lifecycle state for an event.
 * Returns one of: 'not_started' | 'open' | 'ended' | 'sold_out' | 'closed' | 'cancelled'.
 */
export function computeRegistrationState(event, now = new Date()) {
  if (event.status === 'cancelled' || event.takenDownByAdmin) {
    return 'cancelled';
  }

  if (event.registrationsClosed) {
    return 'closed';
  }

  const start = event.registrationStart
    ? new Date(event.registrationStart)
    : null;
  const end = event.registrationEnd ? new Date(event.registrationEnd) : null;

  if (start && now < start) {
    return 'not_started';
  }

  if (end && now > end) {
    return 'ended';
  }

  const activeCategories = (event.ticketCategories || []).filter(
    (cat) => cat.isActive
  );
  const allCategoriesEmpty =
    activeCategories.length === 0 ||
    activeCategories.every((cat) => (cat.remaining ?? 0) <= 0);

  if ((event.totalRemaining ?? 0) <= 0 || allCategoriesEmpty) {
    return 'sold_out';
  }

  return 'open';
}
