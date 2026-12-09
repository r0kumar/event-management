import mongoose from 'mongoose';
import {
  DEFAULT_TIMEZONE,
  EVENT_MODES,
  EVENT_STATUSES,
  FIELD_KEY_REGEX,
  FONT_ALLOWLIST,
  FORM_FIELD_TYPES,
  SECTION_TYPES,
} from '../utils/constants.js';

/**
 * Factory functions ensure each new Event document gets fresh default arrays/objects.
 */
export function createDefaultFormFields() {
  return [
    {
      key: 'name',
      label: 'Full Name',
      type: 'text',
      required: true,
      placeholder: 'Enter your full name',
      options: [],
      order: 0,
      locked: true,
    },
    {
      key: 'email',
      label: 'Email Address',
      type: 'email',
      required: true,
      placeholder: 'you@example.com',
      options: [],
      order: 1,
      locked: true,
    },
    {
      key: 'phone',
      label: 'Phone Number',
      type: 'phone',
      required: false,
      placeholder: '+919876543210',
      options: [],
      order: 2,
      locked: false,
    },
  ];
}

export function createDefaultSections() {
  return [
    {
      type: 'about',
      title: 'About This Event',
      enabled: true,
      order: 0,
      content: { html: '' },
    },
    {
      type: 'schedule',
      title: 'Schedule',
      enabled: false,
      order: 1,
      content: { items: [] },
    },
    {
      type: 'speakers',
      title: 'Speakers',
      enabled: false,
      order: 2,
      content: { items: [] },
    },
    {
      type: 'sponsors',
      title: 'Sponsors',
      enabled: false,
      order: 3,
      content: { items: [] },
    },
    {
      type: 'venue',
      title: 'Venue & Location',
      enabled: true,
      order: 4,
      content: {},
    },
    {
      type: 'faqs',
      title: 'FAQs',
      enabled: false,
      order: 5,
      content: { items: [] },
    },
    {
      type: 'contact',
      title: 'Contact',
      enabled: true,
      order: 6,
      content: {},
    },
  ];
}

const ticketCategorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, trim: true, default: '', maxlength: 400 },
  quantity: { type: Number, required: true, min: 0 },
  // Decremented atomically in registrationService
  remaining: { type: Number, required: true, min: 0 },
  isActive: { type: Boolean, default: true },
});

const formFieldSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
      match: FIELD_KEY_REGEX,
    },
    label: { type: String, required: true, trim: true, maxlength: 100 },
    type: { type: String, required: true, enum: FORM_FIELD_TYPES },
    required: { type: Boolean, default: false },
    placeholder: { type: String, trim: true, default: '', maxlength: 160 },
    options: { type: [String], default: [] },
    order: { type: Number, default: 0 },
    locked: { type: Boolean, default: false },
  },
  { _id: false }
);

const sectionSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, enum: SECTION_TYPES },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    enabled: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    content: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    // Omit default so drafts leave slug undefined and sparse unique index ignores them
    slug: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      lowercase: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, default: '', maxlength: 5000 },
    category: { type: String, trim: true, default: 'General', maxlength: 60 },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    timezone: { type: String, trim: true, default: DEFAULT_TIMEZONE },
    mode: { type: String, enum: EVENT_MODES, default: 'offline' },
    venue: {
      name: { type: String, trim: true, default: '', maxlength: 160 },
      address: { type: String, trim: true, default: '', maxlength: 300 },
      mapLink: { type: String, trim: true, default: '' },
    },
    onlineLink: { type: String, trim: true, default: '' },
    organizer: {
      name: { type: String, trim: true, default: '', maxlength: 120 },
      email: { type: String, trim: true, lowercase: true, default: '' },
      phone: { type: String, trim: true, default: '' },
    },
    contact: {
      email: { type: String, trim: true, lowercase: true, default: '' },
      phone: { type: String, trim: true, default: '' },
    },
    bannerUrl: { type: String, trim: true, default: '' },
    logoUrl: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: EVENT_STATUSES,
      default: 'draft',
    },
    registrationsClosed: { type: Boolean, default: false },
    takenDownByAdmin: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    registrationStart: { type: Date },
    registrationEnd: { type: Date },
    maxRegistrations: { type: Number, default: 0, min: 0 },
    // Decremented atomically in registrationService
    totalRemaining: { type: Number, default: 0, min: 0 },
    ticketCategories: { type: [ticketCategorySchema], default: [] },
    formFields: { type: [formFieldSchema], default: createDefaultFormFields },
    landingPage: {
      template: { type: String, enum: ['classic'], default: 'classic' },
      theme: {
        primaryColor: { type: String, default: '#4f46e5' },
        backgroundColor: { type: String, default: '#ffffff' },
        textColor: { type: String, default: '#0f172a' },
        fontFamily: {
          type: String,
          enum: FONT_ALLOWLIST,
          default: 'Inter',
        },
      },
      hero: {
        heading: { type: String, trim: true, default: '', maxlength: 160 },
        subheading: { type: String, trim: true, default: '', maxlength: 300 },
        highlights: { type: [String], default: [] },
      },
      sections: { type: [sectionSchema], default: createDefaultSections },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

eventSchema.index({ organizationId: 1, createdAt: -1 });
eventSchema.index({ organizationId: 1, status: 1, startAt: 1 });

export const Event = mongoose.model('Event', eventSchema);
