import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowUp, Info, Plus, Save, Trash2 } from 'lucide-react';
import { updateEventTickets } from '../../api/eventApi.js';
import { toDatetimeLocalValue } from '../../utils/formatDate.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Checkbox } from '../ui/Checkbox.jsx';
import { Input } from '../ui/Input.jsx';

function buildInitialState(event) {
  const defaultStart = event.registrationStart
    ? toDatetimeLocalValue(event.registrationStart)
    : toDatetimeLocalValue(new Date());
  const rawDefaultEnd = event.registrationEnd
    ? new Date(event.registrationEnd)
    : event.startAt
    ? new Date(event.startAt)
    : new Date(Date.now() + 86400_000);
  const startDateObj = new Date(defaultStart);
  const adjustedEnd =
    rawDefaultEnd <= startDateObj
      ? new Date(startDateObj.getTime() + 24 * 60 * 60 * 1000)
      : rawDefaultEnd;
  const defaultEnd = toDatetimeLocalValue(adjustedEnd);

  const categories =
    event.ticketCategories && event.ticketCategories.length > 0
      ? event.ticketCategories.map((cat) => ({
          _id: cat._id,
          name: cat.name || '',
          description: cat.description || '',
          quantity: Number(cat.quantity ?? 0),
          remaining: Number(cat.remaining ?? cat.quantity ?? 0),
          registered: Math.max(
            0,
            Number(cat.quantity ?? 0) - Number(cat.remaining ?? 0)
          ),
          isActive: cat.isActive !== false,
        }))
      : [
          {
            name: 'General Admission',
            description: 'Standard free entry pass',
            quantity: 100,
            remaining: 100,
            registered: 0,
            isActive: true,
          },
        ];

  return {
    registrationStart: defaultStart,
    registrationEnd: defaultEnd,
    maxRegistrations: Number(
      event.maxRegistrations > 0
        ? event.maxRegistrations
        : categories.reduce((sum, c) => sum + (c.isActive ? c.quantity : 0), 0)
    ),
    categories,
  };
}

/**
 * Ticket categories, overall capacity, and registration window builder.
 */
