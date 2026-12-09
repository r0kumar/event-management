import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { updateEventFormFields } from '../../api/eventApi.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Checkbox } from '../ui/Checkbox.jsx';
import { Input } from '../ui/Input.jsx';
import { Radio } from '../ui/Radio.jsx';
import { Select } from '../ui/Select.jsx';
import { Textarea } from '../ui/Textarea.jsx';

const MAX_FIELDS = 25;
const CHOICE_TYPES = new Set(['select', 'radio', 'checkbox']);
const PHONE_REGEX = /^\+?[0-9]{7,15}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

function validatePreviewValues(fields, values) {
  const errors = {};
  for (const field of fields) {
    const label = field.label || field.key;
    const raw = values[field.key];
    if (field.type === 'checkbox') {
      const list = Array.isArray(raw) ? raw : [];
      if (field.required && list.length === 0) {
        errors[field.key] = `${label} is required`;
      }
      continue;
    }
    const str = String(raw ?? '').trim();
    if (field.required && !str) {
      errors[field.key] = `${label} is required`;
      continue;
    }
    if (!str) continue;
    if (field.type === 'email' && !EMAIL_REGEX.test(str)) {
      errors[field.key] = `Enter a valid email address`;
    } else if (field.type === 'phone' && !PHONE_REGEX.test(str)) {
      errors[field.key] = `Phone must be 7-15 digits with optional +`;
    } else if (field.type === 'number' && !Number.isFinite(Number(str))) {
      errors[field.key] = `${label} must be a valid number`;
    }
  }
  return errors;
}

