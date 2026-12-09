import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  downloadParticipantsCsv,
  fetchEventParticipantDetail,
  fetchEventParticipants,
} from '../../api/eventApi.js';
import { formatEventDate } from '../../utils/formatDate.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { Input } from '../ui/Input.jsx';
import { Spinner } from '../ui/Spinner.jsx';

/**
 * Participants management tab:
 * - Debounced search over name, email, phone, registrationId
 * - Ticket category, status, and date range filters
 * - Responsive desktop table + stacked mobile cards
 * - Pagination + Participant detail drawer + streamed CSV export
 */
export function ParticipantsTab({ event }) {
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

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Close drawer on Escape
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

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
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Participants ({pagination.total})
            </h2>
            <p className="text-xs text-slate-500">
              Search attendees, filter by ticket or registration date, and
              export CSV.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear Filters
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              loading={exporting}
              onClick={handleExportCsv}
            >
              Export CSV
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

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Ticket Category
            </label>
            <select
              value={ticketCategoryId}
              onChange={(e) => {
                setTicketCategoryId(e.target.value);
                setPage(1);
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="">All tickets</option>
              {(event.ticketCategories || []).map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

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

        <div className="mt-3 flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600">Status:</label>
          {['all', 'confirmed', 'cancelled'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize ${
                status === s
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </section>

      {/* Results */}
      {loading && (
        <div className="flex min-h-[25vh] items-center justify-center rounded-xl border border-slate-200 bg-white">
          <Spinner size="lg" label="Loading participants..." />
        </div>
      )}

      {!loading && error && (
        <EmptyState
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
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Reg ID</th>
                  <th className="px-4 py-3">Participant</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Ticket</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {participants.map((p) => (
                  <tr
                    key={p._id}
                    className="cursor-pointer hover:bg-slate-50"
                    onClick={() => openDetail(p)}
                  >
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {p.registrationId}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {p.phone || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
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
                    <td className="px-4 py-3 text-xs text-slate-500">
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
          <div className="divide-y divide-slate-200 md:hidden">
            {participants.map((p) => (
              <div key={p._id} className="space-y-2 p-4 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">
                      {p.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">{p.email}</p>
                  </div>
                  <Badge
                    variant={p.status === 'confirmed' ? 'success' : 'danger'}
                  >
                    {p.status}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span>{p.ticketCategoryName}</span>
                  <span className="font-mono">{p.registrationId}</span>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-slate-500">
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
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 sm:flex-row">
            <p>
              Page <strong>{pagination.page}</strong> of{' '}
              <strong>{pagination.totalPages}</strong> ({pagination.total}{' '}
              participants)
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
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <aside className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-lg font-semibold text-slate-900">
                Participant Details
              </h3>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close drawer"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                &times;
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {detailLoading ? (
                <div className="flex justify-center py-12">
                  <Spinner size="md" label="Loading participant details..." />
                </div>
              ) : (
                selectedParticipant && (
                  <div className="space-y-5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3">
                      <div>
                        <p className="text-xs text-slate-500">
                          Registration ID
                        </p>
                        <p className="font-mono font-bold text-indigo-700">
                          {selectedParticipant.registrationId}
                        </p>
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

                    <dl className="divide-y divide-slate-100">
                      <div className="py-2.5">
                        <dt className="text-xs text-slate-500">Ticket</dt>
                        <dd className="font-medium text-slate-900">
                          {selectedParticipant.ticketCategoryName}
                        </dd>
                      </div>
                      <div className="py-2.5">
                        <dt className="text-xs text-slate-500">
                          Registered At
                        </dt>
                        <dd className="text-slate-800">
                          {formatEventDate(
                            selectedParticipant.createdAt,
                            event.timezone
                          )}
                        </dd>
                      </div>
                    </dl>

                    <div>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Submitted Form Answers
                      </h4>
                      <dl className="space-y-3 rounded-lg border border-slate-200 p-3.5">
                        {(selectedParticipant.answers || []).map((ans) => (
                          <div key={ans.fieldKey}>
                            <dt className="text-xs font-medium text-slate-500">
                              {ans.label}
                            </dt>
                            <dd className="mt-0.5 text-sm text-slate-900">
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
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
