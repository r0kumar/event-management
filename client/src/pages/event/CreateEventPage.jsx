import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Check, MapPin, Video } from 'lucide-react';
import { createEvent } from '../../api/eventApi.js';
import { useAuth } from '../../hooks/useAuth.js';
import { validateImageFile } from '../../utils/fileValidation.js';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { Select } from '../../components/ui/Select.jsx';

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

  async function goToStep(targetStep) {
    if (targetStep < step) {
      setStep(targetStep);
      return;
    }
    if (targetStep === step) return;
    if (step === 1) {
      const ok = await trigger(['name', 'category', 'description', 'timezone']);
      if (!ok) return;
      if (targetStep === 2) {
        setStep(2);
        return;
      }
      const fields =
        mode === 'offline'
          ? ['startAt', 'endAt', 'mode', 'venueName', 'venueAddress', 'venueMapLink']
          : ['startAt', 'endAt', 'mode', 'onlineLink'];
      const ok2 = await trigger(fields);
      if (ok2) setStep(3);
    } else if (step === 2 && targetStep === 3) {
      await goNext();
    }
  }

  function handleFormSubmit(e) {
    if (step < 3) {
      e.preventDefault();
      goNext();
      return;
    }
    handleSubmit(onSubmit)(e);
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
        const fieldMap = {
          name: { name: 'name', step: 1 },
          category: { name: 'category', step: 1 },
          description: { name: 'description', step: 1 },
          timezone: { name: 'timezone', step: 1 },
          startAt: { name: 'startAt', step: 2 },
          endAt: { name: 'endAt', step: 2 },
          'venue.name': { name: 'venueName', step: 2 },
          'venue.address': { name: 'venueAddress', step: 2 },
          'venue.mapLink': { name: 'venueMapLink', step: 2 },
          onlineLink: { name: 'onlineLink', step: 2 },
          'organizer.email': { name: 'organizerEmail', step: 3 },
          'organizer.phone': { name: 'organizerPhone', step: 3 },
          'contact.email': { name: 'contactEmail', step: 3 },
          'contact.phone': { name: 'contactPhone', step: 3 },
        };
        let earliestStep = 3;
        data.errors.forEach(({ field, message }) => {
          const target = fieldMap[field];
          if (target) {
            setError(target.name, { type: 'server', message });
            earliestStep = Math.min(earliestStep, target.step);
          }
        });
        setStep(earliestStep);
      }
      setServerError(data?.message || 'Failed to create event draft.');
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        className="mb-6"
        title="Create New Event"
        subtitle="Create a draft in 3 steps, then customize tickets, form fields, and landing page."
        actions={
          <Link to="/events">
            <Button variant="ghost" size="sm">
              Cancel
            </Button>
          </Link>
        }
      />

      {/* Materio Interactive Horizontal Stepper */}
      <ol className="mb-6 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {STEPS.map((item) => {
          const active = step === item.id;
          const completed = step > item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => goToStep(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-body font-medium transition-all ${
                  active
                    ? 'border-primary bg-primary-soft text-primary shadow-card'
                    : completed
                    ? 'border-success/30 bg-success-soft text-success hover:border-success/60'
                    : 'border-border bg-surface text-text-muted hover:bg-surface-hover hover:text-text'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-caption font-bold ${
                    active
                      ? 'bg-primary text-white shadow-primary'
                      : completed
                      ? 'bg-success text-white'
                      : 'bg-surface-muted text-text-muted'
                  }`}
                >
                  {completed ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    item.id
                  )}
                </span>
                <span className="truncate">{item.title}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="rounded-lg border border-border bg-surface p-6 shadow-card sm:p-8">
        {serverError && (
          <div
            role="alert"
            className="mb-5 rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-body text-danger"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="space-y-5">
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
                <Select
                  id="category"
                  label="Category"
                  required
                  error={errors.category?.message}
                  {...register('category')}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </Select>

                <Select
                  id="timezone"
                  label="Timezone"
                  error={errors.timezone?.message}
                  {...register('timezone')}
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </Select>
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
                <p className="mb-1.5 text-body font-medium text-text">
                  Event Mode <span className="text-danger">*</span>
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label
                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-body font-medium transition-all ${
                      mode === 'offline'
                        ? 'border-primary bg-primary-soft text-primary'
                        : 'border-border-strong bg-surface text-text-muted hover:bg-surface-hover hover:text-text'
                    }`}
                  >
                    <input
                      type="radio"
                      value="offline"
                      className="sr-only"
                      {...register('mode')}
                    />
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    <span>In-Person (Offline)</span>
                  </label>
                  <label
                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-body font-medium transition-all ${
                      mode === 'online'
                        ? 'border-primary bg-primary-soft text-primary'
                        : 'border-border-strong bg-surface text-text-muted hover:bg-surface-hover hover:text-text'
                    }`}
                  >
                    <input
                      type="radio"
                      value="online"
                      className="sr-only"
                      {...register('mode')}
                    />
                    <Video className="h-4 w-4" aria-hidden="true" />
                    <span>Virtual (Online)</span>
                  </label>
                </div>
              </div>

              {mode === 'offline' ? (
                <div className="space-y-4 rounded-lg border border-border bg-surface-hover/50 p-4">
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
                <div className="rounded-lg border border-border bg-surface-hover/50 p-4">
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
                <h2 className="text-subhead font-semibold text-text">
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
                <h2 className="text-subhead font-semibold text-text">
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
                <div className="rounded-lg border border-border bg-surface-hover/40 p-4">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="banner-upload"
                      className="block text-body font-medium text-text"
                    >
                      Event Banner (optional)
                    </label>
                    {bannerFile && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setBannerFile(null);
                          setBannerPreview('');
                          setBannerError('');
                        }}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  {bannerPreview && (
                    <img
                      src={bannerPreview}
                      alt="Banner preview"
                      className="mb-2 h-28 w-full rounded-md border border-border object-cover"
                    />
                  )}
                  <input
                    id="banner-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleImageSelect(e, 'banner')}
                    className="block w-full text-body text-text-muted file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-caption file:font-semibold file:text-primary hover:file:bg-primary/20"
                  />
                  <p className="mt-1 text-caption text-text-muted">
                    JPEG, PNG, WebP up to 2MB.
                  </p>
                  {bannerError && (
                    <p className="mt-1 text-caption text-danger">{bannerError}</p>
                  )}
                </div>

                <div className="rounded-lg border border-border bg-surface-hover/40 p-4">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="logo-upload"
                      className="block text-body font-medium text-text"
                    >
                      Event Logo (optional)
                    </label>
                    {logoFile && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setLogoFile(null);
                          setLogoPreview('');
                          setLogoError('');
                        }}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  {logoPreview && (
                    <img
                      src={logoPreview}
                      alt="Logo preview"
                      className="mb-2 h-20 w-20 rounded-md border border-border object-cover"
                    />
                  )}
                  <input
                    id="logo-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleImageSelect(e, 'logo')}
                    className="block w-full text-body text-text-muted file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-caption file:font-semibold file:text-primary hover:file:bg-primary/20"
                  />
                  <p className="mt-1 text-caption text-text-muted">
                    JPEG, PNG, WebP up to 2MB.
                  </p>
                  {logoError && (
                    <p className="mt-1 text-caption text-danger">{logoError}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Wizard Navigation */}
          <div className="flex items-center justify-between border-t border-border pt-4">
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
