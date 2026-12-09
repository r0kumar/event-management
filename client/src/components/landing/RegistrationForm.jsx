import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, Ban, Clock, Ticket } from 'lucide-react';
import { submitPublicRegistration } from '../../api/publicApi.js';
import { formatEventDate } from '../../utils/formatDate.js';
import { Badge } from '../ui/Badge.jsx';
import { Checkbox } from '../ui/Checkbox.jsx';
import { Radio } from '../ui/Radio.jsx';
import { Spinner } from '../ui/Spinner.jsx';

const PHONE_REGEX = /^\+?[0-9]{7,15}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function buildInitialAnswers(formFields = []) {
  const answers = {};
  for (const field of formFields) {
    answers[field.key] = field.type === 'checkbox' ? [] : '';
  }
  return answers;
}

function validateClientSide(event, ticketCategoryId, answers) {
  const fieldErrors = {};

  if (!ticketCategoryId) {
    fieldErrors.ticketCategoryId = 'Please select a ticket category';
  } else {
    const cat = (event.ticketCategories || []).find(
      (c) => c._id === ticketCategoryId
    );
    if (!cat || (cat.remaining ?? 0) <= 0) {
      fieldErrors.ticketCategoryId = 'Selected ticket category is sold out';
    }
  }

  for (const field of event.formFields || []) {
    const val = answers[field.key];
    const label = field.label || field.key;

    if (field.type === 'checkbox') {
      const list = Array.isArray(val) ? val : [];
      if (field.required && list.length === 0) {
        fieldErrors[field.key] = `${label} is required`;
      } else if (!list.every((item) => (field.options || []).includes(item))) {
        fieldErrors[field.key] = `Invalid selection for ${label}`;
      }
      continue;
    }

    const strVal = String(val ?? '').trim();
    if (field.required && strVal === '') {
      fieldErrors[field.key] = `${label} is required`;
      continue;
    }

    if (strVal === '') continue;

    if (field.type === 'email' && !EMAIL_REGEX.test(strVal)) {
      fieldErrors[field.key] = `Enter a valid email address for ${label}`;
    } else if (field.type === 'phone' && !PHONE_REGEX.test(strVal)) {
      fieldErrors[field.key] = `${label} must be 7-15 digits with optional +`;
    } else if (field.type === 'number' && !Number.isFinite(Number(strVal))) {
      fieldErrors[field.key] = `${label} must be a valid number`;
    } else if (field.type === 'date' && Number.isNaN(Date.parse(strVal))) {
      fieldErrors[field.key] = `${label} must be a valid date`;
    } else if (
      (field.type === 'select' || field.type === 'radio') &&
      !(field.options || []).includes(strVal)
    ) {
      fieldErrors[field.key] = `Please choose a valid option for ${label}`;
    }
  }

  return fieldErrors;
}

function StateBanner({ event }) {
  const state = event.registrationState;

  if (state === 'cancelled') {
    return (
      <div
        role="alert"
        className="rounded-md border border-danger/30 bg-danger-soft p-4 text-body text-text"
      >
        <p className="flex items-center gap-1.5 font-semibold text-danger">
          <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Event Cancelled</span>
        </p>
        <p className="mt-1 text-caption text-text-muted">
          This event has been cancelled and is no longer accepting registrations.
        </p>
      </div>
    );
  }

  if (state === 'closed') {
    return (
      <div className="rounded-md border border-warning/35 bg-warning-soft p-4 text-body text-text">
        <p className="flex items-center gap-1.5 font-semibold text-warning">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Registrations Closed</span>
        </p>
        <p className="mt-1 text-caption text-text-muted">
          The organizer has temporarily closed registrations for this event.
        </p>
      </div>
    );
  }

  if (state === 'not_started') {
    return (
      <div className="rounded-md border border-warning/35 bg-warning-soft p-4 text-body text-text">
        <p className="flex items-center gap-1.5 font-semibold text-warning">
          <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Registrations Not Open Yet</span>
        </p>
        <p className="mt-1 text-caption text-text-muted">
          Registration opens on{' '}
          {formatEventDate(event.registrationStart, event.timezone)}.
        </p>
      </div>
    );
  }

  if (state === 'ended') {
    return (
      <div className="rounded-md border border-border bg-surface-hover p-4 text-body text-text">
        <p className="font-semibold">Registrations Ended</p>
        <p className="mt-1 text-caption text-text-muted">
          Registration closed on{' '}
          {formatEventDate(event.registrationEnd, event.timezone)}.
        </p>
      </div>
    );
  }

  if (state === 'sold_out') {
    return (
      <div className="rounded-md border border-danger/30 bg-danger-soft p-4 text-body text-text">
        <p className="font-semibold text-danger">Sold Out</p>
        <p className="mt-1 text-caption text-text-muted">
          All available seats for this event have been claimed.
        </p>
      </div>
    );
  }

  return null;
}

