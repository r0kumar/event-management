import { z } from 'zod';
import {
  FIELD_KEY_REGEX,
  FONT_ALLOWLIST,
  FORM_FIELD_TYPES,
  HEX_COLOR_REGEX,
} from '../utils/constants.js';
import {
  optionalEmailSchema,
  optionalHttpUrlSchema,
  optionalImageUrlSchema,
  optionalPhoneSchema,
} from '../utils/validators.js';

// ---------------------------------------------------------------------------
// 1. Tickets Builder Validation
// ---------------------------------------------------------------------------

const ticketCategorySchema = z.object({
  _id: z.string().trim().optional(),
  name: z
    .string({ required_error: 'Ticket category name is required' })
    .trim()
    .min(1, 'Ticket category name is required')
    .max(80, 'Ticket category name cannot exceed 80 characters'),
  description: z
    .string()
    .trim()
    .max(400, 'Description cannot exceed 400 characters')
    .optional()
    .default(''),
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .min(0, 'Quantity must be 0 or greater'),
  isActive: z.boolean().optional().default(true),
});

export const updateTicketsSchema = z
  .object({
    registrationStart: z.coerce.date({
      required_error: 'Registration start date is required',
      invalid_type_error: 'Invalid registration start date',
    }),
    registrationEnd: z.coerce.date({
      required_error: 'Registration end date is required',
      invalid_type_error: 'Invalid registration end date',
    }),
    maxRegistrations: z.coerce
      .number({ invalid_type_error: 'Max registrations must be a number' })
      .int('Max registrations must be a whole number')
      .min(0, 'Max registrations must be 0 or greater'),
    categories: z
      .array(ticketCategorySchema)
      .min(1, 'At least one ticket category is required')
      .max(20, 'At most 20 ticket categories are allowed'),
  })
  .superRefine((data, ctx) => {
    if (data.registrationEnd <= data.registrationStart) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['registrationEnd'],
        message: 'Registration end date must be after start date',
      });
    }

    const seenNames = new Set();
    data.categories.forEach((cat, idx) => {
      const normalized = cat.name.toLowerCase();
      if (seenNames.has(normalized)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['categories', idx, 'name'],
          message: `Duplicate ticket category name "${cat.name}"`,
        });
      }
      seenNames.add(normalized);
    });
  });

// ---------------------------------------------------------------------------
// 2. Dynamic Form Fields Builder Validation
// ---------------------------------------------------------------------------

const OPTIONS_REQUIRED_TYPES = new Set(['select', 'radio', 'checkbox']);

const formFieldSchema = z.object({
  key: z
    .string({ required_error: 'Field key is required' })
    .trim()
    .min(1, 'Field key is required')
    .max(50, 'Field key cannot exceed 50 characters')
    .regex(
      FIELD_KEY_REGEX,
      'Field key must use lowercase letters, numbers, and underscores only'
    ),
  label: z
    .string({ required_error: 'Field label is required' })
    .trim()
    .min(1, 'Field label is required')
    .max(100, 'Field label cannot exceed 100 characters'),
  type: z.enum(FORM_FIELD_TYPES, {
    errorMap: () => ({ message: 'Unsupported form field type' }),
  }),
  required: z.boolean().optional().default(false),
  placeholder: z
    .string()
    .trim()
    .max(160, 'Placeholder cannot exceed 160 characters')
    .optional()
    .default(''),
  options: z
    .array(
      z
        .string()
        .trim()
        .min(1, 'Option cannot be empty')
        .max(120, 'Option cannot exceed 120 characters')
    )
    .max(50, 'At most 50 options are allowed')
    .optional()
    .default([]),
  order: z.coerce.number().int().min(0).optional().default(0),
  locked: z.boolean().optional().default(false),
});

export const updateFormFieldsSchema = z
  .object({
    formFields: z
      .array(formFieldSchema)
      .min(2, 'Name and email fields are required')
      .max(25, 'At most 25 form fields are allowed'),
  })
  .superRefine((data, ctx) => {
    const seenKeys = new Set();
    let hasName = false;
    let hasEmail = false;

    data.formFields.forEach((field, idx) => {
      if (seenKeys.has(field.key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['formFields', idx, 'key'],
          message: `Duplicate field key "${field.key}"`,
        });
      }
      seenKeys.add(field.key);

      if (field.key === 'name') {
        hasName = true;
        if (field.type !== 'text' || !field.required) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['formFields', idx],
            message: 'The "name" field must remain a required text field',
          });
        }
      }

      if (field.key === 'email') {
        hasEmail = true;
        if (field.type !== 'email' || !field.required) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['formFields', idx],
            message: 'The "email" field must remain a required email field',
          });
        }
      }

      if (OPTIONS_REQUIRED_TYPES.has(field.type) && field.options.length < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['formFields', idx, 'options'],
          message: `At least 1 option is required for ${field.type} fields`,
        });
      }
    });

    if (!hasName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['formFields'],
        message: 'Locked "name" field cannot be removed',
      });
    }
    if (!hasEmail) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['formFields'],
        message: 'Locked "email" field cannot be removed',
      });
    }
  });