/**
 * Dynamic registration form builder with 8 quick presets, 9 editable field types,
 * options management & reordering, ordering controls, and an interactive test preview.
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

  // Interactive test preview state
  const [previewValues, setPreviewValues] = useState({});
  const [previewErrors, setPreviewErrors] = useState({});
  const [previewSuccess, setPreviewSuccess] = useState(false);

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

  function changeFieldType(index, nextType) {
    const current = fields[index];
    if (!current || current.locked) return;
    const nextOptions = CHOICE_TYPES.has(nextType)
      ? current.options.length > 0
        ? current.options
        : ['Option 1', 'Option 2']
      : [];
    patchField(index, {
      type: nextType,
      options: nextOptions,
      placeholder: CHOICE_TYPES.has(nextType) ? '' : current.placeholder,
    });
    setPreviewValues((prev) => {
      const next = { ...prev };
      delete next[current.key];
      return next;
    });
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

  function moveOptionInField(fieldIndex, optIndex, direction) {
    const field = fields[fieldIndex];
    const target = optIndex + direction;
    if (target < 0 || target >= field.options.length) return;
    const next = [...field.options];
    const [moved] = next.splice(optIndex, 1);
    next.splice(target, 0, moved);
    patchField(fieldIndex, { options: next });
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

  function setPreviewAnswer(key, val) {
    setPreviewValues((prev) => ({ ...prev, [key]: val }));
    setPreviewSuccess(false);
    setPreviewErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }

  function togglePreviewCheckbox(key, opt) {
    const current = Array.isArray(previewValues[key]) ? previewValues[key] : [];
    const next = current.includes(opt)
      ? current.filter((item) => item !== opt)
      : [...current, opt];
    setPreviewAnswer(key, next);
  }

  function handleTestPreviewValidation() {
    const errs = validatePreviewValues(fields, previewValues);
    setPreviewErrors(errs);
    setPreviewSuccess(Object.keys(errs).length === 0);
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
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-6 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-card-title text-text">
            Registration Form Builder ({fields.length} / {MAX_FIELDS})
          </h2>
          <p className="mt-1 text-body text-text-muted">
            Name and Email are locked and always required. Customize types,
            labels, options, and test interactively on the right.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {dirty && <Badge variant="warning">Unsaved changes</Badge>}
          <Button onClick={handleSave} loading={saving} disabled={isCancelled}>
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Save Form</span>
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-body text-danger"
        >
          {error}
        </div>
      )}

      {/* Quick Presets */}
      <section className="rounded-lg border border-border bg-surface p-5 shadow-card">
        <h3 className="text-subhead font-semibold text-text">Quick Presets</h3>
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
                {added ? (
                  <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                ) : (
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{preset.label}</span>
              </Button>
            );
          })}
        </div>
      </section>

      {/* Main Editor + Interactive Preview Split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Field List + Custom Adder */}
        <div className="space-y-6 xl:col-span-7">
          <div className="space-y-3">
            {fields.map((field, idx) => (
              <div
                key={field.key}
                className="rounded-lg border border-border bg-surface p-4 shadow-card"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-caption text-text-muted">
                      #{idx + 1} ({field.key})
                    </span>
                    <Badge variant="neutral">{field.type}</Badge>
                    {field.locked && (
                      <Badge variant="info">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>Locked</span>
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isCancelled || idx === 0}
                      onClick={() => moveField(idx, -1)}
                      aria-label={`Move ${field.label} up`}
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isCancelled || idx === fields.length - 1}
                      onClick={() => moveField(idx, 1)}
                      aria-label={`Move ${field.label} down`}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    {!field.locked && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isCancelled}
                        onClick={() => removeField(idx)}
                        className="text-danger hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </Button>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    label="Label"
                    disabled={isCancelled}
                    value={field.label}
                    onChange={(e) => patchField(idx, { label: e.target.value })}
                  />
                  <Select
                    label="Type"
                    disabled={isCancelled || field.locked}
                    value={field.type}
                    onChange={(e) => changeFieldType(idx, e.target.value)}
                  >
                    {FIELD_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </Select>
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
                  <Checkbox
                    label="Required field"
                    disabled={isCancelled || field.locked}
                    checked={field.required}
                    onChange={(e) =>
                      patchField(idx, { required: e.target.checked })
                    }
                  />
                </div>

                {CHOICE_TYPES.has(field.type) && (
                  <div className="mt-3 border-t border-border pt-3">
                    <p className="mb-2 text-caption font-semibold text-text-muted">
                      Options ({field.options.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {field.options.map((opt, optIdx) => (
                        <span
                          key={`${opt}-${optIdx}`}
                          className="inline-flex items-center gap-1 rounded-pill border border-border bg-surface-hover px-2.5 py-1 text-caption text-text"
                        >
                          {!isCancelled && optIdx > 0 && (
                            <button
                              type="button"
                              onClick={() => moveOptionInField(idx, optIdx, -1)}
                              aria-label={`Move ${opt} left`}
                              className="text-text-muted hover:text-primary"
                            >
                              <ArrowUp className="h-3 w-3 -rotate-90" aria-hidden="true" />
                            </button>
                          )}
                          <span>{opt}</span>
                          {!isCancelled && optIdx < field.options.length - 1 && (
                            <button
                              type="button"
                              onClick={() => moveOptionInField(idx, optIdx, 1)}
                              aria-label={`Move ${opt} right`}
                              className="text-text-muted hover:text-primary"
                            >
                              <ArrowDown className="h-3 w-3 -rotate-90" aria-hidden="true" />
                            </button>
                          )}
                          {!isCancelled && (
                            <button
                              type="button"
                              onClick={() => removeOptionFromField(idx, optIdx)}
                              aria-label={`Remove option ${opt}`}
                              className="ml-0.5 text-text-muted transition-colors hover:text-danger"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>

                    {!isCancelled && (
                      <div className="mt-2.5 flex gap-2">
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
                          className="flex-1 rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-caption text-text placeholder:text-text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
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
          <section className="rounded-lg border border-dashed border-border-strong bg-surface p-5 shadow-card">
            <h3 className="text-subhead font-semibold text-text">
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
              <Select
                label="Field Type"
                disabled={isCancelled}
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
              >
                {FIELD_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>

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
              <Checkbox
                label="Required"
                disabled={isCancelled}
                checked={customRequired}
                onChange={(e) => setCustomRequired(e.target.checked)}
              />

              <Button
                variant="secondary"
                size="sm"
                disabled={isCancelled || fields.length >= MAX_FIELDS}
                onClick={addCustomField}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Custom Field</span>
              </Button>
            </div>
          </section>
        </div>

        {/* Interactive Test Form Preview */}
        <aside className="xl:col-span-5">
          <div className="sticky top-20 rounded-lg border border-border bg-surface p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-caption font-semibold uppercase tracking-wider text-text-muted">
                  Interactive Form Preview
                </h3>
                <p className="mt-0.5 text-caption text-text-muted">
                  Try filling fields and test validation behavior live.
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPreviewValues({});
                  setPreviewErrors({});
                  setPreviewSuccess(false);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            </div>

            {previewSuccess && (
              <div className="mt-3 flex items-center gap-2 rounded-md border border-success/35 bg-success-soft px-3 py-2 text-caption font-medium text-success">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>All form fields passed validation!</span>
              </div>
            )}

            <div className="mt-4 space-y-4">
              {fields.map((field) => {
                const err = previewErrors[field.key];
                return (
                  <div key={field.key}>
                    {field.type === 'textarea' && (
                      <Textarea
                        label={field.label || field.key}
                        required={field.required}
                        rows={2}
                        placeholder={field.placeholder}
                        value={previewValues[field.key] ?? ''}
                        error={err}
                        onChange={(e) =>
                          setPreviewAnswer(field.key, e.target.value)
                        }
                      />
                    )}

                    {field.type === 'select' && (
                      <Select
                        label={field.label || field.key}
                        required={field.required}
                        value={previewValues[field.key] ?? ''}
                        error={err}
                        onChange={(e) =>
                          setPreviewAnswer(field.key, e.target.value)
                        }
                      >
                        <option value="">Select an option...</option>
                        {field.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </Select>
                    )}

                    {field.type === 'radio' && (
                      <div>
                        <p className="mb-1.5 text-body font-medium text-text">
                          {field.label || field.key}
                          {field.required && (
                            <span className="ml-0.5 text-danger">*</span>
                          )}
                        </p>
                        <div className="space-y-1.5 rounded-md border border-border bg-surface-hover/40 p-2.5">
                          {field.options.map((opt) => (
                            <Radio
                              key={opt}
                              name={`preview-${field.key}`}
                              checked={previewValues[field.key] === opt}
                              onChange={() => setPreviewAnswer(field.key, opt)}
                              label={opt}
                            />
                          ))}
                        </div>
                        {err && (
                          <p className="mt-1 text-caption text-danger">{err}</p>
                        )}
                      </div>
                    )}

                    {field.type === 'checkbox' && (
                      <div>
                        <p className="mb-1.5 text-body font-medium text-text">
                          {field.label || field.key}
                          {field.required && (
                            <span className="ml-0.5 text-danger">*</span>
                          )}
                        </p>
                        <div className="space-y-1.5 rounded-md border border-border bg-surface-hover/40 p-2.5">
                          {field.options.map((opt) => {
                            const selected = Array.isArray(
                              previewValues[field.key]
                            )
                              ? previewValues[field.key]
                              : [];
                            return (
                              <Checkbox
                                key={opt}
                                checked={selected.includes(opt)}
                                onChange={() =>
                                  togglePreviewCheckbox(field.key, opt)
                                }
                                label={opt}
                              />
                            );
                          })}
                        </div>
                        {err && (
                          <p className="mt-1 text-caption text-danger">{err}</p>
                        )}
                      </div>
                    )}

                    {!['textarea', 'select', 'radio', 'checkbox'].includes(
                      field.type
                    ) && (
                      <Input
                        label={field.label || field.key}
                        required={field.required}
                        type={field.type === 'phone' ? 'tel' : field.type}
                        placeholder={field.placeholder}
                        value={previewValues[field.key] ?? ''}
                        error={err}
                        onChange={(e) =>
                          setPreviewAnswer(field.key, e.target.value)
                        }
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-5 border-t border-border pt-4">
              <Button
                variant="secondary"
                className="w-full"
                onClick={handleTestPreviewValidation}
              >
                Test Form Validation
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