/**
 * Dynamic registration form rendering ticket category selector,
 * all 9 field types, honeypot field, client validation, and server error mapping.
 */
export function RegistrationForm({ event, onEventRefresh }) {
  const navigate = useNavigate();

  const firstAvailableTicket =
    (event.ticketCategories || []).find((c) => (c.remaining ?? 0) > 0)?._id ||
    event.ticketCategories?.[0]?._id ||
    '';

  const [ticketCategoryId, setTicketCategoryId] = useState(firstAvailableTicket);
  const [answers, setAnswers] = useState(() =>
    buildInitialAnswers(event.formFields)
  );
  const [website, setWebsite] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const available =
      (event.ticketCategories || []).find((c) => (c.remaining ?? 0) > 0)
        ?._id ||
      event.ticketCategories?.[0]?._id ||
      '';
    setTicketCategoryId((prev) =>
      (event.ticketCategories || []).some(
        (c) => c._id === prev && (c.remaining ?? 0) > 0
      )
        ? prev
        : available
    );
    setAnswers((prev) => {
      const next = buildInitialAnswers(event.formFields);
      for (const key of Object.keys(next)) {
        if (prev[key] !== undefined) {
          next[key] = prev[key];
        }
      }
      return next;
    });
  }, [event]);

  const isOpen = event.registrationState === 'open';
  const sortedFields = [...(event.formFields || [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0)
  );

  function setAnswer(key, value) {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    setServerError('');
  }

  function toggleCheckboxOption(key, option) {
    const current = Array.isArray(answers[key]) ? answers[key] : [];
    const next = current.includes(option)
      ? current.filter((item) => item !== option)
      : [...current, option];
    setAnswer(key, next);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!isOpen) return;

    const clientErrs = validateClientSide(event, ticketCategoryId, answers);
    if (Object.keys(clientErrs).length > 0) {
      setFieldErrors(clientErrs);
      setServerError('Please fix the highlighted fields before continuing.');
      return;
    }

    try {
      setSubmitting(true);
      setFieldErrors({});
      setServerError('');

      const registration = await submitPublicRegistration(event.slug, {
        ticketCategoryId,
        website,
        answers,
      });

      toast.success('Registration confirmed!');
      navigate(`/registrations/${registration.registrationId}`, {
        state: { registration },
      });
    } catch (err) {
      const status = err.response?.status;
      const data = err.response?.data;

      if (Array.isArray(data?.errors)) {
        const mapped = {};
        for (const item of data.errors) {
          if (!item?.field || !item?.message) continue;
          const cleanKey = item.field.startsWith('answers.')
            ? item.field.slice('answers.'.length)
            : item.field;
          mapped[cleanKey] = item.message;
        }
        setFieldErrors(mapped);
      }

      if (status === 429) {
        setServerError(
          'Too many registration attempts from this network. Please wait a few minutes and try again.'
        );
      } else {
        setServerError(
          data?.message || 'Could not complete registration. Please try again.'
        );
      }

      // Refresh live remaining counts if a concurrent visitor took the last seat
      if (status === 409) {
        onEventRefresh?.();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-lg border border-border bg-surface p-6 text-text shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-card-title text-text">
          <Ticket className="h-5 w-5 text-primary" aria-hidden="true" />
          <span>Register</span>
        </h2>
        {isOpen && (
          <Badge variant="success">
            {event.totalRemaining} seats left
          </Badge>
        )}
      </div>

      {!isOpen ? (
        <div className="mt-4 space-y-4">
          <StateBanner event={event} />
          {(event.ticketCategories || []).length > 0 && (
            <div className="space-y-2 opacity-80">
              <p className="text-caption font-semibold uppercase tracking-wider text-text-muted">
                Ticket Categories
              </p>
              {event.ticketCategories.map((cat) => (
                <div
                  key={cat._id}
                  className="flex items-center justify-between rounded-md border border-border bg-surface-hover px-3 py-2 text-caption"
                >
                  <span className="font-medium text-text">{cat.name}</span>
                  <span className="text-text-muted">
                    {cat.remaining} / {cat.quantity} remaining
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-5">
          {/* Honeypot field: hidden from humans; bots that autofill it are rejected */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden"
          >
            <label htmlFor="website-hp">Website</label>
            <input
              id="website-hp"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-body text-danger"
            >
              {serverError}
            </div>
          )}

          {/* Ticket Selector */}
          <div>
            <p className="mb-2 text-caption font-semibold uppercase tracking-wider text-text-muted">
              Select Ticket <span className="text-danger">*</span>
            </p>
            <div className="space-y-2">
              {(event.ticketCategories || []).map((cat) => {
                const soldOut = (cat.remaining ?? 0) <= 0;
                const selected = ticketCategoryId === cat._id;
                return (
                  <label
                    key={cat._id}
                    className={`flex cursor-pointer items-start justify-between gap-3 rounded-lg border p-3.5 text-body transition-all ${
                      soldOut
                        ? 'cursor-not-allowed border-border bg-surface-muted opacity-60'
                        : selected
                        ? 'border-primary bg-primary-soft/60'
                        : 'border-border-strong bg-surface hover:bg-surface-hover'
                    }`}
                    style={
                      selected && !soldOut
                        ? {
                            borderColor: 'var(--ev-primary)',
                            backgroundColor:
                              'color-mix(in srgb, var(--ev-primary) 10%, transparent)',
                          }
                        : undefined
                    }
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="ticketCategoryId"
                        value={cat._id}
                        disabled={soldOut}
                        checked={selected}
                        onChange={() => {
                          setTicketCategoryId(cat._id);
                          setFieldErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.ticketCategoryId;
                            return copy;
                          });
                        }}
                        className="mt-1 h-4 w-4 accent-primary"
                        style={{ accentColor: 'var(--ev-primary)' }}
                      />
                      <div>
                        <p className="font-semibold text-text">{cat.name}</p>
                        {cat.description && (
                          <p className="text-caption text-text-muted">
                            {cat.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <Badge variant={soldOut ? 'danger' : 'neutral'}>
                      {soldOut ? 'Sold out' : `${cat.remaining} left`}
                    </Badge>
                  </label>
                );
              })}
            </div>
            {fieldErrors.ticketCategoryId && (
              <p className="mt-1 text-caption text-danger">
                {fieldErrors.ticketCategoryId}
              </p>
            )}
          </div>

          {/* Dynamic 9-Type Form Fields */}
          <div className="space-y-4">
            {sortedFields.map((field) => {
              const errMsg = fieldErrors[field.key];
              const fieldId = `reg-field-${field.key}`;
              const inputCls = `block w-full rounded-md border bg-surface px-3 py-2 text-body text-text placeholder:text-text-muted/70 focus:outline-none focus:ring-2 ${
                errMsg
                  ? 'border-danger focus:border-danger focus:ring-danger-soft'
                  : 'border-border-strong focus:border-primary focus:ring-primary-soft'
              }`;

              return (
                <div key={field.key}>
                  <label
                    htmlFor={fieldId}
                    className="mb-1.5 block text-body font-medium text-text"
                  >
                    {field.label}
                    {field.required && (
                      <span className="ml-0.5 text-danger">*</span>
                    )}
                  </label>

                  {field.type === 'textarea' && (
                    <textarea
                      id={fieldId}
                      rows={3}
                      placeholder={field.placeholder}
                      value={answers[field.key] ?? ''}
                      onChange={(e) => setAnswer(field.key, e.target.value)}
                      className={inputCls}
                    />
                  )}

                  {field.type === 'select' && (
                    <select
                      id={fieldId}
                      value={answers[field.key] ?? ''}
                      onChange={(e) => setAnswer(field.key, e.target.value)}
                      className={inputCls}
                    >
                      <option value="">Select an option...</option>
                      {(field.options || []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}

                  {field.type === 'radio' && (
                    <div className="space-y-2 rounded-md border border-border bg-surface-hover/50 p-3">
                      {(field.options || []).map((opt) => (
                        <Radio
                          key={opt}
                          name={fieldId}
                          value={opt}
                          checked={answers[field.key] === opt}
                          onChange={() => setAnswer(field.key, opt)}
                          label={opt}
                        />
                      ))}
                    </div>
                  )}

                  {field.type === 'checkbox' && (
                    <div className="space-y-2 rounded-md border border-border bg-surface-hover/50 p-3">
                      {(field.options || []).map((opt) => {
                        const selectedList = Array.isArray(answers[field.key])
                          ? answers[field.key]
                          : [];
                        return (
                          <Checkbox
                            key={opt}
                            checked={selectedList.includes(opt)}
                            onChange={() =>
                              toggleCheckboxOption(field.key, opt)
                            }
                            label={opt}
                          />
                        );
                      })}
                    </div>
                  )}

                  {!['textarea', 'select', 'radio', 'checkbox'].includes(
                    field.type
                  ) && (
                    <input
                      id={fieldId}
                      type={
                        field.type === 'phone'
                          ? 'tel'
                          : field.type === 'number'
                          ? 'number'
                          : field.type === 'date'
                          ? 'date'
                          : field.type === 'email'
                          ? 'email'
                          : 'text'
                      }
                      placeholder={field.placeholder}
                      value={answers[field.key] ?? ''}
                      onChange={(e) => setAnswer(field.key, e.target.value)}
                      className={inputCls}
                    />
                  )}

                  {errMsg && (
                    <p role="alert" className="mt-1 text-caption text-danger">
                      {errMsg}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-body font-medium text-white shadow-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            style={{ backgroundColor: 'var(--ev-primary)' }}
          >
            {submitting && <Spinner size="sm" label="Submitting..." />}
            <span>
              {submitting
                ? 'Submitting Registration...'
                : 'Complete Free Registration'}
            </span>
          </button>
        </form>
      )}
    </div>
  );
}
