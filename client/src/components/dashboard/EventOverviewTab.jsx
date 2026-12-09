import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { fetchEventStats, patchEvent } from '../../api/eventApi.js';
import { validateImageFile } from '../../utils/fileValidation.js';
import { toDatetimeLocalValue } from '../../utils/formatDate.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { Input } from '../ui/Input.jsx';
import { Spinner } from '../ui/Spinner.jsx';

const STATE_BADGE_MAP = {
  open: { label: 'Open', variant: 'success' },
  not_started: { label: 'Not Started', variant: 'warning' },
  ended: { label: 'Ended', variant: 'neutral' },
  sold_out: { label: 'Sold Out', variant: 'danger' },
  closed: { label: 'Closed', variant: 'warning' },
  cancelled: { label: 'Cancelled', variant: 'danger' },
};

/**
 * Overview tab: registration stats, per-category progress bars, public URL copy,
 * guarded lifecycle actions, and basic event details/media editing.
 */
export function EventOverviewTab({
  event,
  lifecycleLoading,
  onPublish,
  onUnpublish,
  onToggleRegistrations,
  onRequestCancel,
  onRequestDelete,
  onUpdated,
  onSelectTab,
}) {
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');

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

  const loadStats = useCallback(async () => {
    try {
      setStatsLoading(true);
      setStatsError('');
      const data = await fetchEventStats(event._id);
      setStats(data);
    } catch (err) {
      setStatsError(err.response?.data?.message || 'Failed to load event stats.');
    } finally {
      setStatsLoading(false);
    }
  }, [event._id]);

  useEffect(() => {
    loadStats();
  }, [loadStats, event.status, event.registrationsClosed, event.maxRegistrations, event.totalRemaining]);

  useEffect(() => {
    setFormState({
      name: event.name || '',
      category: event.category || 'General',
      description: event.description || '',
      startAt: toDatetimeLocalValue(event.startAt),
      endAt: toDatetimeLocalValue(event.endAt),
      mode: event.mode || 'offline',
      venueName: event.venue?.name || '',
      venueAddress: event.venue?.address || '',
      venueMapLink: event.venue?.mapLink || '',
      onlineLink: event.onlineLink || '',
    });
  }, [event]);

  async function handleCopyPublicUrl() {
    if (!event?.slug) return;
    const url = `${window.location.origin}/event/${event.slug}`;
    try {
      await navigator.clipboard.writeText(url);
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

      const updated = await patchEvent(event._id, fd);
      onUpdated(updated);
      setBannerFile(null);
      setLogoFile(null);
      toast.success('Event details updated');
      await loadStats();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update event');
    } finally {
      setSaving(false);
    }
  }

  const isCancelled = event.status === 'cancelled';
  const stateBadge =
    STATE_BADGE_MAP[stats?.state] || STATE_BADGE_MAP.closed;
  const canPublish =
    event.status === 'draft' && stats?.completeness?.valid === true;

  return (
    <div className="space-y-6">
      {/* Live Stats & Completeness */}
      {statsLoading && (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-10">
          <Spinner size="md" label="Loading stats..." />
        </div>
      )}

      {!statsLoading && statsError && (
        <EmptyState
          title="Could not load event statistics"
          description={statsError}
          action={
            <Button size="sm" onClick={loadStats}>
              Retry
            </Button>
          }
        />
      )}

      {!statsLoading && !statsError && stats && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Confirmed Registrations
              </p>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {stats.totals.totalRegistered}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Out of {stats.totals.maxRegistrations} max capacity
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Remaining Seats
              </p>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {stats.totals.totalRemaining}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {stats.totals.emailsSent} confirmation email(s) sent
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Registration State
              </p>
              <div className="mt-3 flex items-center gap-2">
                <Badge variant={stateBadge.variant}>{stateBadge.label}</Badge>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Event status: <strong>{event.status}</strong>
              </p>
            </div>
          </div>

          {/* Per-Category Progress */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Ticket Category Breakdown
                </h2>
                <p className="text-xs text-slate-500">
                  Live seat utilization per category.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onSelectTab('tickets')}
              >
                Edit Tickets
              </Button>
            </div>

            {stats.perCategory.length === 0 ? (
              <EmptyState
                title="No ticket categories yet"
                description="Add at least one ticket category in the Tickets tab before publishing."
                action={
                  <Button size="sm" onClick={() => onSelectTab('tickets')}>
                    Configure Tickets
                  </Button>
                }
              />
            ) : (
              <div className="space-y-4">
                {stats.perCategory.map((cat) => {
                  const pct =
                    cat.quantity > 0
                      ? Math.min(
                          100,
                          Math.round((cat.registered / cat.quantity) * 100)
                        )
                      : 0;
                  return (
                    <div key={cat.categoryId} className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900">
                            {cat.name}
                          </span>
                          {!cat.isActive && (
                            <Badge variant="neutral">Inactive</Badge>
                          )}
                        </div>
                        <span className="text-xs text-slate-600">
                          <strong>{cat.registered}</strong> / {cat.quantity}{' '}
                          registered &middot;{' '}
                          <span className="text-slate-500">
                            {cat.remaining} left
                          </span>
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Publishing, Public Link & Lifecycle Actions */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Publishing & Event Controls
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Manage public visibility, registration availability, and event
              cancellation.
            </p>

            {event.slug && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">
                    Public Registration Link
                  </p>
                  <p className="truncate font-mono text-xs text-indigo-700 sm:text-sm">
                    {window.location.origin}/event/{event.slug}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleCopyPublicUrl}
                  >
                    Copy Link
                  </Button>
                  {event.status !== 'draft' && (
                    <a
                      href={`/event/${event.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button size="sm">Open Live Page</Button>
                    </a>
                  )}
                </div>
              </div>
            )}

            {event.status === 'draft' && !stats.completeness.valid && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                <p className="font-semibold">
                  Complete these requirements to enable publishing:
                </p>
                <ul className="mt-1 list-disc pl-5">
                  {stats.completeness.missing.map((msg, idx) => (
                    <li key={idx}>{msg}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {event.status === 'draft' && (
                <Button
                  loading={lifecycleLoading}
                  disabled={!canPublish}
                  onClick={onPublish}
                >
                  Publish Event
                </Button>
              )}

              {event.status === 'published' && (
                <>
                  <Button
                    variant="secondary"
                    loading={lifecycleLoading}
                    onClick={onToggleRegistrations}
                  >
                    {event.registrationsClosed
                      ? 'Reopen Registrations'
                      : 'Close Registrations'}
                  </Button>
                  <Button
                    variant="secondary"
                    loading={lifecycleLoading}
                    onClick={onUnpublish}
                  >
                    Unpublish
                  </Button>
                </>
              )}

              <Button
                variant="secondary"
                disabled={isCancelled || lifecycleLoading}
                onClick={onRequestCancel}
              >
                {isCancelled ? 'Event Cancelled' : 'Cancel Event'}
              </Button>

              <Button
                variant="danger"
                disabled={lifecycleLoading}
                onClick={onRequestDelete}
              >
                Delete Event
              </Button>
            </div>
          </section>
        </>
      )}

      {/* Edit Event Metadata & Media */}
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
              disabled={isCancelled}
              value={formState.name}
              onChange={(e) =>
                setFormState((s) => ({ ...s, name: e.target.value }))
              }
            />
            <Input
              label="Category"
              required
              disabled={isCancelled}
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
            disabled={isCancelled}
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
              disabled={isCancelled}
              value={formState.startAt}
              onChange={(e) =>
                setFormState((s) => ({ ...s, startAt: e.target.value }))
              }
            />
            <Input
              label="End Date & Time"
              type="datetime-local"
              required
              disabled={isCancelled}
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
                disabled={isCancelled}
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
                disabled={isCancelled}
                value={formState.onlineLink}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, onlineLink: e.target.value }))
                }
              />
            ) : (
              <Input
                label="Venue Name"
                disabled={isCancelled}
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
                disabled={isCancelled}
                value={formState.venueAddress}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, venueAddress: e.target.value }))
                }
              />
              <Input
                label="Map Link"
                type="url"
                disabled={isCancelled}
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
                disabled={isCancelled}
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
                disabled={isCancelled}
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

          {!isCancelled && (
            <div className="pt-2">
              <Button type="submit" loading={saving}>
                Save Changes
              </Button>
            </div>
          )}
        </form>
      </section>
    </div>
  );
}
