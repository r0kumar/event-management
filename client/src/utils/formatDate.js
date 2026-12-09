/**
 * Format an ISO date string into a readable local/timezone string.
 */
export function formatEventDate(value, timezone = 'Asia/Kolkata') {
  if (!value) return 'TBD';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'TBD';

  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone || 'Asia/Kolkata',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

/**
 * Convert an ISO date string into the YYYY-MM-DDTHH:mm string
 * expected by HTML <input type="datetime-local" />.
 */
export function toDatetimeLocalValue(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function getEventStatusVariant(status) {
  if (status === 'published') return 'success';
  if (status === 'cancelled') return 'danger';
  return 'warning';
}
