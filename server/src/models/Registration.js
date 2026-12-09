import mongoose from 'mongoose';
import { FORM_FIELD_TYPES } from '../utils/constants.js';

const answerSchema = new mongoose.Schema(
  {
    fieldKey: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    type: { type: String, required: true, enum: FORM_FIELD_TYPES },
    value: { type: mongoose.Schema.Types.Mixed },
  },
  { _id: false }
);

const registrationSchema = new mongoose.Schema(
  {
    registrationId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    // Denormalized so org-scoped dashboard & listing queries stay fast
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    ticketCategoryId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    ticketCategoryName: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    phone: { type: String, trim: true, default: '' },
    answers: { type: [answerSchema], default: [] },
    status: {
      type: String,
      enum: ['confirmed', 'cancelled'],
      default: 'confirmed',
    },
    emailSent: { type: Boolean, default: false },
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

registrationSchema.index({ eventId: 1, createdAt: -1 });
registrationSchema.index({ eventId: 1, email: 1 }, { unique: true });
registrationSchema.index({ organizationId: 1, createdAt: -1 });

export const Registration = mongoose.model('Registration', registrationSchema);
