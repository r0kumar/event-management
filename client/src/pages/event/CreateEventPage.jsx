import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { createEvent } from '../../api/eventApi.js';
import { useAuth } from '../../hooks/useAuth.js';
import { validateImageFile } from '../../utils/fileValidation.js';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';

const PHONE_REGEX = /^\+?[0-9]{7,15}$/;

const CATEGORIES = [
  'Conference',
  'Workshop',
  'Meetup',
  'Hackathon',
  'Webinar',
  'Cultural',
  'Sports',
  'General',
];

const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'Europe/London',
  'Asia/Singapore',
];

function isValidOptionalHttpUrl(val) {
  if (!val || val.trim() === '') return true;
  try {
    const parsed = new URL(val.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const wizardSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Event name must be at least 2 characters')
      .max(150, 'Event name cannot exceed 150 characters'),
    category: z.string().trim().min(1, 'Category is required').max(60),
    description: z.string().trim().max(5000, 'Description is too long'),
    timezone: z.string().trim().min(1, 'Timezone is required'),
    startAt: z.string().min(1, 'Start date and time are required'),
    endAt: z.string().min(1, 'End date and time are required'),
    mode: z.enum(['offline', 'online']),
    venueName: z.string().trim().max(160),
    venueAddress: z.string().trim().max(300),
    venueMapLink: z
      .string()
      .trim()
      .refine(
        isValidOptionalHttpUrl,
        'Map link must start with http:// or https://'
      ),
    onlineLink: z
      .string()
      .trim()
      .refine(
        isValidOptionalHttpUrl,
        'Meeting URL must start with http:// or https://'
      ),
    organizerName: z.string().trim().max(120),
    organizerEmail: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || z.string().email().safeParse(val).success,
        'Enter a valid email address'
      ),
    organizerPhone: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || PHONE_REGEX.test(val),
        'Phone must be 7-15 digits with optional +'
      ),
    contactEmail: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || z.string().email().safeParse(val).success,
        'Enter a valid email address'
      ),
    contactPhone: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || PHONE_REGEX.test(val),
        'Phone must be 7-15 digits with optional +'
      ),
  })
  .refine(
    (data) => {
      if (!data.startAt || !data.endAt) return true;
      return new Date(data.endAt) > new Date(data.startAt);
    },
    {
      path: ['endAt'],
      message: 'End date and time must be after start date and time',
    }
  )
  .refine(
    (data) => {
      if (data.mode !== 'offline') return true;
      return data.venueName.trim().length > 0;
    },
    {
      path: ['venueName'],
      message: 'Venue name is required for offline events',
    }
  )
  .refine(
    (data) => {
      if (data.mode !== 'online') return true;
      return data.onlineLink.trim().length > 0;
    },
    {
      path: ['onlineLink'],
      message: 'Online meeting link is required for online events',
    }
  );

const STEPS = [
  { id: 1, title: 'Basics' },
  { id: 2, title: 'Date & Venue' },
  { id: 3, title: 'Organizer & Media' },
];