export function TicketEditor({ event, onUpdated, onDirtyChange }) {
  const [form, setForm] = useState(() => buildInitialState(event));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);

  const hasSavedTickets = (event.ticketCategories || []).length > 0;

  useEffect(() => {
    setForm(buildInitialState(event));
    setDirty(false);
    setError('');
  }, [event]);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    if (!dirty) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirty]);

  const isCancelled = event.status === 'cancelled';

  const totalRegistered = useMemo(
    () => form.categories.reduce((sum, cat) => sum + (cat.registered || 0), 0),
    [form.categories]
  );

  const activeQuantitySum = useMemo(
    () =>
      form.categories.reduce(
        (sum, cat) => sum + (cat.isActive ? Number(cat.quantity || 0) : 0),
        0
      ),
    [form.categories]
  );

  function markDirty(updater) {
    setForm((prev) => updater(prev));
    setDirty(true);
    setError('');
  }

  function updateCategory(index, patch) {
    markDirty((prev) => ({
      ...prev,
      categories: prev.categories.map((cat, i) =>
        i === index ? { ...cat, ...patch } : cat
      ),
    }));
  }

  function moveCategory(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= form.categories.length) return;
    markDirty((prev) => {
      const next = [...prev.categories];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, categories: next };
    });
  }

  function addCategory() {
    if (form.categories.length >= 20) {
      toast.error('Maximum 20 ticket categories allowed');
      return;
    }
    markDirty((prev) => ({
      ...prev,
      categories: [
        ...prev.categories,
        {
          name: '',
          description: '',
          quantity: 50,
          remaining: 50,
          registered: 0,
          isActive: true,
        },
      ],
    }));
  }

  function removeCategory(index) {
    const target = form.categories[index];
    if (target?.registered > 0) {
      toast.error(
        `Cannot remove "${target.name}" because ${target.registered} attendee(s) are already registered`
      );
      return;
    }
    if (form.categories.length <= 1) {
      toast.error('At least one ticket category is required');
      return;
    }
    markDirty((prev) => ({
      ...prev,
      categories: prev.categories.filter((_, i) => i !== index),
    }));
  }

  async function handleSave(e) {
    e.preventDefault();
    if (isCancelled) return;

    if (!form.registrationStart || !form.registrationEnd) {
      setError('Both registration start and end dates are required.');
      return;
    }
    if (new Date(form.registrationEnd) <= new Date(form.registrationStart)) {
      setError('Registration end date must be after start date.');
      return;
    }
    if (Number(form.maxRegistrations) < totalRegistered) {
      setError(
        `Max registrations cannot be below already-registered count (${totalRegistered}).`
      );
      return;
    }

    const seenNames = new Set();
    for (const cat of form.categories) {
      const trimmedName = cat.name.trim();
      if (!trimmedName) {
        setError('Every ticket category must have a name.');
        return;
      }
      const lower = trimmedName.toLowerCase();
      if (seenNames.has(lower)) {
        setError(`Duplicate ticket category name "${trimmedName}".`);
        return;
      }
      seenNames.add(lower);

      const qty = Number(cat.quantity);
      if (!Number.isInteger(qty) || qty < 0) {
        setError(`Quantity for "${trimmedName}" must be a whole number >= 0.`);
        return;
      }
      if (qty < (cat.registered || 0)) {
        setError(
          `Quantity for "${trimmedName}" cannot be less than already-registered count (${cat.registered}).`
        );
        return;
      }
    }

    try {
      setSaving(true);
      setError('');
      const payload = {
        registrationStart: new Date(form.registrationStart).toISOString(),
        registrationEnd: new Date(form.registrationEnd).toISOString(),
        maxRegistrations: Number(form.maxRegistrations),
        categories: form.categories.map((cat) => ({
          ...(cat._id ? { _id: cat._id } : {}),
          name: cat.name.trim(),
          description: cat.description.trim(),
          quantity: Number(cat.quantity),
          isActive: Boolean(cat.isActive),
        })),
      };

      const updated = await updateEventTickets(event._id, payload);
      onUpdated(updated);
      setDirty(false);
      toast.success('Ticket configuration saved');
    } catch (err) {
      const data = err.response?.data;
      const detailed = data?.errors?.[0]?.message || data?.message;
      setError(detailed || 'Failed to save ticket settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-6 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-card-title text-text">
            Tickets &amp; Registration Window
          </h2>
          <p className="mt-1 text-body text-text-muted">
            Configure free ticket tiers, display order, total event cap, and
            registration dates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!hasSavedTickets && <Badge variant="warning">Not saved yet</Badge>}
          {hasSavedTickets && dirty && (
            <Badge variant="warning">Unsaved changes</Badge>
          )}
          <Button type="submit" loading={saving} disabled={isCancelled}>
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Save Tickets</span>
          </Button>
        </div>
      </div>

      {!hasSavedTickets && (
        <div className="flex items-start gap-2.5 rounded-md border border-accent/35 bg-accent-soft px-4 py-3 text-body text-text">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <p>
            Starter ticket tier &amp; registration dates are pre-filled below.
            Adjust them as needed and click <strong>Save Tickets</strong> to
            enable publishing.
          </p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-body text-danger"
        >
          {error}
        </div>
      )}

      {/* Window & Overall Capacity */}
      <section className="rounded-lg border border-border bg-surface p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-caption font-semibold uppercase tracking-wider text-text-muted">
            Registration Window &amp; Capacity
          </h3>
          <span className="text-caption text-text-muted">
            Active tickets total:{' '}
            <strong className="text-text">{activeQuantitySum}</strong> &middot;
            Confirmed: <strong className="text-text">{totalRegistered}</strong>
          </span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label="Registration Opens"
            type="datetime-local"
            required
            disabled={isCancelled}
            value={form.registrationStart}
            onChange={(e) =>
              markDirty((prev) => ({
                ...prev,
                registrationStart: e.target.value,
              }))
            }
          />
          <Input
            label="Registration Closes"
            type="datetime-local"
            required
            disabled={isCancelled}
            value={form.registrationEnd}
            onChange={(e) =>
              markDirty((prev) => ({
                ...prev,
                registrationEnd: e.target.value,
              }))
            }
          />
          <div>
            <Input
              label="Max Registrations (Event Cap)"
              type="number"
              min={totalRegistered}
              required
              disabled={isCancelled}
              value={form.maxRegistrations}
              onChange={(e) =>
                markDirty((prev) => ({
                  ...prev,
                  maxRegistrations: e.target.value,
                }))
              }
            />
            <button
              type="button"
              disabled={isCancelled}
              onClick={() =>
                markDirty((prev) => ({
                  ...prev,
                  maxRegistrations: activeQuantitySum,
                }))
              }
              className="mt-1.5 text-caption font-medium text-primary transition-colors hover:text-primary-hover disabled:opacity-50"
            >
              Match active ticket sum ({activeQuantitySum})
            </button>
          </div>
        </div>
      </section>

      {/* Ticket Categories */}
      <section className="rounded-lg border border-border bg-surface p-6 shadow-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-card-title text-text">
              Ticket Categories ({form.categories.length})
            </h3>
            <p className="text-caption text-text-muted">
              Quantities cannot drop below already-confirmed registrations.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={isCancelled}
            onClick={addCategory}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Category</span>
          </Button>
        </div>

        <div className="space-y-4">
          {form.categories.map((cat, idx) => (
            <div
              key={cat._id || `new-${idx}`}
              className="rounded-md border border-border bg-surface-hover/60 p-4"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                <span className="font-mono text-caption text-text-muted">
                  Tier #{idx + 1}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isCancelled || idx === 0}
                    onClick={() => moveCategory(idx, -1)}
                    aria-label={`Move ${cat.name || 'category'} up`}
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isCancelled || idx === form.categories.length - 1}
                    onClick={() => moveCategory(idx, 1)}
                    aria-label={`Move ${cat.name || 'category'} down`}
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isCancelled || cat.registered > 0}
                    onClick={() => removeCategory(idx)}
                    className="text-danger hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <Input
                    label="Category Name"
                    placeholder="VIP, Student, General..."
                    required
                    disabled={isCancelled}
                    value={cat.name}
                    onChange={(e) =>
                      updateCategory(idx, { name: e.target.value })
                    }
                  />
                </div>
                <div className="sm:col-span-3">
                  <Input
                    label="Quantity"
                    type="number"
                    min={cat.registered || 0}
                    required
                    disabled={isCancelled}
                    value={cat.quantity}
                    onChange={(e) =>
                      updateCategory(idx, { quantity: e.target.value })
                    }
                  />
                </div>
                <div className="flex items-end pb-2 sm:col-span-4">
                  <Checkbox
                    label="Active tier"
                    disabled={isCancelled}
                    checked={cat.isActive}
                    onChange={(e) =>
                      updateCategory(idx, { isActive: e.target.checked })
                    }
                  />
                </div>
              </div>

              <div className="mt-3">
                <Input
                  label="Description (optional)"
                  placeholder="Perks or eligibility notes..."
                  disabled={isCancelled}
                  value={cat.description}
                  onChange={(e) =>
                    updateCategory(idx, { description: e.target.value })
                  }
                />
              </div>

              {cat._id && (
                <div className="mt-3 flex flex-wrap gap-2 text-caption">
                  <Badge variant="info">Registered: {cat.registered}</Badge>
                  <Badge variant="neutral">
                    Remaining:{' '}
                    {Math.max(0, Number(cat.quantity || 0) - cat.registered)}
                  </Badge>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </form>
  );
}
