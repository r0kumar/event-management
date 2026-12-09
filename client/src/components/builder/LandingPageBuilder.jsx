import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { updateEventLandingPage } from '../../api/eventApi.js';
import { uploadImage } from '../../api/uploadApi.js';
import { validateImageFile } from '../../utils/fileValidation.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';

const FONT_ALLOWLIST = [
  'Inter',
  'Plus Jakarta Sans',
  'Poppins',
  'Roboto',
  'Merriweather',
  'JetBrains Mono',
];

const SECTION_CATALOG = [
  { type: 'about', label: 'About', defaultTitle: 'About This Event', defaultContent: { html: '' } },
  { type: 'schedule', label: 'Schedule', defaultTitle: 'Schedule', defaultContent: { items: [] } },
  { type: 'speakers', label: 'Speakers', defaultTitle: 'Speakers', defaultContent: { items: [] } },
  { type: 'sponsors', label: 'Sponsors', defaultTitle: 'Sponsors', defaultContent: { items: [] } },
  { type: 'venue', label: 'Venue', defaultTitle: 'Venue & Location', defaultContent: {} },
  { type: 'faqs', label: 'FAQs', defaultTitle: 'FAQs', defaultContent: { items: [] } },
  { type: 'contact', label: 'Contact', defaultTitle: 'Contact', defaultContent: {} },
];

const HEX_REGEX = /^#[0-9a-f]{6}$/i;