export function CreateEventPage() {
  const { organization } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [serverError, setServerError] = useState('');

  const [bannerFile, setBannerFile] = useState(null);
  const [bannerPreview, setBannerPreview] = useState('');
  const [bannerError, setBannerError] = useState('');

  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [logoError, setLogoError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    trigger,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(wizardSchema),
    mode: 'onTouched',
    defaultValues: {
      name: '',
      category: 'Conference',
      description: '',
      timezone: 'Asia/Kolkata',
      startAt: '',
      endAt: '',
      mode: 'offline',
      venueName: '',
      venueAddress: '',
      venueMapLink: '',
      onlineLink: '',
      organizerName: organization?.name || '',
      organizerEmail: organization?.email || '',
      organizerPhone: organization?.phone || '',
      contactEmail: organization?.email || '',
      contactPhone: organization?.phone || '',
    },
  });

  const mode = watch('mode');

  useEffect(() => {
    return () => {
      if (bannerPreview) URL.revokeObjectURL(bannerPreview);
    };
  }, [bannerPreview]);

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  function handleImageSelect(event, type) {
    const file = event.target.files?.[0];
    const setFile = type === 'banner' ? setBannerFile : setLogoFile;
    const setPreview = type === 'banner' ? setBannerPreview : setLogoPreview;
    const setImgError = type === 'banner' ? setBannerError : setLogoError;

    setImgError('');
    if (!file) {
      setFile(null);
      setPreview('');
      return;
    }

    const validationError = validateImageFile(file);
    if (validationError) {
      setImgError(validationError);
      event.target.value = '';
      return;
    }

    setFile(file);
    setPreview(URL.createObjectURL(file));
  }

  async function goNext() {
    if (step === 1) {
      const ok = await trigger(['name', 'category', 'description', 'timezone']);
      if (ok) setStep(2);
    } else if (step === 2) {
      const fields =
        mode === 'offline'
          ? ['startAt', 'endAt', 'mode', 'venueName', 'venueAddress', 'venueMapLink']
          : ['startAt', 'endAt', 'mode', 'onlineLink'];
      const ok = await trigger(fields);
      if (ok) setStep(3);
    }
  }

  async function onSubmit(values) {
    if (bannerError || logoError) return;

    try {
      setServerError('');
      const formData = new FormData();
      formData.append('name', values.name);
      formData.append('category', values.category);
      formData.append('description', values.description);
      formData.append('timezone', values.timezone);
      formData.append('startAt', new Date(values.startAt).toISOString());
      formData.append('endAt', new Date(values.endAt).toISOString());
      formData.append('mode', values.mode);

      formData.append(
        'venue',
        JSON.stringify({
          name: values.venueName,
          address: values.venueAddress,
          mapLink: values.venueMapLink,
        })
      );
      formData.append('onlineLink', values.onlineLink);
      formData.append(
        'organizer',
        JSON.stringify({
          name: values.organizerName,
          email: values.organizerEmail,
          phone: values.organizerPhone,
        })
      );
      formData.append(
        'contact',
        JSON.stringify({
          email: values.contactEmail,
          phone: values.contactPhone,
        })
      );

      if (bannerFile) formData.append('banner', bannerFile);
      if (logoFile) formData.append('logo', logoFile);

      const created = await createEvent(formData);
      toast.success('Draft event created!');
      navigate(`/events/${created._id}/manage`, { replace: true });
    } catch (err) {
      const data = err.response?.data;
      if (Array.isArray(data?.errors)) {
        data.errors.forEach(({ field, message }) => {
          if (field === 'endAt') {
            setError('endAt', { type: 'server', message });
            setStep(2);
          }
        });
      }
      setServerError(data?.message || 'Failed to create event draft.');
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Create New Event
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create a draft in 3 steps, then customize tickets, form fields, and
            landing page.
          </p>
        </div>
        <Link to="/events">
          <Button variant="ghost" size="sm">
            Cancel
          </Button>
        </Link>
      </div>

      {/* Stepper */}
      <ol className="mb-6 grid grid-cols-3 gap-2">
        {STEPS.map((item) => {
          const active = step === item.id;
          const completed = step > item.id;
          return (
            <li
              key={item.id}
              className={`rounded-lg border px-3 py-2.5 text-center text-xs font-medium sm:text-sm ${
                active
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : completed
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-500'
              }`}
            >
              <span className="mr-1 font-bold">{item.id}.</span>
              {item.title}
            </li>
          );
        })}
      </ol>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {serverError && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <Input
                label="Event Name"
                placeholder="React India Summit 2026"
                required
                error={errors.name?.message}
                {...register('name')}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="category"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Category <span className="text-rose-600">*</span>
                  </label>
                  <select
                    id="category"
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                    {...register('category')}
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  {errors.category?.message && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.category.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="timezone"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Timezone
                  </label>
                  <select
                    id="timezone"
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                    {...register('timezone')}
                  >
                    {TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <Input
                label="Short Description"
                as="textarea"
                rows={4}
                placeholder="Describe what attendees can expect from this event..."
                error={errors.description?.message}
                {...register('description')}
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Start Date & Time"
                  type="datetime-local"
                  required
                  error={errors.startAt?.message}
                  {...register('startAt')}
                />
                <Input
                  label="End Date & Time"
                  type="datetime-local"
                  required
                  error={errors.endAt?.message}
                  {...register('endAt')}
                />
              </div>

              <div>
                <p className="mb-1.5 text-sm font-medium text-slate-700">
                  Event Mode <span className="text-rose-600">*</span>
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    className={`flex cursor-pointer items-center justify-center rounded-lg border px-4 py-2.5 text-sm font-medium ${
                      mode === 'offline'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-300 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      value="offline"
                      className="sr-only"
                      {...register('mode')}
                    />
                    In-Person (Offline)
                  </label>
                  <label
                    className={`flex cursor-pointer items-center justify-center rounded-lg border px-4 py-2.5 text-sm font-medium ${
                      mode === 'online'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-300 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      value="online"
                      className="sr-only"
                      {...register('mode')}
                    />
                    Virtual (Online)
                  </label>
                </div>
              </div>

              {mode === 'offline' ? (
                <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <Input
                    label="Venue Name"
                    placeholder="Bengaluru Convention Center"
                    required
                    error={errors.venueName?.message}
                    {...register('venueName')}
                  />
                  <Input
                    label="Venue Address"
                    placeholder="MG Road, Bengaluru, Karnataka"
                    error={errors.venueAddress?.message}
                    {...register('venueAddress')}
                  />
                  <Input
                    label="Google Maps Link"
                    type="url"
                    placeholder="https://maps.google.com/?q=..."
                    error={errors.venueMapLink?.message}
                    {...register('venueMapLink')}
                  />
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <Input
                    label="Online Meeting / Stream URL"
                    type="url"
                    placeholder="https://meet.google.com/abc-defg-hij"
                    required
                    error={errors.onlineLink?.message}
                    {...register('onlineLink')}
                  />
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Organizer Details
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Input
                    label="Organizer Name"
                    error={errors.organizerName?.message}
                    {...register('organizerName')}
                  />
                  <Input
                    label="Organizer Email"
                    type="email"
                    error={errors.organizerEmail?.message}
                    {...register('organizerEmail')}
                  />
                  <Input
                    label="Organizer Phone"
                    type="tel"
                    placeholder="+919876543210"
                    error={errors.organizerPhone?.message}
                    {...register('organizerPhone')}
                  />
                </div>
              </div>

              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Attendee Support Contact
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Contact Email"
                    type="email"
                    error={errors.contactEmail?.message}
                    {...register('contactEmail')}
                  />
                  <Input
                    label="Contact Phone"
                    type="tel"
                    placeholder="+919876543210"
                    error={errors.contactPhone?.message}
                    {...register('contactPhone')}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="banner-upload"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Event Banner (optional)
                  </label>
                  {bannerPreview && (
                    <img
                      src={bannerPreview}
                      alt="Banner preview"
                      className="mb-2 h-28 w-full rounded-lg border border-slate-200 object-cover"
                    />
                  )}
                  <input
                    id="banner-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleImageSelect(e, 'banner')}
                    className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    JPEG, PNG, WebP up to 2MB.
                  </p>
                  {bannerError && (
                    <p className="mt-1 text-xs text-rose-600">{bannerError}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="logo-upload"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Event Logo (optional)
                  </label>
                  {logoPreview && (
                    <img
                      src={logoPreview}
                      alt="Logo preview"
                      className="mb-2 h-20 w-20 rounded-lg border border-slate-200 object-cover"
                    />
                  )}
                  <input
                    id="logo-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleImageSelect(e, 'logo')}
                    className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    JPEG, PNG, WebP up to 2MB.
                  </p>
                  {logoError && (
                    <p className="mt-1 text-xs text-rose-600">{logoError}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Wizard Navigation */}
          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            {step > 1 ? (
              <Button
                variant="secondary"
                onClick={() => setStep((s) => s - 1)}
                disabled={isSubmitting}
              >
                Back
              </Button>
            ) : (
              <span />
            )}

            {step < 3 ? (
              <Button onClick={goNext}>Next Step</Button>
            ) : (
              <Button type="submit" loading={isSubmitting}>
                Create Draft Event
              </Button>
            )}
          </div>
        </form>
      </div>
    </main>
  );
}
