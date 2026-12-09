import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  AlertCircle,
  Ban,
  Copy,
  Download,
  RefreshCw,
  RotateCcw,
  Users,
} from 'lucide-react';
import {
  downloadParticipantsCsv,
  fetchEventParticipantDetail,
  fetchEventParticipants,
  updateParticipantStatus,
} from '../../api/eventApi.js';
import { formatEventDate } from '../../utils/formatDate.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Drawer } from '../ui/Drawer.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { Input } from '../ui/Input.jsx';
import { Select } from '../ui/Select.jsx';
import { Spinner } from '../ui/Spinner.jsx';

/**
 * Participants management tab:
 * - Debounced search over name, email, phone, registrationId
 * - Ticket category, status, and date range filters
 * - Responsive desktop table + stacked mobile cards
 * - Pagination + Participant detail drawer with Cancel/Restore + streamed CSV export
 */
export function ParticipantsTab({ event, onEventSync }) {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [ticketCategoryId, setTicketCategoryId] = useState('');
  const [status, setStatus] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const [participants, setParticipants] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedParticipant, setSelectedParticipant] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const buildFilterParams = useCallback(
    (includePaging = true) => {
      const params = {};
      if (search) params.search = search;
      if (ticketCategoryId) params.ticketCategoryId = ticketCategoryId;
      if (status !== 'all') params.status = status;
      if (from) params.from = from;
      if (to) params.to = to;
      if (includePaging) {
        params.page = page;
        params.limit = 20;
      }
      return params;
    },
    [search, ticketCategoryId, status, from, to, page]
  );

  const loadParticipants = useCallback(async () => {
    if (from && to && from > to) {
      setError('"To" date must be on or after "From" date.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError('');
      const res = await fetchEventParticipants(event._id, buildFilterParams(true));
      setParticipants(res.participants || []);
      setPagination(
        res.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 }
      );
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to load participants list.'
      );
    } finally {
      setLoading(false);
    }
  }, [event._id, buildFilterParams, from, to]);

  useEffect(() => {
    loadParticipants();
  }, [loadParticipants]);

  async function openDetail(participantSummary) {
    try {
      setDrawerOpen(true);
      setDetailLoading(true);
      setSelectedParticipant(null);
      const detail = await fetchEventParticipantDetail(
        event._id,
        participantSummary.registrationId
      );
      setSelectedParticipant(detail);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load details');
      setDrawerOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleCopyText(text, label) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Unable to copy ${label.toLowerCase()}`);
    }
  }

  async function handleStatusToggle() {
    if (!selectedParticipant) return;
    const nextStatus =
      selectedParticipant.status === 'confirmed' ? 'cancelled' : 'confirmed';

    try {
      setUpdatingStatus(true);
      const updated = await updateParticipantStatus(
        event._id,
        selectedParticipant.registrationId,
        nextStatus
      );
      setSelectedParticipant(updated);
      toast.success(
        nextStatus === 'cancelled'
          ? 'Registration cancelled and seat released'
          : 'Registration restored and seat reserved'
      );
      await loadParticipants();
      await onEventSync?.();
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Unable to update registration status'
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleExportCsv() {
    if (from && to && from > to) {
      toast.error('"To" date must be on or after "From" date');
      return;
    }

    try {
      setExporting(true);
      const response = await downloadParticipantsCsv(
        event._id,
        buildFilterParams(false)
      );
      const blob = new Blob([response.data], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `participants-${event.slug || event._id}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('CSV export downloaded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'CSV export failed');
    } finally {
      setExporting(false);
    }
  }

  function clearFilters() {
    setSearchInput('');
    setSearch('');
    setTicketCategoryId('');
    setStatus('all');
    setFrom('');
    setTo('');
    setPage(1);
  }

  const hasFilters = Boolean(
    search || ticketCategoryId || status !== 'all' || from || to
  );

  return (
    <div className="space-y-6">
      {/* Toolbar & Filters */}
      <section className="rounded-lg border border-border bg-surface p-5 shadow-card">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-card-title text-text">
              Participants ({pagination.total})
            </h2>
            <p className="text-caption text-text-muted">
              Search attendees, filter by ticket or registration date, cancel or
              restore passes, and export CSV.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Filters</span>
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              onClick={loadParticipants}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={exporting}
              onClick={handleExportCsv}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export CSV</span>
            </Button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Input
              label="Search"
              placeholder="Name, email, phone, or ID..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <Select
            label="Ticket Category"
            value={ticketCategoryId}
            onChange={(e) => {
              setTicketCategoryId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All tickets</option>
            {(event.ticketCategories || []).map((cat) => (
              <option key={cat._id} value={cat._id}>
                {cat.name}
              </option>
            ))}
          </Select>

          <Input
            label="From Date"
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />

          <Input
            label="To Date"
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-caption font-medium text-text-muted">Status:</span>
          {['all', 'confirmed', 'cancelled'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
              className={`rounded-md px-3 py-1 text-caption font-medium capitalize transition-all ${
                status === s
                  ? 'bg-primary text-white shadow-primary'
                  : 'border border-border bg-surface-hover text-text-muted hover:text-text'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </section>

      {/* Results */}
      {loading && (
        <div className="flex min-h-[25vh] items-center justify-center rounded-lg border border-border bg-surface shadow-card">
          <Spinner size="lg" label="Loading participants..." />
        </div>
      )}

      {!loading && error && (
        <EmptyState
          icon={<AlertCircle className="h-6 w-6" aria-hidden="true" />}
          title="Could not load participants"
          description={error}
          action={
            <Button size="sm" onClick={loadParticipants}>
              Retry
            </Button>
          }
        />
      )}

      {!loading && !error && participants.length === 0 && (
        <EmptyState
          icon={<Users className="h-6 w-6" aria-hidden="true" />}
          title="No participants found"
          description={
            hasFilters
              ? 'No registrations match the current filters.'
              : 'Share your published /event/:slug URL to start collecting registrations.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" size="sm" onClick={clearFilters}>
                Reset Filters
              </Button>
            ) : null
          }
        />
      )}

      {!loading && !error && participants.length > 0 && (
        <section className="overflow-hidden rounded-lg border border-border bg-surface shadow-card">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full divide-y divide-border text-body">
              <thead className="bg-surface-hover">
                <tr className="text-left text-caption font-semibold uppercase tracking-wider text-text-muted">
                  <th className="px-4 py-3">Reg ID</th>
                  <th className="px-4 py-3">Participant</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Ticket</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {participants.map((p) => (
                  <tr
                    key={p._id}
                    className="cursor-pointer transition-colors hover:bg-surface-hover"
                    onClick={() => openDetail(p)}
                  >
                    <td className="px-4 py-3 font-mono text-caption font-medium text-primary">
                      {p.registrationId}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-text">{p.name}</p>
                      <p className="text-caption text-text-muted">{p.email}</p>
                    </td>
                    <td className="px-4 py-3 text-caption text-text-muted">
                      {p.phone || '—'}
                    </td>
                    <td className="px-4 py-3 text-text">
                      {p.ticketCategoryName}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          p.status === 'confirmed' ? 'success' : 'danger'
                        }
                      >
                        {p.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-caption text-text-muted">
                      {formatEventDate(p.createdAt, event.timezone)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetail(p);
                        }}
                      >
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="divide-y divide-border md:hidden">
            {participants.map((p) => (
              <div key={p._id} className="space-y-2 p-4 text-body">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-text">{p.name}</p>
                    <p className="truncate text-caption text-text-muted">
                      {p.email}
                    </p>
                  </div>
                  <Badge
                    variant={p.status === 'confirmed' ? 'success' : 'danger'}
                  >
                    {p.status}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-text-muted">
                  <span>{p.ticketCategoryName}</span>
                  <span className="font-mono font-medium text-primary">
                    {p.registrationId}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-caption text-text-muted">
                    {formatEventDate(p.createdAt, event.timezone)}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openDetail(p)}
                  >
                    View Answers
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-4 py-3 text-caption text-text-muted sm:flex-row">
            <p>
              Page <strong className="text-text">{pagination.page}</strong> of{' '}
              <strong className="text-text">{pagination.totalPages}</strong> (
              {pagination.total} participants)
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Participant Detail Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => !updatingStatus && setDrawerOpen(false)}
        title="Participant Details"
        subtitle={selectedParticipant?.email || ''}
        maxWidthClass="max-w-md"
        footer={
          selectedParticipant && !detailLoading ? (
            <div className="flex w-full items-center justify-between gap-2">
              <Button
                variant={
                  selectedParticipant.status === 'confirmed'
                    ? 'danger'
                    : 'primary'
                }
                size="sm"
                loading={updatingStatus}
                disabled={
                  selectedParticipant.status === 'cancelled' &&
                  event.status === 'cancelled'
                }
                onClick={handleStatusToggle}
              >
                {selectedParticipant.status === 'confirmed' ? (
                  <>
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cancel Registration</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Restore Registration</span>
                  </>
                )}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={updatingStatus}
                onClick={() => setDrawerOpen(false)}
              >
                Close
              </Button>
            </div>
          ) : null
        }
      >
        {detailLoading ? (
          <div className="flex justify-center py-12">
            <Spinner size="md" label="Loading participant details..." />
          </div>
        ) : (
          selectedParticipant && (
            <div className="space-y-5 text-body">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-hover p-3.5">
                <div>
                  <p className="text-caption text-text-muted">
                    Registration ID
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        selectedParticipant.registrationId,
                        'Registration ID'
                      )
                    }
                    className="mt-0.5 inline-flex items-center gap-1.5 font-mono font-bold text-primary hover:underline"
                  >
                    <span>{selectedParticipant.registrationId}</span>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      selectedParticipant.status === 'confirmed'
                        ? 'success'
                        : 'danger'
                    }
                  >
                    {selectedParticipant.status}
                  </Badge>
                  {selectedParticipant.emailSent && (
                    <Badge variant="info">Email Sent</Badge>
                  )}
                </div>
              </div>

              <dl className="divide-y divide-border">
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <dt className="text-caption text-text-muted">Attendee</dt>
                    <dd className="font-medium text-text">
                      {selectedParticipant.name}
                    </dd>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      handleCopyText(selectedParticipant.email, 'Email')
                    }
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Email</span>
                  </Button>
                </div>
                <div className="py-2.5">
                  <dt className="text-caption text-text-muted">Ticket</dt>
                  <dd className="font-medium text-text">
                    {selectedParticipant.ticketCategoryName}
                  </dd>
                </div>
                <div className="py-2.5">
                  <dt className="text-caption text-text-muted">
                    Registered At
                  </dt>
                  <dd className="text-text">
                    {formatEventDate(
                      selectedParticipant.createdAt,
                      event.timezone
                    )}
                  </dd>
                </div>
              </dl>

              <div>
                <h4 className="mb-2 text-caption font-semibold uppercase tracking-wider text-text-muted">
                  Submitted Form Answers
                </h4>
                <dl className="space-y-3 rounded-md border border-border bg-surface-hover/50 p-4">
                  {(selectedParticipant.answers || []).map((ans) => (
                    <div key={ans.fieldKey}>
                      <dt className="text-caption font-medium text-text-muted">
                        {ans.label}
                      </dt>
                      <dd className="mt-0.5 text-body text-text">
                        {Array.isArray(ans.value)
                          ? ans.value.length > 0
                            ? ans.value.join('; ')
                            : '—'
                          : ans.value !== undefined &&
                            ans.value !== null &&
                            String(ans.value) !== ''
                          ? String(ans.value)
                          : '—'}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          )
        )}
      </Drawer>
    </div>
  );
}
