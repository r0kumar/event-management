import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { updateEventFormFields } from '../../api/eventApi.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';

const MAX_FIELDS = 25;
const CHOICE_TYPES = new Set(['select', 'radio', 'checkbox']);

const FIELD_TYPES = [
  { value: 'text', label: 'Short Text' },
  { value: 'textarea', label: 'Long Text' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Dropdown (Select)' },
  { value: 'radio', label: 'Multiple Choice (Radio)' },
  { value: 'checkbox', label: 'Checkboxes' },
  { value: 'date', label: 'Date' },
];

const PRESET_FIELDS = [
  {
    key: 'college',
    label: 'College / University',
    type: 'text',
    placeholder: 'e.g. IIT Delhi',
    options: [],
    required: false,
  },
  {
    key: 'course_branch',
    label: 'Course / Branch',
    type: 'text',
    placeholder: 'e.g. B.Tech Computer Science',
    options: [],
    required: false,
  },
  {
    key: 'year',
    label: 'Year of Study',
    type: 'select',
    placeholder: '',
    options: ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Graduate', 'Other'],
    required: false,
  },
  {
    key: 'company',
    label: 'Company / Organization',
    type: 'text',
    placeholder: 'e.g. Acme Corp',
    options: [],
    required: false,
  },
  {
    key: 'designation',
    label: 'Designation / Role',
    type: 'text',
    placeholder: 'e.g. Software Engineer',
    options: [],
    required: false,
  },
  {
    key: 'age',
    label: 'Age',
    type: 'number',
    placeholder: 'e.g. 22',
    options: [],
    required: false,
  },
  {
    key: 'gender',
    label: 'Gender',
    type: 'select',
    placeholder: '',
    options: ['Male', 'Female', 'Non-binary', 'Prefer not to say'],
    required: false,
  },
  {
    key: 'address',
    label: 'Address',
    type: 'textarea',
    placeholder: 'Street, City, State',
    options: [],
    required: false,
  },
];

function slugifyFieldKey(label) {
  return label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function normalizeInitialFields(event) {
  return [...(event.formFields || [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((f, idx) => ({
      key: f.key,
      label: f.label,
      type: f.type,
      required: f.key === 'name' || f.key === 'email' ? true : Boolean(f.required),
      placeholder: f.placeholder || '',
      options: Array.isArray(f.options) ? [...f.options] : [],
      order: idx,
      locked: f.key === 'name' || f.key === 'email',
    }));
}

/**
 * Dynamic registration form builder with 8 quick presets, 9 field types,
 * options management, ordering controls, and live form preview.
 */
export function FormFieldEditor({ event, onUpdated, onDirtyChange }) {
  const [fields, setFields] = useState(() => normalizeInitialFields(event));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);

  // Custom field draft creator state
  const [customLabel, setCustomLabel] = useState('');
  const [customKey, setCustomKey] = useState('');
  const [customType, setCustomType] = useState('text');
  const [customPlaceholder, setCustomPlaceholder] = useState('');
  const [customRequired, setCustomRequired] = useState(false);
  const [customOptionsText, setCustomOptionsText] = useState('Option 1, Option 2');

  // Inline option input per existing choice field
  const [newOptionByIndex, setNewOptionByIndex] = useState({});

  useEffect(() => {
    setFields(normalizeInitialFields(event));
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

  const usedKeys = useMemo(
    () => new Set(fields.map((f) => f.key)),
    [fields]
  );

  function updateFields(updater) {
    setFields((prev) =>
      updater(prev).map((f, idx) => ({ ...f, order: idx }))
    );
    setDirty(true);
    setError('');
  }

  function addPreset(preset) {
    if (usedKeys.has(preset.key)) return;
    if (fields.length >= MAX_FIELDS) {
      toast.error(`Maximum ${MAX_FIELDS} fields allowed`);
      return;
    }
    updateFields((prev) => [
      ...prev,
      {
        ...preset,
        options: [...preset.options],
        locked: false,
      },
    ]);
  }

  function handleCustomLabelChange(value) {
    setCustomLabel(value);
    setCustomKey(slugifyFieldKey(value));
  }

  function addCustomField() {
    if (fields.length >= MAX_FIELDS) {
      toast.error(`Maximum ${MAX_FIELDS} fields allowed`);
      return;
    }

    const label = customLabel.trim();
    const key = customKey.trim().toLowerCase();

    if (!label) {
      toast.error('Please enter a field label');
      return;
    }
    if (!/^[a-z0-9_]+$/.test(key)) {
      toast.error('Field key must use lowercase letters, numbers, and underscores');
      return;
    }
    if (usedKeys.has(key)) {
      toast.error(`A field with key "${key}" already exists`);
      return;
    }

    let options = [];
    if (CHOICE_TYPES.has(customType)) {
      options = Array.from(
        new Set(
          customOptionsText
            .split(',')
            .map((opt) => opt.trim())
            .filter(Boolean)
        )
      );
      if (options.length === 0) {
        toast.error(`Add at least 1 option for ${customType} fields`);
        return;
      }
    }

    updateFields((prev) => [
      ...prev,
      {
        key,
        label,
        type: customType,
        required: customRequired,
        placeholder: CHOICE_TYPES.has(customType) ? '' : customPlaceholder.trim(),
        options,
        locked: false,
      },
    ]);

    setCustomLabel('');
    setCustomKey('');
    setCustomPlaceholder('');
    setCustomRequired(false);
    setCustomOptionsText('Option 1, Option 2');
  }

  function moveField(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    updateFields((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  }

  function removeField(index) {
    const field = fields[index];
    if (field?.locked) return;
    updateFields((prev) => prev.filter((_, i) => i !== index));
  }

  function patchField(index, patch) {
    updateFields((prev) =>
      prev.map((f, i) => (i === index ? { ...f, ...patch } : f))
    );
  }

  function addOptionToField(index) {
    const raw = (newOptionByIndex[index] || '').trim();
    if (!raw) return;
    const field = fields[index];
    if (field.options.includes(raw)) {
      toast.error('Option already exists');
      return;
    }
    patchField(index, { options: [...field.options, raw] });
    setNewOptionByIndex((prev) => ({ ...prev, [index]: '' }));
  }

  function removeOptionFromField(fieldIndex, optionIndex) {
    const field = fields[fieldIndex];
    if (field.options.length <= 1) {
      toast.error('Choice fields require at least 1 option');
      return;
    }
    patchField(fieldIndex, {
      options: field.options.filter((_, idx) => idx !== optionIndex),
    });
  }

  async function handleSave() {
    if (isCancelled) return;

    for (const field of fields) {
      if (!field.label.trim()) {
        setError('Every field must have a label.');
        return;
      }
      if (CHOICE_TYPES.has(field.type) && field.options.length === 0) {
        setError(`"${field.label}" requires at least 1 option.`);
        return;
      }
    }

    try {
      setSaving(true);
      setError('');
      const payload = fields.map((f, idx) => ({
        key: f.key,
        label: f.label.trim(),
        type: f.type,
        required: f.locked ? true : Boolean(f.required),
        placeholder: f.placeholder.trim(),
        options: CHOICE_TYPES.has(f.type) ? f.options : [],
        order: idx,
        locked: Boolean(f.locked),
      }));

      const updated = await updateEventFormFields(event._id, payload);
      onUpdated(updated);
      setDirty(false);
      toast.success('Registration form saved');
    } catch (err) {
      const data = err.response?.data;
      setError(
        data?.errors?.[0]?.message ||
          data?.message ||
          'Failed to save form fields.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Registration Form Builder ({fields.length} / {MAX_FIELDS})
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Name and Email are locked and always required. Add presets or custom
            fields below.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {dirty && <Badge variant="warning">Unsaved changes</Badge>}
          <Button onClick={handleSave} loading={saving} disabled={isCancelled}>
            Save Form
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {/* Quick Presets */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900">Quick Presets</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {PRESET_FIELDS.map((preset) => {
            const added = usedKeys.has(preset.key);
            return (
              <Button
                key={preset.key}
                variant={added ? 'ghost' : 'secondary'}
                size="sm"
                disabled={isCancelled || added || fields.length >= MAX_FIELDS}
                onClick={() => addPreset(preset)}
              >
                {added ? `✓ ${preset.label}` : `+ ${preset.label}`}
              </Button>
            );
          })}
        </div>
      </section>

      {/* Main Editor + Live Preview Split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Field List + Custom Adder */}
        <div className="space-y-6 xl:col-span-7">
          <div className="space-y-3">
            {fields.map((field, idx) => (
              <div
                key={field.key}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-slate-500">
                      #{idx + 1} ({field.key})
                    </span>
                    <Badge variant="neutral">{field.type}</Badge>
                    {field.locked && <Badge variant="info">Locked</Badge>}
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isCancelled || idx === 0}
                      onClick={() => moveField(idx, -1)}
                      aria-label={`Move ${field.label} up`}
                    >
                      ↑
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isCancelled || idx === fields.length - 1}
                      onClick={() => moveField(idx, 1)}
                      aria-label={`Move ${field.label} down`}
                    >
                      ↓
                    </Button>
                    {!field.locked && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isCancelled}
                        onClick={() => removeField(idx)}
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Label"
                    disabled={isCancelled}
                    value={field.label}
                    onChange={(e) => patchField(idx, { label: e.target.value })}
                  />
                  {!CHOICE_TYPES.has(field.type) && (
                    <Input
                      label="Placeholder"
                      disabled={isCancelled}
                      value={field.placeholder}
                      onChange={(e) =>
                        patchField(idx, { placeholder: e.target.value })
                      }
                    />
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      disabled={isCancelled || field.locked}
                      checked={field.required}
                      onChange={(e) =>
                        patchField(idx, { required: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    Required field
                  </label>
                </div>

                {CHOICE_TYPES.has(field.type) && (
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <p className="mb-2 text-xs font-semibold text-slate-600">
                      Options
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {field.options.map((opt, optIdx) => (
                        <span
                          key={`${opt}-${optIdx}`}
                          className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-800"
                        >
                          {opt}
                          {!isCancelled && (
                            <button
                              type="button"
                              onClick={() => removeOptionFromField(idx, optIdx)}
                              aria-label={`Remove option ${opt}`}
                              className="text-slate-500 hover:text-rose-600"
                            >
                              &times;
                            </button>
                          )}
                        </span>
                      ))}
                    </div>

                    {!isCancelled && (
                      <div className="mt-2 flex gap-2">
                        <input
                          type="text"
                          placeholder="Add option..."
                          value={newOptionByIndex[idx] || ''}
                          onChange={(e) =>
                            setNewOptionByIndex((prev) => ({
                              ...prev,
                              [idx]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addOptionToField(idx);
                            }
                          }}
                          className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => addOptionToField(idx)}
                        >
                          Add
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Add Custom Field */}
          <section className="rounded-xl border border-dashed border-slate-300 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              Add Custom Field
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Field Label"
                placeholder="e.g. GitHub Profile"
                disabled={isCancelled}
                value={customLabel}
                onChange={(e) => handleCustomLabelChange(e.target.value)}
              />
              <Input
                label="Stable Key"
                placeholder="e.g. github_profile"
                helperText="Lowercase letters, numbers, underscores"
                disabled={isCancelled}
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value.toLowerCase())}
              />
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Field Type
                </label>
                <select
                  disabled={isCancelled}
                  value={customType}
                  onChange={(e) => setCustomType(e.target.value)}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {FIELD_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              {!CHOICE_TYPES.has(customType) ? (
                <Input
                  label="Placeholder"
                  placeholder="Optional hint..."
                  disabled={isCancelled}
                  value={customPlaceholder}
                  onChange={(e) => setCustomPlaceholder(e.target.value)}
                />
              ) : (
                <Input
                  label="Options (comma-separated)"
                  placeholder="Option A, Option B"
                  disabled={isCancelled}
                  value={customOptionsText}
                  onChange={(e) => setCustomOptionsText(e.target.value)}
                />
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  disabled={isCancelled}
                  checked={customRequired}
                  onChange={(e) => setCustomRequired(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                Required
              </label>

              <Button
                variant="secondary"
                size="sm"
                disabled={isCancelled || fields.length >= MAX_FIELDS}
                onClick={addCustomField}
              >
                + Add Custom Field
              </Button>
            </div>
          </section>
        </div>

        {/* Live Preview */}
        <aside className="xl:col-span-5">
          <div className="sticky top-20 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Live Form Preview
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              How attendees will see your registration fields.
            </p>

            <div className="mt-4 space-y-4">
              {fields.map((field) => (
                <div key={field.key}>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    {field.label || field.key}
                    {field.required && (
                      <span className="ml-0.5 text-rose-600">*</span>
                    )}
                  </label>

                  {field.type === 'textarea' && (
                    <textarea
                      readOnly
                      rows={2}
                      placeholder={field.placeholder}
                      className="block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-700"
                    />
                  )}

                  {field.type === 'select' && (
                    <select
                      disabled
                      className="block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-700"
                    >
                      <option>Select an option...</option>
                      {field.options.map((opt) => (
                        <option key={opt}>{opt}</option>
                      ))}
                    </select>
                  )}

                  {field.type === 'radio' && (
                    <div className="space-y-1.5">
                      {field.options.map((opt) => (
                        <label
                          key={opt}
                          className="flex items-center gap-2 text-sm text-slate-700"
                        >
                          <input type="radio" disabled name={`preview-${field.key}`} />
                          {opt}
                        </label>
                      ))}
                    </div>
                  )}

                  {field.type === 'checkbox' && (
                    <div className="space-y-1.5">
                      {field.options.map((opt) => (
                        <label
                          key={opt}
                          className="flex items-center gap-2 text-sm text-slate-700"
                        >
                          <input type="checkbox" disabled />
                          {opt}
                        </label>
                      ))}
                    </div>
                  )}

                  {!['textarea', 'select', 'radio', 'checkbox'].includes(
                    field.type
                  ) && (
                    <input
                      readOnly
                      type={field.type === 'phone' ? 'tel' : field.type}
                      placeholder={field.placeholder}
                      className="block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-700"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
