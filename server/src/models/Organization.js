import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
      maxlength: 20,
    },
    // Excluded by default from queries; explicitly select('+passwordHash') only during login
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    logoUrl: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    role: {
      type: String,
      enum: ['org', 'admin'],
      default: 'org',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Organization = mongoose.model('Organization', organizationSchema);
