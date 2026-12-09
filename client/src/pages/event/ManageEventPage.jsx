import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  cancelEvent,
  deleteEvent,
  fetchEvent,
  patchEvent,
} from '../../api/eventApi.js';
import {
  formatEventDate,
  getEventStatusVariant,
  toDatetimeLocalValue,
} from '../../utils/formatDate.js';
import { validateImageFile } from '../../utils/fileValidation.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

/**
 * Phase 2 Manage Event shell allowing event metadata/media inspection and editing,
 * cancel, and soft-delete. Full builder tabs (Page, Form, Tickets, Participants)
 * will be layered onto this route in Phases 3-6.
 */
export function ManageEventPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [saving, setSaving] = useState(false);
  const [formState, setFormState] = useState({
    name: '',
    category: '',
    description: '',
    startAt: '',
    endAt: '',
    mode: 'offline',
    venueName: '',
    venueAddress: '',
    venueMapLink: '',
    onlineLink: '',
  });
  const [bannerFile, setBannerFile] = useState(null);
  const [logoFile, setLogoFile] = useState(null);

  const [confirmModal, setConfirmModal] = useState(null);
  const [acting, setActing] = useState(false);

  const syncForm = useCallback((evt) => {
    setFormState({
      name: evt.name || '',
      category: evt.category || 'General',
      description: evt.description || '',
      startAt: toDatetimeLocalValue(evt.startAt),
      endAt: toDatetimeLocalValue(evt.endAt),
      mode: evt.mode || 'offline',
      venueName: evt.venue?.name || '',
      venueAddress: evt.venue?.address || '',
      venueMapLink: evt.venue?.mapLink || '',
      onlineLink: evt.onlineLink || '',
    });
  }, []);

  const loadEvent = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const evt = await fetchEvent(eventId);
      setEvent(evt);
      syncForm(evt);
    } catch (err) {
      setError(err.response?.data?.message || 'Event not found.');
    } finally {
      setLoading(false);
    }
  }, [eventId, syncForm]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  async function handleSaveDetails(e) {
    e.preventDefault();
    if (!formState.name.trim()) {
      toast.error('Event name is required');
      return;
    }
    if (new Date(formState.endAt) <= new Date(formState.startAt)) {
      toast.error('End date/time must be after start date/time');
      return;
    }

    try {
      setSaving(true);
      const fd = new FormData();
      fd.append('name', formState.name.trim());
      fd.append('category', formState.category.trim());
      fd.append('description', formState.description.trim());
      fd.append('startAt', new Date(formState.startAt).toISOString());
      fd.append('endAt', new Date(formState.endAt).toISOString());
      fd.append('mode', formState.mode);
      fd.append(
        'venue',
        JSON.stringify({
          name: formState.venueName.trim(),
          address: formState.venueAddress.trim(),
          mapLink: formState.venueMapLink.trim(),
        })
      );
      fd.append('onlineLink', formState.onlineLink.trim());
      if (bannerFile) fd.append('banner', bannerFile);
      if (logoFile) fd.append('logo', logoFile);

      const updated = await patchEvent(eventId, fd);
      setEvent(updated);
      syncForm(updated);
      setBannerFile(null);
      setLogoFile(null);
      toast.success('Event details updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update event');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmAction() {
    try {
      setActing(true);
      if (confirmModal === 'cancel') {
        const updated = await cancelEvent(eventId);
        setEvent(updated);
        toast.success('Event cancelled');
      } else if (confirmModal === 'delete') {
        await deleteEvent(eventId);
        toast.success('Event deleted');
        navigate('/events', { replace: true });
      }
      setConfirmModal(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setActing(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" label="Loading event..." />
      </div>
    );
  }

  if (error || !event) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12">
        <EmptyState
          title="Event unavailable"
          description={error || 'This event could not be found.'}
          action={
            <Link to="/events">
              <Button size="sm">Back to My Events</Button>
            </Link>
          }
        />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-4">
        <Link
          to="/events"
          className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          &larr; Back to My Events
        </Link>
      </div>

      {/* Event Header */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {event.bannerUrl && (
          <img
            src={event.bannerUrl}
            alt={event.name}
            className="h-48 w-full object-cover"
          />
        )}
        <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {event.logoUrl && (
              <img
                src={event.logoUrl}
                alt={`${event.name} logo`}
                className="h-14 w-14 rounded-xl border border-slate-200 object-cover"
              />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                  {event.name}
                </h1>
                <Badge variant={getEventStatusVariant(event.status)}>
                  {event.status}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {formatEventDate(event.startAt, event.timezone)} &ndash;{' '}
                {formatEventDate(event.endAt, event.timezone)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {event.status !== 'cancelled' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setConfirmModal('cancel')}
              >
                Cancel Event
              </Button>
            )}
            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirmModal('delete')}
            >
              Delete Event
            </Button>
          </div>
        </div>
      </section>

      {/* Edit Metadata Form */}
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Event Details & Media
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Update basic information or replace banner/logo images. Ticket,
          form, and landing page builders will appear as tabs here in Phase 3.
        </p>

        <form onSubmit={handleSaveDetails} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Event Name"
              required
              disabled={event.status === 'cancelled'}
              value={formState.name}
              onChange={(e) =>
                setFormState((s) => ({ ...s, name: e.target.value }))
              }
            />
            <Input
              label="Category"
              required
              disabled={event.status === 'cancelled'}
              value={formState.category}
              onChange={(e) =>
                setFormState((s) => ({ ...s, category: e.target.value }))
              }
            />
          </div>

          <Input
            label="Description"
            as="textarea"
            rows={3}
            disabled={event.status === 'cancelled'}
            value={formState.description}
            onChange={(e) =>
              setFormState((s) => ({ ...s, description: e.target.value }))
            }
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Start Date & Time"
              type="datetime-local"
              required
              disabled={event.status === 'cancelled'}
              value={formState.startAt}
              onChange={(e) =>
                setFormState((s) => ({ ...s, startAt: e.target.value }))
              }
            />
            <Input
              label="End Date & Time"
              type="datetime-local"
              required
              disabled={event.status === 'cancelled'}
              value={formState.endAt}
              onChange={(e) =>
                setFormState((s) => ({ ...s, endAt: e.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Mode
              </label>
              <select
                disabled={event.status === 'cancelled'}
                value={formState.mode}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, mode: e.target.value }))
                }
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="offline">Offline</option>
                <option value="online">Online</option>
              </select>
            </div>

            {formState.mode === 'online' ? (
              <Input
                label="Online Link"
                type="url"
                disabled={event.status === 'cancelled'}
                value={formState.onlineLink}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, onlineLink: e.target.value }))
                }
              />
            ) : (
              <Input
                label="Venue Name"
                disabled={event.status === 'cancelled'}
                value={formState.venueName}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, venueName: e.target.value }))
                }
              />
            )}
          </div>

          {formState.mode === 'offline' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Venue Address"
                disabled={event.status === 'cancelled'}
                value={formState.venueAddress}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, venueAddress: e.target.value }))
                }
              />
              <Input
                label="Map Link"
                type="url"
                disabled={event.status === 'cancelled'}
                value={formState.venueMapLink}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, venueMapLink: e.target.value }))
                }
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Replace Banner (JPEG/PNG/WebP, max 2MB)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={event.status === 'cancelled'}
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  const err = validateImageFile(file);
                  if (err) {
                    toast.error(err);
                    e.target.value = '';
                    return;
                  }
                  setBannerFile(file);
                }}
                className="block w-full text-sm text-slate-600"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Replace Logo (JPEG/PNG/WebP, max 2MB)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={event.status === 'cancelled'}
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  const err = validateImageFile(file);
                  if (err) {
                    toast.error(err);
                    e.target.value = '';
                    return;
                  }
                  setLogoFile(file);
                }}
                className="block w-full text-sm text-slate-600"
              />
            </div>
          </div>

          {event.status !== 'cancelled' && (
            <div className="pt-2">
              <Button type="submit" loading={saving}>
                Save Changes
              </Button>
            </div>
          )}
        </form>
      </section>

      <Modal
        open={Boolean(confirmModal)}
        onClose={() => !acting && setConfirmModal(null)}
        title={confirmModal === 'cancel' ? 'Cancel Event' : 'Delete Event'}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={acting}
              onClick={() => setConfirmModal(null)}
            >
              Back
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={acting}
              onClick={handleConfirmAction}
            >
              {confirmModal === 'cancel' ? 'Confirm Cancel' : 'Delete'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          {confirmModal === 'cancel'
            ? `Cancelling "${event.name}" will prevent future edits and close registrations.`
            : `Deleting "${event.name}" will remove it from your event list and dashboard.`}
        </p>
      </Modal>
    </main>
  );
}
