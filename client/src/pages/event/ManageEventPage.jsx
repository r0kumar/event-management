import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  cancelEvent,
  closeEventRegistrations,
  deleteEvent,
  fetchEvent,
  patchEvent,
  publishEvent,
  reopenEventRegistrations,
  unpublishEvent,
} from '../../api/eventApi.js';
import {
  formatEventDate,
  getEventStatusVariant,
  toDatetimeLocalValue,
} from '../../utils/formatDate.js';
import { validateImageFile } from '../../utils/fileValidation.js';
import { FormFieldEditor } from '../../components/builder/FormFieldEditor.jsx';
import { LandingPageBuilder } from '../../components/builder/LandingPageBuilder.jsx';
import { TicketEditor } from '../../components/builder/TicketEditor.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'page', label: 'Page' },
  { key: 'form', label: 'Form' },
  { key: 'tickets', label: 'Tickets' },
  { key: 'participants', label: 'Participants' },
];

/**
 * Tabbed Manage Event workspace:
 * Overview | Page (LandingPageBuilder) | Form (FormFieldEditor) | Tickets (TicketEditor) | Participants (Phase 6).
 */
export function ManageEventPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab') || 'overview';
  const activeTab = TABS.some((t) => t.key === rawTab) ? rawTab : 'overview';

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [pendingTab, setPendingTab] = useState(null);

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

  const [lifecycleLoading, setLifecycleLoading] = useState(false);
  const [publishErrors, setPublishErrors] = useState([]);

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

  function handleEventUpdated(updatedEvent) {
    setEvent(updatedEvent);
    syncForm(updatedEvent);
    setHasUnsavedChanges(false);
    setPublishErrors([]);
  }

  function handleTabSelect(nextKey) {
    if (nextKey === activeTab) return;
    if (hasUnsavedChanges) {
      setPendingTab(nextKey);
      return;
    }
    setSearchParams({ tab: nextKey });
  }

  function confirmTabSwitch() {
    if (!pendingTab) return;
    setHasUnsavedChanges(false);
    setSearchParams({ tab: pendingTab });
    setPendingTab(null);
  }

  async function handlePublish() {
    try {
      setLifecycleLoading(true);
      setPublishErrors([]);
      const res = await publishEvent(eventId);
      handleEventUpdated(res.event);
      toast.success('Event is now live!');
    } catch (err) {
      const data = err.response?.data;
      if (Array.isArray(data?.errors) && data.errors.length > 0) {
        setPublishErrors(data.errors.map((e) => e.message));
      }
      toast.error(data?.message || 'Event is not ready to publish');
    } finally {
      setLifecycleLoading(false);
    }
  }

  async function handleUnpublish() {
    try {
      setLifecycleLoading(true);
      const res = await unpublishEvent(eventId);
      handleEventUpdated(res.event);
      toast.success('Event moved back to draft (public URL preserved)');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to unpublish event');
    } finally {
      setLifecycleLoading(false);
    }
  }

  async function handleToggleRegistrations() {
    try {
      setLifecycleLoading(true);
      const res = event.registrationsClosed
        ? await reopenEventRegistrations(eventId)
        : await closeEventRegistrations(eventId);
      handleEventUpdated(res.event);
      toast.success(
        res.event.registrationsClosed
          ? 'Registrations closed'
          : 'Registrations reopened'
      );
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Failed to update registration status'
      );
    } finally {
      setLifecycleLoading(false);
    }
  }

  async function handleCopyPublicUrl() {
    if (!event?.slug) return;
    const publicUrl = `${window.location.origin}/event/${event.slug}`;
    try {
      await navigator.clipboard.writeText(publicUrl);
      toast.success('Public link copied');
    } catch {
      toast.error('Unable to copy link');
    }
  }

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
      handleEventUpdated(updated);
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
        handleEventUpdated(updated);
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

  const enabledSectionCount = (event.landingPage?.sections || []).filter(
    (s) => s.enabled
  ).length;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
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
            className="h-44 w-full object-cover"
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
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-bold text-slate-900 sm:text-2xl">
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
            <Link to={`/events/${eventId}/preview`}>
              <Button variant="secondary" size="sm">
                Preview Page
              </Button>
            </Link>

            {event.status === 'draft' && (
              <Button
                size="sm"
                loading={lifecycleLoading}
                onClick={handlePublish}
              >
                Publish Event
              </Button>
            )}

            {event.status === 'published' && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={lifecycleLoading}
                  onClick={handleToggleRegistrations}
                >
                  {event.registrationsClosed
                    ? 'Reopen Registrations'
                    : 'Close Registrations'}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={lifecycleLoading}
                  onClick={handleUnpublish}
                >
                  Unpublish
                </Button>
              </>
            )}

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
              Delete
            </Button>
          </div>
        </div>

        {/* Publish completeness error list + public URL bar */}
        {publishErrors.length > 0 && (
          <div
            role="alert"
            className="mx-6 mb-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            <p className="font-semibold">Complete these before publishing:</p>
            <ul className="mt-1 list-disc pl-5 text-xs">
              {publishErrors.map((msg, idx) => (
                <li key={idx}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        {event.slug && (
          <div className="mx-6 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-700">
                Public Event URL:
              </span>
              <code className="rounded bg-white px-2 py-0.5 font-mono text-indigo-700">
                /event/{event.slug}
              </code>
              {event.registrationsClosed && (
                <Badge variant="warning">Registrations Closed</Badge>
              )}
            </div>
            <Button variant="secondary" size="sm" onClick={handleCopyPublicUrl}>
              Copy Link
            </Button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="border-t border-slate-200 px-4 sm:px-6">
          <nav
            className="-mb-px flex gap-1 overflow-x-auto"
            aria-label="Manage event tabs"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleTabSelect(tab.key)}
                  className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                    isActive
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Quick Summary Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => handleTabSelect('tickets')}
                className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-indigo-300"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Tickets & Capacity
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {event.ticketCategories?.length || 0} categories
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {event.totalRemaining ?? 0} / {event.maxRegistrations ?? 0}{' '}
                  seats remaining
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleTabSelect('form')}
                className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-indigo-300"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Registration Form
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {event.formFields?.length || 0} fields
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Click to customize fields & presets
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleTabSelect('page')}
                className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-indigo-300"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Landing Page
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {enabledSectionCount} active sections
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Theme: {event.landingPage?.theme?.fontFamily || 'Inter'}
                </p>
              </button>
            </div>

            {/* Edit Metadata Form */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">
                Event Details & Media
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Update core event metadata or replace banner and logo images.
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
                        setFormState((s) => ({
                          ...s,
                          onlineLink: e.target.value,
                        }))
                      }
                    />
                  ) : (
                    <Input
                      label="Venue Name"
                      disabled={event.status === 'cancelled'}
                      value={formState.venueName}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          venueName: e.target.value,
                        }))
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
                        setFormState((s) => ({
                          ...s,
                          venueAddress: e.target.value,
                        }))
                      }
                    />
                    <Input
                      label="Map Link"
                      type="url"
                      disabled={event.status === 'cancelled'}
                      value={formState.venueMapLink}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          venueMapLink: e.target.value,
                        }))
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
          </div>
        )}

        {activeTab === 'page' && (
          <LandingPageBuilder
            event={event}
            onUpdated={handleEventUpdated}
            onDirtyChange={setHasUnsavedChanges}
          />
        )}

        {activeTab === 'form' && (
          <FormFieldEditor
            event={event}
            onUpdated={handleEventUpdated}
            onDirtyChange={setHasUnsavedChanges}
          />
        )}

        {activeTab === 'tickets' && (
          <TicketEditor
            event={event}
            onUpdated={handleEventUpdated}
            onDirtyChange={setHasUnsavedChanges}
          />
        )}

        {activeTab === 'participants' && (
          <EmptyState
            title="Participants Management"
            description="Search, ticket/date filtering, participant detail drawer, and formula-safe CSV export will be implemented in Phase 6."
          />
        )}
      </div>

      {/* Cancel / Delete Confirmation Modal */}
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

      {/* Unsaved Changes Modal when switching tabs */}
      <Modal
        open={Boolean(pendingTab)}
        onClose={() => setPendingTab(null)}
        title="Unsaved Changes"
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPendingTab(null)}
            >
              Stay on Tab
            </Button>
            <Button variant="danger" size="sm" onClick={confirmTabSwitch}>
              Discard & Switch
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          You have unsaved changes on this builder tab. If you switch now, your
          unsaved edits will be lost.
        </p>
      </Modal>
    </main>
  );
}