function normalizeLandingState(event) {
  const lp = event.landingPage || {};
  const sections = [...(lp.sections || [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((s, idx) => ({
      type: s.type,
      title: s.title || s.type,
      enabled: Boolean(s.enabled),
      order: idx,
      content: structuredClone(s.content || {}),
    }));

  return {
    template: 'classic',
    theme: {
      primaryColor: lp.theme?.primaryColor || '#4f46e5',
      backgroundColor: lp.theme?.backgroundColor || '#ffffff',
      textColor: lp.theme?.textColor || '#0f172a',
      fontFamily: lp.theme?.fontFamily || 'Inter',
    },
    hero: {
      heading: lp.hero?.heading ?? event.name ?? '',
      subheading: lp.hero?.subheading || '',
      highlights: Array.isArray(lp.hero?.highlights) ? [...lp.hero.highlights] : [],
    },
    sections,
  };
}

/**
 * Landing page builder: hero, theme controls, section enable/order/remove,
 * per-type section editors, and image uploads via POST /api/uploads.
 */
export function LandingPageBuilder({ event, onUpdated, onDirtyChange }) {
  const [state, setState] = useState(() => normalizeLandingState(event));
  const [highlightInput, setHighlightInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState('');
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setState(normalizeLandingState(event));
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

  const missingSectionTypes = useMemo(() => {
    const present = new Set(state.sections.map((s) => s.type));
    return SECTION_CATALOG.filter((item) => !present.has(item.type));
  }, [state.sections]);

  function mutate(updater) {
    setState((prev) => updater(prev));
    setDirty(true);
    setError('');
  }

  function updateTheme(key, value) {
    mutate((prev) => ({
      ...prev,
      theme: { ...prev.theme, [key]: value },
    }));
  }

  function updateHero(key, value) {
    mutate((prev) => ({
      ...prev,
      hero: { ...prev.hero, [key]: value },
    }));
  }

  function addHighlight() {
    const val = highlightInput.trim();
    if (!val) return;
    if (state.hero.highlights.length >= 6) {
      toast.error('At most 6 hero highlights allowed');
      return;
    }
    updateHero('highlights', [...state.hero.highlights, val]);
    setHighlightInput('');
  }

  function removeHighlight(idx) {
    updateHero(
      'highlights',
      state.hero.highlights.filter((_, i) => i !== idx)
    );
  }

  function updateSection(idx, patch) {
    mutate((prev) => ({
      ...prev,
      sections: prev.sections.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  }

  function updateSectionContent(idx, nextContent) {
    updateSection(idx, { content: nextContent });
  }

  function moveSection(idx, direction) {
    const target = idx + direction;
    if (target < 0 || target >= state.sections.length) return;
    mutate((prev) => {
      const next = [...prev.sections];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return {
        ...prev,
        sections: next.map((s, order) => ({ ...s, order })),
      };
    });
  }

  function removeSection(idx) {
    mutate((prev) => ({
      ...prev,
      sections: prev.sections
        .filter((_, i) => i !== idx)
        .map((s, order) => ({ ...s, order })),
    }));
  }

  function addSection(catalogItem) {
    mutate((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          type: catalogItem.type,
          title: catalogItem.defaultTitle,
          enabled: true,
          order: prev.sections.length,
          content: structuredClone(catalogItem.defaultContent),
        },
      ],
    }));
  }

  async function handleAssetUpload(file, uploadKey, onSuccessUrl) {
    const validationErr = validateImageFile(file);
    if (validationErr) {
      toast.error(validationErr);
      return;
    }

    try {
      setUploadingKey(uploadKey);
      const url = await uploadImage(file);
      onSuccessUrl(url);
      toast.success('Image uploaded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Image upload failed');
    } finally {
      setUploadingKey('');
    }
  }

  async function handleSave() {
    if (isCancelled) return;

    if (
      !HEX_REGEX.test(state.theme.primaryColor) ||
      !HEX_REGEX.test(state.theme.backgroundColor) ||
      !HEX_REGEX.test(state.theme.textColor)
    ) {
      setError('Theme colors must be valid 6-digit hex values (e.g. #4f46e5).');
      return;
    }

    try {
      setSaving(true);
      setError('');
      const payload = {
        template: 'classic',
        theme: state.theme,
        hero: state.hero,
        sections: state.sections.map((s, order) => ({
          type: s.type,
          title: s.title.trim() || s.type,
          enabled: Boolean(s.enabled),
          order,
          content: s.content || {},
        })),
      };

      const updated = await updateEventLandingPage(event._id, payload);
      onUpdated(updated);
      setDirty(false);
      toast.success('Landing page saved');
    } catch (err) {
      const data = err.response?.data;
      setError(
        data?.errors?.[0]?.message ||
          data?.message ||
          'Failed to save landing page.'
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
            Landing Page Builder
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Customize theme colors, typography, hero banner text, and ordered
            page sections.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {dirty && <Badge variant="warning">Unsaved changes</Badge>}
          <Button onClick={handleSave} loading={saving} disabled={isCancelled}>
            Save Page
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

      {/* Theme Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900">Theme</h3>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { key: 'primaryColor', label: 'Primary Color' },
            { key: 'backgroundColor', label: 'Background Color' },
            { key: 'textColor', label: 'Text Color' },
          ].map(({ key, label }) => (
            <div key={key}>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {label}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  disabled={isCancelled}
                  value={
                    HEX_REGEX.test(state.theme[key])
                      ? state.theme[key]
                      : '#000000'
                  }
                  onChange={(e) => updateTheme(key, e.target.value)}
                  className="h-9 w-11 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                />
                <input
                  type="text"
                  disabled={isCancelled}
                  value={state.theme[key]}
                  onChange={(e) => updateTheme(key, e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-sm"
                />
              </div>
            </div>
          ))}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Font Family
            </label>
            <select
              disabled={isCancelled}
              value={state.theme.fontFamily}
              onChange={(e) => updateTheme('fontFamily', e.target.value)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {FONT_ALLOWLIST.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Theme Preview Swatch */}
        <div
          className="mt-4 rounded-lg border border-slate-200 p-4"
          style={{
            backgroundColor: state.theme.backgroundColor,
            color: state.theme.textColor,
            fontFamily: state.theme.fontFamily,
          }}
        >
          <p className="text-sm font-semibold">
            Theme Preview: {state.hero.heading || event.name}
          </p>
          <span
            className="mt-2 inline-block rounded-md px-3 py-1 text-xs font-medium text-white"
            style={{ backgroundColor: state.theme.primaryColor }}
          >
            Register Button Accent
          </span>
        </div>
      </section>

      {/* Hero Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900">Hero Section</h3>
        <div className="mt-4 space-y-4">
          <Input
            label="Hero Heading"
            placeholder={event.name}
            disabled={isCancelled}
            value={state.hero.heading}
            onChange={(e) => updateHero('heading', e.target.value)}
          />
          <Input
            label="Subheading"
            placeholder="One concise tagline summarizing your event..."
            disabled={isCancelled}
            value={state.hero.subheading}
            onChange={(e) => updateHero('subheading', e.target.value)}
          />

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Highlights (up to 6 badges)
            </label>
            <div className="flex flex-wrap gap-2">
              {state.hero.highlights.map((item, idx) => (
                <span
                  key={`${item}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-800"
                >
                  {item}
                  {!isCancelled && (
                    <button
                      type="button"
                      onClick={() => removeHighlight(idx)}
                      className="hover:text-rose-600"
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
                  placeholder="e.g. Free Certificates"
                  value={highlightInput}
                  onChange={(e) => setHighlightInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addHighlight();
                    }
                  }}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <Button variant="secondary" size="sm" onClick={addHighlight}>
                  Add
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Sections */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-900">
            Page Sections ({state.sections.length})
          </h3>
          {missingSectionTypes.length > 0 && !isCancelled && (
            <div className="flex flex-wrap gap-2">
              {missingSectionTypes.map((item) => (
                <Button
                  key={item.type}
                  variant="secondary"
                  size="sm"
                  onClick={() => addSection(item)}
                >
                  + Add {item.label}
                </Button>
              ))}
            </div>
          )}
        </div>

        {state.sections.map((section, idx) => (
          <div
            key={section.type}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant={section.enabled ? 'success' : 'neutral'}>
                  {section.type.toUpperCase()}
                </Badge>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    disabled={isCancelled}
                    checked={section.enabled}
                    onChange={(e) =>
                      updateSection(idx, { enabled: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  Enabled
                </label>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isCancelled || idx === 0}
                  onClick={() => moveSection(idx, -1)}
                >
                  ↑
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isCancelled || idx === state.sections.length - 1}
                  onClick={() => moveSection(idx, 1)}
                >
                  ↓
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isCancelled}
                  onClick={() => removeSection(idx)}
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  Remove
                </Button>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <Input
                label="Section Heading"
                disabled={isCancelled}
                value={section.title}
                onChange={(e) => updateSection(idx, { title: e.target.value })}
              />

              {/* Per-type editors */}
              {section.type === 'about' && (
                <div>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-sm font-medium text-slate-700">
                      About Content (HTML supported, sanitized on save)
                    </label>
                    {!isCancelled && (
                      <div className="flex flex-wrap gap-1">
                        {[
                          { label: 'Bold', snippet: '<strong>text</strong>' },
                          { label: 'Heading', snippet: '<h3>Subheading</h3>' },
                          {
                            label: 'List',
                            snippet: '<ul><li>Point 1</li><li>Point 2</li></ul>',
                          },
                          {
                            label: 'Link',
                            snippet: '<a href="https://example.com">Link</a>',
                          },
                        ].map((btn) => (
                          <button
                            key={btn.label}
                            type="button"
                            onClick={() =>
                              updateSectionContent(idx, {
                                html: `${section.content?.html || ''}${
                                  section.content?.html ? '\n' : ''
                                }${btn.snippet}`,
                              })
                            }
                            className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700 hover:bg-slate-100"
                          >
                            +{btn.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <textarea
                    rows={5}
                    disabled={isCancelled}
                    value={section.content?.html || ''}
                    onChange={(e) =>
                      updateSectionContent(idx, { html: e.target.value })
                    }
                    placeholder="<p>Share the full story, agenda highlights, and who should attend...</p>"
                    className="block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                  />
                </div>
              )}

              {section.type === 'schedule' && (
                <ScheduleEditor
                  items={section.content?.items || []}
                  disabled={isCancelled}
                  onChange={(items) => updateSectionContent(idx, { items })}
                />
              )}

              {section.type === 'speakers' && (
                <SpeakersEditor
                  items={section.content?.items || []}
                  disabled={isCancelled}
                  uploadingKey={uploadingKey}
                  onUpload={(file, itemIdx, onUrl) =>
                    handleAssetUpload(file, `speaker-${itemIdx}`, onUrl)
                  }
                  onChange={(items) => updateSectionContent(idx, { items })}
                />
              )}

              {section.type === 'sponsors' && (
                <SponsorsEditor
                  items={section.content?.items || []}
                  disabled={isCancelled}
                  uploadingKey={uploadingKey}
                  onUpload={(file, itemIdx, onUrl) =>
                    handleAssetUpload(file, `sponsor-${itemIdx}`, onUrl)
                  }
                  onChange={(items) => updateSectionContent(idx, { items })}
                />
              )}

              {section.type === 'faqs' && (
                <FaqsEditor
                  items={section.content?.items || []}
                  disabled={isCancelled}
                  onChange={(items) => updateSectionContent(idx, { items })}
                />
              )}

              {section.type === 'venue' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Override Venue Name (optional)"
                    placeholder={event.venue?.name || 'Uses main event venue'}
                    disabled={isCancelled}
                    value={section.content?.venueName || ''}
                    onChange={(e) =>
                      updateSectionContent(idx, {
                        ...section.content,
                        venueName: e.target.value,
                      })
                    }
                  />
                  <Input
                    label="Override Map Link (optional)"
                    type="url"
                    placeholder={event.venue?.mapLink || 'https://maps.google.com/...'}
                    disabled={isCancelled}
                    value={section.content?.mapLink || ''}
                    onChange={(e) =>
                      updateSectionContent(idx, {
                        ...section.content,
                        mapLink: e.target.value,
                      })
                    }
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="Override Address / Directions Note (optional)"
                      placeholder={event.venue?.address || 'Parking or entry instructions'}
                      disabled={isCancelled}
                      value={section.content?.note || ''}
                      onChange={(e) =>
                        updateSectionContent(idx, {
                          ...section.content,
                          note: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              )}

              {section.type === 'contact' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Override Contact Email (optional)"
                    type="email"
                    placeholder={event.contact?.email || 'Uses main event contact'}
                    disabled={isCancelled}
                    value={section.content?.email || ''}
                    onChange={(e) =>
                      updateSectionContent(idx, {
                        ...section.content,
                        email: e.target.value,
                      })
                    }
                  />
                  <Input
                    label="Override Contact Phone (optional)"
                    placeholder={event.contact?.phone || '+919876543210'}
                    disabled={isCancelled}
                    value={section.content?.phone || ''}
                    onChange={(e) =>
                      updateSectionContent(idx, {
                        ...section.content,
                        phone: e.target.value,
                      })
                    }
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="Support Note (optional)"
                      placeholder="Available 9 AM - 6 PM IST"
                      disabled={isCancelled}
                      value={section.content?.note || ''}
                      onChange={(e) =>
                        updateSectionContent(idx, {
                          ...section.content,
                          note: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

function ScheduleEditor({ items, disabled, onChange }) {
  function patchItem(idx, patch) {
    onChange(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  return (
    <div className="space-y-3">
      {items.map((item, idx) => (
        <div
          key={idx}
          className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-12"
        >
          <div className="sm:col-span-3">
            <Input
              label="Time"
              placeholder="10:00 AM"
              disabled={disabled}
              value={item.time || ''}
              onChange={(e) => patchItem(idx, { time: e.target.value })}
            />
          </div>
          <div className="sm:col-span-4">
            <Input
              label="Title"
              placeholder="Opening Keynote"
              disabled={disabled}
              value={item.title || ''}
              onChange={(e) => patchItem(idx, { title: e.target.value })}
            />
          </div>
          <div className="sm:col-span-4">
            <Input
              label="Description"
              placeholder="Short summary..."
              disabled={disabled}
              value={item.description || ''}
              onChange={(e) => patchItem(idx, { description: e.target.value })}
            />
          </div>
          <div className="flex items-end sm:col-span-1">
            <Button
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              className="text-rose-600"
            >
              &times;
            </Button>
          </div>
        </div>
      ))}
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={() => onChange([...items, { time: '', title: '', description: '' }])}
      >
        + Add Schedule Item
      </Button>
    </div>
  );
}

function SpeakersEditor({ items, disabled, uploadingKey, onUpload, onChange }) {
  function patchItem(idx, patch) {
    onChange(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  return (
    <div className="space-y-3">
      {items.map((item, idx) => (
        <div
          key={idx}
          className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Speaker Name"
              disabled={disabled}
              value={item.name || ''}
              onChange={(e) => patchItem(idx, { name: e.target.value })}
            />
            <Input
              label="Role / Company"
              disabled={disabled}
              value={item.role || ''}
              onChange={(e) => patchItem(idx, { role: e.target.value })}
            />
          </div>
          <Input
            label="Bio"
            as="textarea"
            rows={2}
            disabled={disabled}
            value={item.bio || ''}
            onChange={(e) => patchItem(idx, { bio: e.target.value })}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {item.photoUrl && (
                <img
                  src={item.photoUrl}
                  alt={item.name || 'Speaker'}
                  className="h-12 w-12 rounded-full border border-slate-200 object-cover"
                />
              )}
              <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                {uploadingKey === `speaker-${idx}`
                  ? 'Uploading...'
                  : item.photoUrl
                  ? 'Replace Photo'
                  : 'Upload Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={disabled || uploadingKey === `speaker-${idx}`}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      onUpload(file, idx, (url) =>
                        patchItem(idx, { photoUrl: url })
                      );
                    }
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
            </div>
            <Button
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              className="text-rose-600"
            >
              Remove Speaker
            </Button>
          </div>
        </div>
      ))}
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={() =>
          onChange([...items, { name: '', role: '', bio: '', photoUrl: '' }])
        }
      >
        + Add Speaker
      </Button>
    </div>
  );
}

function SponsorsEditor({ items, disabled, uploadingKey, onUpload, onChange }) {
  function patchItem(idx, patch) {
    onChange(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  return (
    <div className="space-y-3">
      {items.map((item, idx) => (
        <div
          key={idx}
          className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Sponsor Name"
              disabled={disabled}
              value={item.name || ''}
              onChange={(e) => patchItem(idx, { name: e.target.value })}
            />
            <Input
              label="Website Link (optional)"
              type="url"
              placeholder="https://sponsor.example.com"
              disabled={disabled}
              value={item.link || ''}
              onChange={(e) => patchItem(idx, { link: e.target.value })}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {item.logoUrl && (
                <img
                  src={item.logoUrl}
                  alt={item.name || 'Sponsor'}
                  className="h-10 w-24 rounded border border-slate-200 bg-white object-contain p-1"
                />
              )}
              <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                {uploadingKey === `sponsor-${idx}`
                  ? 'Uploading...'
                  : item.logoUrl
                  ? 'Replace Logo'
                  : 'Upload Logo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={disabled || uploadingKey === `sponsor-${idx}`}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      onUpload(file, idx, (url) =>
                        patchItem(idx, { logoUrl: url })
                      );
                    }
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
            </div>
            <Button
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              className="text-rose-600"
            >
              Remove Sponsor
            </Button>
          </div>
        </div>
      ))}
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={() =>
          onChange([...items, { name: '', logoUrl: '', link: '' }])
        }
      >
        + Add Sponsor
      </Button>
    </div>
  );
}

function FaqsEditor({ items, disabled, onChange }) {
  function patchItem(idx, patch) {
    onChange(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  return (
    <div className="space-y-3">
      {items.map((item, idx) => (
        <div
          key={idx}
          className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
        >
          <Input
            label="Question"
            disabled={disabled}
            value={item.question || ''}
            onChange={(e) => patchItem(idx, { question: e.target.value })}
          />
          <Input
            label="Answer"
            as="textarea"
            rows={2}
            disabled={disabled}
            value={item.answer || ''}
            onChange={(e) => patchItem(idx, { answer: e.target.value })}
          />
          <div className="flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              className="text-rose-600"
            >
              Remove FAQ
            </Button>
          </div>
        </div>
      ))}
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={() => onChange([...items, { question: '', answer: '' }])}
      >
        + Add FAQ
      </Button>
    </div>
  );
}
