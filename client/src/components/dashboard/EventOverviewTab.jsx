import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Armchair,
  ArrowRight,
  Ban,
  CheckCircle2,
  Copy,
  ExternalLink,
  Lock,
  Send,
  Ticket,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { fetchEventStats, patchEvent } from '../../api/eventApi.js';
import { validateImageFile } from '../../utils/fileValidation.js';
import { toDatetimeLocalValue } from '../../utils/formatDate.js';
import { StatCard } from './StatCard.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { Input } from '../ui/Input.jsx';
import { Select } from '../ui/Select.jsx';
import { Spinner } from '../ui/Spinner.jsx';

const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'Europe/London',
  'Asia/Singapore',
];

const STATE_BADGE_MAP = {
  open: { label: 'Open', variant: 'success' },
  not_started: { label: 'Not Started', variant: 'warning' },
  ended: { label: 'Ended', variant: 'neutral' },
  sold_out: { label: 'Sold Out', variant: 'danger' },
  closed: { label: 'Closed', variant: 'warning' },
  cancelled: { label: 'Cancelled', variant: 'danger' },
};

/**
 * Overview tab: registration stats, per-category progress bars, actionable publish
 * checklist, public URL copy, lifecycle actions, and full event details/media editing.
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
    timezone: 'Asia/Kolkata',
    description: '',
    startAt: '',
    endAt: '',
    mode: 'offline',
    venueName: '',
    venueAddress: '',
    venueMapLink: '',
    onlineLink: '',
    organizerName: '',
    organizerEmail: '',
    organizerPhone: '',
    contactEmail: '',
    contactPhone: '',
  });
  const [bannerFile, setBannerFile] = useState(null);
  const [bannerPreview, setBannerPreview] = useState('');
  const [removeBanner, setRemoveBanner] = useState(false);

  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [removeLogo, setRemoveLogo] = useState(false);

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
  }, [loadStats, event]);

  useEffect(() => {
    setFormState({
      name: event.name || '',
      category: event.category || 'General',
      timezone: event.timezone || 'Asia/Kolkata',
      description: event.description || '',
      startAt: toDatetimeLocalValue(event.startAt),
      endAt: toDatetimeLocalValue(event.endAt),
      mode: event.mode || 'offline',
      venueName: event.venue?.name || '',
      venueAddress: event.venue?.address || '',
      venueMapLink: event.venue?.mapLink || '',
      onlineLink: event.onlineLink || '',
      organizerName: event.organizer?.name || '',
      organizerEmail: event.organizer?.email || '',
      organizerPhone: event.organizer?.phone || '',
      contactEmail: event.contact?.email || '',
      contactPhone: event.contact?.phone || '',
    });
    setBannerFile(null);
    setBannerPreview('');
    setRemoveBanner(false);
    setLogoFile(null);
    setLogoPreview('');
    setRemoveLogo(false);
  }, [event]);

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

  function handleChecklistAction(message) {
    const lower = message.toLowerCase();
    if (lower.includes('ticket') || lower.includes('registration')) {
      onSelectTab('tickets');
    } else if (lower.includes('form')) {
      onSelectTab('form');
    } else {
      document.getElementById('event-details-editor')?.scrollIntoView({
        behavior: 'smooth',
      });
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
    if (formState.mode === 'offline' && !formState.venueName.trim()) {
      toast.error('Venue name is required for offline events');
      return;
    }
    if (formState.mode === 'online' && !formState.onlineLink.trim()) {
      toast.error('Online meeting link is required for online events');
      return;
    }

    try {
      setSaving(true);
      const fd = new FormData();
      fd.append('name', formState.name.trim());
      fd.append('category', formState.category.trim());
      fd.append('timezone', formState.timezone);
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
      fd.append(
        'organizer',
        JSON.stringify({
          name: formState.organizerName.trim(),
          email: formState.organizerEmail.trim(),
          phone: formState.organizerPhone.trim(),
        })
      );
      fd.append(
        'contact',
        JSON.stringify({
          email: formState.contactEmail.trim(),
          phone: formState.contactPhone.trim(),
        })
      );

      if (bannerFile) {
        fd.append('banner', bannerFile);
      } else if (removeBanner) {
        fd.append('removeBanner', 'true');
      }

      if (logoFile) {
        fd.append('logo', logoFile);
      } else if (removeLogo) {
        fd.append('removeLogo', 'true');
      }

      const updated = await patchEvent(event._id, fd);
      onUpdated(updated);
      toast.success('Event details updated');
      await loadStats();
    } catch (err) {
      const msg =
        err.response?.data?.errors?.[0]?.message ||
        err.response?.data?.message ||
        'Failed to update event';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  const isCancelled = event.status === 'cancelled';
  const stateBadge = STATE_BADGE_MAP[stats?.state] || STATE_BADGE_MAP.closed;
  const canPublish =
    event.status === 'draft' && stats?.completeness?.valid === true;

  const displayedBanner = bannerPreview || (!removeBanner ? event.bannerUrl : '');
  const displayedLogo = logoPreview || (!removeLogo ? event.logoUrl : '');

  return (
    <div className="space-y-6">
      {/* Live Stats & Completeness */}
      {statsLoading && (
        <div className="flex items-center justify-center rounded-lg border border-border bg-surface py-10 shadow-card">
          <Spinner size="md" label="Loading stats..." />
        </div>
      )}

      {!statsLoading && statsError && (
        <EmptyState
          icon={<AlertCircle className="h-6 w-6" aria-hidden="true" />}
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
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <StatCard
              label="Confirmed Registrations"
              value={stats.totals.totalRegistered}
              hint={`Out of ${stats.totals.maxRegistrations} max capacity`}
              tone="primary"
              icon={<Users className="h-5 w-5" aria-hidden="true" />}
            />

            <StatCard
              label="Remaining Seats"
              value={stats.totals.totalRemaining}
              hint={`${stats.totals.emailsSent} confirmation email(s) sent`}
              tone="success"
              icon={<Armchair className="h-5 w-5" aria-hidden="true" />}
            />

            <div className="rounded-lg border border-border bg-surface p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-caption font-medium text-text-muted">
                    Registration State
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <Badge variant={stateBadge.variant}>
                      {stateBadge.label}
                    </Badge>
                  </div>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent text-white">
                  <Activity className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2.5 text-caption text-text-muted">
                Event status:{' '}
                <strong className="text-text">{event.status}</strong>
              </p>
            </div>
          </div>

          {/* Per-Category Progress */}
          <section className="rounded-lg border border-border bg-surface p-6 shadow-card">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-card-title text-text">
                  Ticket Category Breakdown
                </h2>
                <p className="text-caption text-text-muted">
                  Live seat utilization per category.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onSelectTab('tickets')}
              >
                <Ticket className="h-4 w-4" aria-hidden="true" />
                <span>Edit Tickets</span>
              </Button>
            </div>

            {stats.perCategory.length === 0 ? (
              <EmptyState
                icon={<Ticket className="h-6 w-6" aria-hidden="true" />}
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
                      <div className="flex flex-wrap items-center justify-between gap-2 text-body">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-text">
                            {cat.name}
                          </span>
                          {!cat.isActive && (
                            <Badge variant="neutral">Inactive</Badge>
                          )}
                        </div>
                        <span className="text-caption text-text-muted">
                          <strong className="text-text">{cat.registered}</strong>{' '}
                          / {cat.quantity} registered &middot;{' '}
                          <span>{cat.remaining} left</span>
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-pill bg-surface-muted">
                        <div
                          className="h-full rounded-pill bg-primary transition-all"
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
          <section className="rounded-lg border border-border bg-surface p-6 shadow-card">
            <h2 className="text-card-title text-text">
              Publishing &amp; Event Controls
            </h2>
            <p className="mt-1 text-caption text-text-muted">
              Manage public visibility, registration availability, and event
              cancellation.
            </p>

            {event.slug && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface-hover px-4 py-3 text-body">
                <div className="min-w-0">
                  <p className="text-caption font-medium text-text-muted">
                    Public Registration Link
                  </p>
                  <p className="truncate font-mono text-caption text-primary sm:text-body">
                    {window.location.origin}/event/{event.slug}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleCopyPublicUrl}
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Link</span>
                  </Button>
                  {event.status !== 'draft' && (
                    <a
                      href={`/event/${event.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button size="sm">
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Open Live Page</span>
                      </Button>
                    </a>
                  )}
                </div>
              </div>
            )}

            {event.status === 'draft' && !stats.completeness.valid && (
              <div className="mt-4 rounded-md border border-warning/40 bg-warning-soft p-4 text-caption text-text">
                <p className="flex items-center gap-1.5 font-semibold text-warning">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Complete these requirements to enable publishing:</span>
                </p>
                <ul className="mt-2 space-y-1.5 pl-1">
                  {stats.completeness.missing.map((msg, idx) => (
                    <li key={idx}>
                      <button
                        type="button"
                        onClick={() => handleChecklistAction(msg)}
                        className="inline-flex items-center gap-1.5 text-left font-medium text-text transition-colors hover:text-primary hover:underline"
                      >
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
                        <span>{msg}</span>
                      </button>
                    </li>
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
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Publish Event</span>
                </Button>
              )}

              {event.status === 'published' && (
                <>
                  <Button
                    variant="secondary"
                    loading={lifecycleLoading}
                    onClick={onToggleRegistrations}
                  >
                    {event.registrationsClosed ? (
                      <>
                        <Unlock className="h-4 w-4" aria-hidden="true" />
                        <span>Reopen Registrations</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4" aria-hidden="true" />
                        <span>Close Registrations</span>
                      </>
                    )}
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
                <Ban className="h-4 w-4" aria-hidden="true" />
                <span>{isCancelled ? 'Event Cancelled' : 'Cancel Event'}</span>
              </Button>

              <Button
                variant="danger"
                disabled={lifecycleLoading}
                onClick={onRequestDelete}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Delete Event</span>
              </Button>
            </div>
          </section>
        </>
      )}

      {/* Edit Event Metadata, Contacts & Media */}
      <section
        id="event-details-editor"
        className="rounded-lg border border-border bg-surface p-6 shadow-card"
      >
        <h2 className="text-card-title text-text">
          Event Details, Contacts &amp; Media
        </h2>
        <p className="mt-1 text-body text-text-muted">
          Update core metadata, schedule, organizer &amp; support contacts, or
          replace/remove event media.
        </p>

        <form onSubmit={handleSaveDetails} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
            <Select
              label="Timezone"
              disabled={isCancelled}
              value={formState.timezone}
              onChange={(e) =>
                setFormState((s) => ({ ...s, timezone: e.target.value }))
              }
            >
              {!TIMEZONES.includes(formState.timezone) && formState.timezone && (
                <option value={formState.timezone}>{formState.timezone}</option>
              )}
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </Select>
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
            <Select
              label="Mode"
              disabled={isCancelled}
              value={formState.mode}
              onChange={(e) =>
                setFormState((s) => ({ ...s, mode: e.target.value }))
              }
            >
              <option value="offline">In-Person (Offline)</option>
              <option value="online">Virtual (Online)</option>
            </Select>

            {formState.mode === 'online' ? (
              <Input
                label="Online Link"
                type="url"
                required
                disabled={isCancelled}
                value={formState.onlineLink}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, onlineLink: e.target.value }))
                }
              />
            ) : (
              <Input
                label="Venue Name"
                required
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

          {/* Organizer & Contact Details */}
          <div className="space-y-4 border-t border-border pt-4">
            <h3 className="text-subhead font-semibold text-text">
              Organizer &amp; Support Contact
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="Organizer Name"
                disabled={isCancelled}
                value={formState.organizerName}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, organizerName: e.target.value }))
                }
              />
              <Input
                label="Organizer Email"
                type="email"
                disabled={isCancelled}
                value={formState.organizerEmail}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, organizerEmail: e.target.value }))
                }
              />
              <Input
                label="Organizer Phone"
                type="tel"
                disabled={isCancelled}
                value={formState.organizerPhone}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, organizerPhone: e.target.value }))
                }
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Public Support Email"
                type="email"
                disabled={isCancelled}
                value={formState.contactEmail}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, contactEmail: e.target.value }))
                }
              />
              <Input
                label="Public Support Phone"
                type="tel"
                disabled={isCancelled}
                value={formState.contactPhone}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, contactPhone: e.target.value }))
                }
              />
            </div>
          </div>

          {/* Media Previews & Upload/Remove */}
          <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-2">
            <div className="rounded-md border border-border bg-surface-hover/40 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="text-body font-medium text-text">
                  Banner Image (max 2MB)
                </label>
                {displayedBanner && !isCancelled && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-danger hover:bg-danger-soft hover:text-danger"
                    onClick={() => {
                      setBannerFile(null);
                      setBannerPreview('');
                      setRemoveBanner(true);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </Button>
                )}
              </div>
              {displayedBanner && (
                <img
                  src={displayedBanner}
                  alt="Event banner preview"
                  className="mb-2.5 h-28 w-full rounded-md border border-border object-cover"
                />
              )}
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
                  if (file) {
                    setBannerPreview(URL.createObjectURL(file));
                    setRemoveBanner(false);
                  }
                }}
                className="block w-full text-body text-text-muted file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-caption file:font-semibold file:text-primary hover:file:bg-primary/20"
              />
            </div>

            <div className="rounded-md border border-border bg-surface-hover/40 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="text-body font-medium text-text">
                  Logo Image (max 2MB)
                </label>
                {displayedLogo && !isCancelled && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-danger hover:bg-danger-soft hover:text-danger"
                    onClick={() => {
                      setLogoFile(null);
                      setLogoPreview('');
                      setRemoveLogo(true);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </Button>
                )}
              </div>
              {displayedLogo && (
                <img
                  src={displayedLogo}
                  alt="Event logo preview"
                  className="mb-2.5 h-20 w-20 rounded-md border border-border object-cover"
                />
              )}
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
                  if (file) {
                    setLogoPreview(URL.createObjectURL(file));
                    setRemoveLogo(false);
                  }
                }}
                className="block w-full text-body text-text-muted file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-caption file:font-semibold file:text-primary hover:file:bg-primary/20"
              />
            </div>
          </div>

          {!isCancelled && (
            <div className="pt-2">
              <Button type="submit" loading={saving}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Save Changes</span>
              </Button>
            </div>
          )}
        </form>
      </section>
    </div>
  );
}
