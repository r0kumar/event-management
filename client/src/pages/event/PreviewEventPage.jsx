import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { fetchEventPreview, publishEvent } from '../../api/eventApi.js';
import { ClassicTemplate } from '../../components/landing/ClassicTemplate.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

const STATE_LABELS = {
  open: { label: 'Registrations Open', variant: 'success' },
  not_started: { label: 'Not Started Yet', variant: 'warning' },
  ended: { label: 'Registrations Ended', variant: 'neutral' },
  sold_out: { label: 'Sold Out', variant: 'danger' },
  closed: { label: 'Registrations Closed', variant: 'warning' },
  cancelled: { label: 'Event Cancelled', variant: 'danger' },
};

function PreviewRegistrationCard({ event }) {
  const stateInfo = STATE_LABELS[event.registrationState] || STATE_LABELS.open;
  const tickets = event.ticketCategories || [];
  const fields = event.formFields || [];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Registration</h2>
        <Badge variant={stateInfo.variant}>{stateInfo.label}</Badge>
      </div>

      <p className="mt-1 text-xs text-slate-500">
        Preview mode — form inputs are disabled until opened on the public
        page.
      </p>

      {/* Ticket Selector Preview */}
      <div className="mt-4 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Tickets
        </p>
        {tickets.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">
            No active ticket categories configured yet.
          </p>
        ) : (
          tickets.map((cat) => (
            <div
              key={cat._id}
              className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <div>
                <p className="font-medium text-slate-900">{cat.name}</p>
                {cat.description && (
                  <p className="text-xs text-slate-500">{cat.description}</p>
                )}
              </div>
              <span className="text-xs font-medium text-slate-600">
                {cat.remaining} / {cat.quantity} left
              </span>
            </div>
          ))
        )}
      </div>

      {/* Form Fields Preview */}
      <div className="mt-5 space-y-3">
        {fields.map((field) => (
          <div key={field.key}>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {field.label}
              {field.required && <span className="ml-0.5 text-rose-600">*</span>}
            </label>
            {field.type === 'textarea' ? (
              <textarea
                disabled
                rows={2}
                placeholder={field.placeholder}
                className="block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm"
              />
            ) : field.type === 'select' ? (
              <select
                disabled
                className="block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm"
              >
                <option>Select...</option>
                {field.options?.map((opt) => (
                  <option key={opt}>{opt}</option>
                ))}
              </select>
            ) : (
              <input
                disabled
                type="text"
                placeholder={field.placeholder || field.type}
                className="block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm"
              />
            )}
          </div>
        ))}
      </div>

      <button
        type="button"
        disabled
        className="mt-5 w-full cursor-not-allowed rounded-xl px-4 py-2.5 text-sm font-semibold text-white opacity-70"
        style={{ backgroundColor: 'var(--ev-primary)' }}
      >
        Complete Registration (Preview)
      </button>
    </div>
  );
}

/**
 * Owner-only full-page preview of draft, published, or cancelled events
 * using the shared ClassicTemplate renderer.
 */
export function PreviewEventPage() {
  const { eventId } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [publishing, setPublishing] = useState(false);

  const loadPreview = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const evt = await fetchEventPreview(eventId);
      setEvent(evt);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load preview.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  async function handlePublishFromPreview() {
    try {
      setPublishing(true);
      await publishEvent(eventId);
      toast.success('Event published!');
      await loadPreview();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot publish yet');
    } finally {
      setPublishing(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner size="lg" label="Loading event preview..." />
      </div>
    );
  }

  if (error || !event) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <EmptyState
          title="Preview unavailable"
          description={error || 'Event not found.'}
          action={
            <Link to={`/events/${eventId}/manage`}>
              <Button size="sm">Back to Manage</Button>
            </Link>
          }
        />
      </main>
    );
  }

  return (
    <div>
      {/* Slim Owner Preview Top Bar */}
      <div className="sticky top-0 z-50 border-b border-slate-800 bg-slate-900 px-4 py-2.5 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm">
            <Badge variant="warning">Owner Preview</Badge>
            <span className="text-slate-300">
              Status: <strong className="text-white">{event.status}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            {event.status === 'draft' && (
              <Button
                size="sm"
                loading={publishing}
                onClick={handlePublishFromPreview}
              >
                Publish Event
              </Button>
            )}
            <Link to={`/events/${eventId}/manage`}>
              <Button variant="secondary" size="sm">
                Back to Manage
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <ClassicTemplate
        event={event}
        bannerNotice={
          event.status === 'cancelled'
            ? 'This event has been cancelled.'
            : event.status === 'draft'
            ? 'Draft Preview — This event is not publicly accessible yet.'
            : null
        }
        registrationSlot={<PreviewRegistrationCard event={event} />}
      />
    </div>
  );
}