// ---------------------------------------------------------------------------
// 3. Landing Page Builder Validation (Per-Section-Type Zod Schemas)
// ---------------------------------------------------------------------------

const baseSectionProps = {
  title: z
    .string({ required_error: 'Section title is required' })
    .trim()
    .min(1, 'Section title is required')
    .max(100, 'Section title cannot exceed 100 characters'),
  enabled: z.boolean().optional().default(true),
  order: z.coerce.number().int().min(0).optional().default(0),
};

const aboutSectionSchema = z.object({
  type: z.literal('about'),
  ...baseSectionProps,
  content: z
    .object({
      html: z.string().max(15000, 'About content is too long').optional().default(''),
    })
    .optional()
    .default({ html: '' }),
});

const scheduleSectionSchema = z.object({
  type: z.literal('schedule'),
  ...baseSectionProps,
  content: z
    .object({
      items: z
        .array(
          z.object({
            time: z.string().trim().min(1, 'Time is required').max(60),
            title: z.string().trim().min(1, 'Session title is required').max(120),
            description: z.string().trim().max(500).optional().default(''),
          })
        )
        .max(50)
        .optional()
        .default([]),
    })
    .optional()
    .default({ items: [] }),
});

const speakersSectionSchema = z.object({
  type: z.literal('speakers'),
  ...baseSectionProps,
  content: z
    .object({
      items: z
        .array(
          z.object({
            name: z.string().trim().min(1, 'Speaker name is required').max(100),
            role: z.string().trim().max(120).optional().default(''),
            bio: z.string().trim().max(600).optional().default(''),
            photoUrl: optionalImageUrlSchema,
          })
        )
        .max(30)
        .optional()
        .default([]),
    })
    .optional()
    .default({ items: [] }),
});

const sponsorsSectionSchema = z.object({
  type: z.literal('sponsors'),
  ...baseSectionProps,
  content: z
    .object({
      items: z
        .array(
          z.object({
            name: z.string().trim().min(1, 'Sponsor name is required').max(100),
            logoUrl: optionalImageUrlSchema,
            link: optionalHttpUrlSchema,
          })
        )
        .max(40)
        .optional()
        .default([]),
    })
    .optional()
    .default({ items: [] }),
});

const faqsSectionSchema = z.object({
  type: z.literal('faqs'),
  ...baseSectionProps,
  content: z
    .object({
      items: z
        .array(
          z.object({
            question: z.string().trim().min(1, 'Question is required').max(240),
            answer: z.string().trim().min(1, 'Answer is required').max(1500),
          })
        )
        .max(40)
        .optional()
        .default([]),
    })
    .optional()
    .default({ items: [] }),
});

const venueSectionSchema = z.object({
  type: z.literal('venue'),
  ...baseSectionProps,
  content: z
    .object({
      venueName: z.string().trim().max(160).optional().default(''),
      address: z.string().trim().max(300).optional().default(''),
      mapLink: optionalHttpUrlSchema,
      note: z.string().trim().max(500).optional().default(''),
    })
    .optional()
    .default({}),
});

const contactSectionSchema = z.object({
  type: z.literal('contact'),
  ...baseSectionProps,
  content: z
    .object({
      email: optionalEmailSchema,
      phone: optionalPhoneSchema,
      note: z.string().trim().max(500).optional().default(''),
    })
    .optional()
    .default({}),
});

const landingSectionSchema = z.discriminatedUnion('type', [
  aboutSectionSchema,
  scheduleSectionSchema,
  speakersSectionSchema,
  sponsorsSectionSchema,
  faqsSectionSchema,
  venueSectionSchema,
  contactSectionSchema,
]);

export const updateLandingPageSchema = z
  .object({
    template: z.literal('classic').optional().default('classic'),
    theme: z.object({
      primaryColor: z
        .string()
        .trim()
        .regex(HEX_COLOR_REGEX, 'Primary color must be a #RRGGBB hex value'),
      backgroundColor: z
        .string()
        .trim()
        .regex(HEX_COLOR_REGEX, 'Background color must be a #RRGGBB hex value'),
      textColor: z
        .string()
        .trim()
        .regex(HEX_COLOR_REGEX, 'Text color must be a #RRGGBB hex value'),
      fontFamily: z.enum(FONT_ALLOWLIST, {
        errorMap: () => ({ message: 'Font family must be from the supported allow-list' }),
      }),
    }),
    hero: z.object({
      heading: z.string().trim().max(160).optional().default(''),
      subheading: z.string().trim().max(300).optional().default(''),
      highlights: z
        .array(z.string().trim().min(1, 'Highlight cannot be empty').max(80))
        .max(6, 'At most 6 highlights are allowed')
        .optional()
        .default([]),
    }),
    sections: z.array(landingSectionSchema).max(7),
  })
  .superRefine((data, ctx) => {
    const seenTypes = new Set();
    data.sections.forEach((section, idx) => {
      if (seenTypes.has(section.type)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['sections', idx, 'type'],
          message: `Duplicate section type "${section.type}"`,
        });
      }
      seenTypes.add(section.type);
    });
  });
