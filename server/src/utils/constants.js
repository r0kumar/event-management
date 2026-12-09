export const FONT_ALLOWLIST = Object.freeze([
  'Inter',
  'Plus Jakarta Sans',
  'Poppins',
  'Roboto',
  'Merriweather',
  'JetBrains Mono',
]);

export const EVENT_MODES = Object.freeze(['online', 'offline']);
export const EVENT_STATUSES = Object.freeze(['draft', 'published', 'cancelled']);

export const FORM_FIELD_TYPES = Object.freeze([
  'text',
  'textarea',
  'email',
  'phone',
  'number',
  'select',
  'radio',
  'checkbox',
  'date',
]);

export const SECTION_TYPES = Object.freeze([
  'about',
  'schedule',
  'speakers',
  'sponsors',
  'venue',
  'faqs',
  'contact',
]);

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export const HEX_COLOR_REGEX = /^#[0-9a-f]{6}$/i;
export const PHONE_REGEX = /^\+?[0-9]{7,15}$/;
export const FIELD_KEY_REGEX = /^[a-z0-9_]+$/;
