import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Monitor,
  Plus,
  Save,
  Smartphone,
  Ticket,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import DOMPurify from 'dompurify';
import { updateEventLandingPage } from '../../api/eventApi.js';
import { uploadImage } from '../../api/uploadApi.js';
import { validateImageFile } from '../../utils/fileValidation.js';
import { ClassicTemplate } from '../landing/ClassicTemplate.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';
import { Select } from '../ui/Select.jsx';
import { Textarea } from '../ui/Textarea.jsx';
import { Toggle } from '../ui/Toggle.jsx';

const FONT_ALLOWLIST = [
  'Inter',
  'Plus Jakarta Sans',
  'Poppins',
  'Roboto',
  'Merriweather',
  'JetBrains Mono',
];

const THEME_PRESETS = [
  {
    name: 'Materio Purple',
    primaryColor: '#9155fd',
    backgroundColor: '#ffffff',
    textColor: '#3a3541',
    fontFamily: 'Inter',
  },
  {
    name: 'Midnight Dark',
    primaryColor: '#9155fd',
    backgroundColor: '#28243d',
    textColor: '#e7e3fc',
    fontFamily: 'Inter',
  },
  {
    name: 'Ocean Summit',
    primaryColor: '#0284c7',
    backgroundColor: '#f8fafc',
    textColor: '#0f172a',
    fontFamily: 'Plus Jakarta Sans',
  },
  {
    name: 'Emerald Tech',
    primaryColor: '#059669',
    backgroundColor: '#ffffff',
    textColor: '#1f2937',
    fontFamily: 'Poppins',
  },
  {
    name: 'Editorial Warm',
    primaryColor: '#b45309',
    backgroundColor: '#fffbeb',
    textColor: '#292524',
    fontFamily: 'Merriweather',
  },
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
      primaryColor: lp.theme?.primaryColor || '#9155fd',
      backgroundColor: lp.theme?.backgroundColor || '#ffffff',
      textColor: lp.theme?.textColor || '#3a3541',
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

function BuilderPreviewTicketCard({ event }) {
  const tickets = (event.ticketCategories || []).filter((t) => t.isActive !== false);
  return (
    <div className="rounded-lg border border-border bg-surface p-5 text-text shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-card-title text-text">
          <Ticket className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Registration</span>
        </h3>
        <Badge variant="info">Live Preview</Badge>
      </div>
      <div className="mt-3 space-y-2">
        {tickets.length === 0 ? (
          <p className="rounded-md border border-dashed border-border p-3 text-caption text-text-muted">
            Configure tickets in the Tickets tab to display live passes here.
          </p>
        ) : (
          tickets.map((cat, i) => (
            <div
              key={cat._id || i}
              className="flex items-center justify-between rounded-md border border-border bg-surface-hover/60 px-3 py-2 text-caption"
            >
              <span className="font-medium text-text">{cat.name}</span>
              <span className="text-text-muted">
                {cat.remaining ?? cat.quantity} left
              </span>
            </div>
          ))
        )}
      </div>
      <div
        className="mt-4 rounded-md px-4 py-2 text-center text-body font-medium text-white"
        style={{ backgroundColor: 'var(--ev-primary)' }}
      >
        Complete Registration
      </div>
    </div>
  );
}

/**
 * Landing page builder: real-time split-screen ClassicTemplate preview, theme presets,
 * hero editor, section enable/reorder/remove, item reordering, and image uploads.
 */
export function LandingPageBuilder({ event, onUpdated, onDirtyChange }) {
  const [state, setState] = useState(() => normalizeLandingState(event));
  const [highlightInput, setHighlightInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState('');
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);

  const [showPreview, setShowPreview] = useState(true);
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [aboutPreviewMode, setAboutPreviewMode] = useState(false);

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

  const livePreviewEvent = useMemo(
    () => ({
      ...event,
      landingPage: {
        template: 'classic',
        theme: state.theme,
        hero: state.hero,
        sections: state.sections,
      },
    }),
    [event, state]
  );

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

  function applyThemePreset(preset) {
    mutate((prev) => ({
      ...prev,
      theme: {
        primaryColor: preset.primaryColor,
        backgroundColor: preset.backgroundColor,
        textColor: preset.textColor,
        fontFamily: preset.fontFamily,
      },
    }));
    toast.success(`Applied "${preset.name}" theme preset`);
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
      setError('Theme colors must be valid 6-digit hex values (e.g. #9155fd).');
      return;
    }

    for (const sec of state.sections) {
      if (!sec.title?.trim()) {
        setError(`Section "${sec.type}" must have a heading.`);
        return;
      }
      if (sec.type === 'schedule') {
        const bad = (sec.content?.items || []).find(
          (it) => !it.time?.trim() || !it.title?.trim()
        );
        if (bad) {
          setError('Every schedule item requires both a time and a session title.');
          return;
        }
      }
      if (sec.type === 'speakers') {
        const bad = (sec.content?.items || []).find((it) => !it.name?.trim());
        if (bad) {
          setError('Every speaker card requires a speaker name.');
          return;
        }
      }
      if (sec.type === 'sponsors') {
        const bad = (sec.content?.items || []).find((it) => !it.name?.trim());
        if (bad) {
          setError('Every sponsor card requires a sponsor name.');
          return;
        }
      }
      if (sec.type === 'faqs') {
        const bad = (sec.content?.items || []).find(
          (it) => !it.question?.trim() || !it.answer?.trim()
        );
        if (bad) {
          setError('Every FAQ item requires both a question and an answer.');
          return;
        }
      }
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
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-6 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-card-title text-text">Landing Page Builder</h2>
          <p className="mt-1 text-body text-text-muted">
            Customize theme presets, colors, typography, hero banner, and
            ordered sections with instant live preview.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {dirty && <Badge variant="warning">Unsaved changes</Badge>}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowPreview((p) => !p)}
          >
            {showPreview ? (
              <>
                <EyeOff className="h-4 w-4" aria-hidden="true" />
                <span>Hide Live Preview</span>
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>Show Live Preview</span>
              </>
            )}
          </Button>
          <Button onClick={handleSave} loading={saving} disabled={isCancelled}>
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Save Page</span>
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

      <div
        className={`grid grid-cols-1 gap-6 ${
          showPreview ? 'xl:grid-cols-12' : ''
        }`}
      >
        {/* Editor Column */}
        <div className={`space-y-6 ${showPreview ? 'xl:col-span-7' : ''}`}>
          {/* Theme Controls & Presets */}
          <section className="rounded-lg border border-border bg-surface p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-subhead font-semibold text-text">Theme</h3>
              {!isCancelled && (
                <div className="flex flex-wrap gap-1.5">
                  {THEME_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => applyThemePreset(preset)}
                      className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface-hover px-2.5 py-1 text-caption font-medium text-text transition-colors hover:border-primary/50"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-border"
                        style={{ backgroundColor: preset.primaryColor }}
                      />
                      <span>{preset.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                { key: 'primaryColor', label: 'Primary Color' },
                { key: 'backgroundColor', label: 'Background Color' },
                { key: 'textColor', label: 'Text Color' },
              ].map(({ key, label }) => (
                <div key={key}>
                  <label className="mb-1.5 block text-body font-medium text-text">
                    {label}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      disabled={isCancelled}
                      value={
                        HEX_REGEX.test(state.theme[key])
                          ? state.theme[key]
                          : '#3a3541'
                      }
                      onChange={(e) => updateTheme(key, e.target.value)}
                      className="h-9 w-11 shrink-0 cursor-pointer rounded-md border border-border-strong bg-surface p-0.5"
                    />
                    <input
                      type="text"
                      disabled={isCancelled}
                      value={state.theme[key]}
                      onChange={(e) => updateTheme(key, e.target.value)}
                      className="w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 font-mono text-body text-text focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
                    />
                  </div>
                </div>
              ))}

              <Select
                label="Font Family"
                disabled={isCancelled}
                value={state.theme.fontFamily}
                onChange={(e) => updateTheme('fontFamily', e.target.value)}
              >
                {FONT_ALLOWLIST.map((font) => (
                  <option key={font} value={font}>
                    {font}
                  </option>
                ))}
              </Select>
            </div>
          </section>

          {/* Hero Controls */}
          <section className="rounded-lg border border-border bg-surface p-6 shadow-card">
            <h3 className="text-subhead font-semibold text-text">Hero Section</h3>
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
                <label className="mb-1.5 block text-body font-medium text-text">
                  Highlights (up to 6 badges)
                </label>
                <div className="flex flex-wrap gap-2">
                  {state.hero.highlights.map((item, idx) => (
                    <span
                      key={`${item}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-pill bg-primary-soft px-3 py-1 text-caption font-medium text-primary"
                    >
                      {item}
                      {!isCancelled && (
                        <button
                          type="button"
                          onClick={() => removeHighlight(idx)}
                          aria-label={`Remove highlight ${item}`}
                          className="transition-colors hover:text-danger"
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
                      placeholder="e.g. Free Certificates"
                      value={highlightInput}
                      onChange={(e) => setHighlightInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addHighlight();
                        }
                      }}
                      className="flex-1 rounded-md border border-border-strong bg-surface px-3 py-1.5 text-body text-text placeholder:text-text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
                    />
                    <Button variant="secondary" size="sm" onClick={addHighlight}>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add</span>
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Sections */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-subhead font-semibold text-text">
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
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add {item.label}</span>
                    </Button>
                  ))}
                </div>
              )}
            </div>

            {state.sections.map((section, idx) => (
              <div
                key={section.type}
                className="rounded-lg border border-border bg-surface p-5 shadow-card"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <Badge variant={section.enabled ? 'success' : 'neutral'}>
                      {section.type.toUpperCase()}
                    </Badge>
                    <Toggle
                      label="Enabled"
                      disabled={isCancelled}
                      checked={section.enabled}
                      onChange={(e) =>
                        updateSection(idx, { enabled: e.target.checked })
                      }
                    />
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isCancelled || idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      aria-label={`Move ${section.title || section.type} up`}
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isCancelled || idx === state.sections.length - 1}
                      onClick={() => moveSection(idx, 1)}
                      aria-label={`Move ${section.title || section.type} down`}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isCancelled}
                      onClick={() => removeSection(idx)}
                      className="text-danger hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </Button>
                  </div>
                </div>

                <div className="mt-4 space-y-4">
                  <Input
                    label="Section Heading"
                    disabled={isCancelled}
                    value={section.title}
                    onChange={(e) =>
                      updateSection(idx, { title: e.target.value })
                    }
                  />

                  {section.type === 'about' && (
                    <div>
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <label className="text-body font-medium text-text">
                          About Content (HTML supported, sanitized on save)
                        </label>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!isCancelled && !aboutPreviewMode && (
                            <>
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
                                  className="rounded-sm border border-border bg-surface-hover px-2 py-0.5 text-caption font-medium text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                                >
                                  +{btn.label}
                                </button>
                              ))}
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setAboutPreviewMode((m) => !m)}
                            className="rounded-sm border border-primary/30 bg-primary-soft px-2 py-0.5 text-caption font-medium text-primary"
                          >
                            {aboutPreviewMode ? 'Edit HTML' : 'Format Preview'}
                          </button>
                        </div>
                      </div>
                      {aboutPreviewMode ? (
                        <div
                          className="min-h-[120px] rounded-md border border-border bg-surface-hover/60 p-3.5 text-body [&_a]:underline [&_h3]:text-subhead [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
                          dangerouslySetInnerHTML={{
                            __html: DOMPurify.sanitize(
                              section.content?.html || '<p>No HTML entered yet.</p>'
                            ),
                          }}
                        />
                      ) : (
                        <Textarea
                          rows={5}
                          disabled={isCancelled}
                          value={section.content?.html || ''}
                          onChange={(e) =>
                            updateSectionContent(idx, { html: e.target.value })
                          }
                          placeholder="<p>Share the full story, agenda highlights, and who should attend...</p>"
                          className="font-mono text-caption"
                        />
                      )}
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
                        placeholder={
                          event.venue?.mapLink || 'https://maps.google.com/...'
                        }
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
                          placeholder={
                            event.venue?.address || 'Parking or entry instructions'
                          }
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
                        placeholder={
                          event.contact?.email || 'Uses main event contact'
                        }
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

        {/* Live Split-Screen Visual Preview Column */}
        {showPreview && (
          <aside className="xl:col-span-5">
            <div className="sticky top-20 overflow-hidden rounded-lg border border-border bg-surface shadow-card">
              <div className="flex items-center justify-between border-b border-border bg-surface-hover px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Eye className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span className="text-caption font-semibold uppercase tracking-wider text-text-muted">
                    Live Landing Preview
                  </span>
                </div>
                <div className="flex items-center gap-1 rounded-md border border-border bg-surface p-0.5">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    aria-label="Desktop preview width"
                    className={`rounded-sm p-1 transition-colors ${
                      previewDevice === 'desktop'
                        ? 'bg-primary text-white'
                        : 'text-text-muted hover:text-text'
                    }`}
                  >
                    <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('mobile')}
                    aria-label="Mobile preview width"
                    className={`rounded-sm p-1 transition-colors ${
                      previewDevice === 'mobile'
                        ? 'bg-primary text-white'
                        : 'text-text-muted hover:text-text'
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="max-h-[75vh] overflow-y-auto bg-bg p-3">
                <div
                  className={`mx-auto overflow-hidden rounded-md border border-border shadow-sm ${
                    previewDevice === 'mobile' ? 'max-w-[375px]' : 'w-full'
                  }`}
                >
                  <ClassicTemplate
                    embedded
                    event={livePreviewEvent}
                    registrationSlot={
                      <BuilderPreviewTicketCard event={livePreviewEvent} />
                    }
                  />
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

function reorderItems(items, index, direction) {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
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
          className="space-y-2 rounded-md border border-border bg-surface-hover/60 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-caption text-text-muted">
              Session #{idx + 1}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled || idx === 0}
                onClick={() => onChange(reorderItems(items, idx, -1))}
                aria-label="Move session up"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled || idx === items.length - 1}
                onClick={() => onChange(reorderItems(items, idx, 1))}
                aria-label="Move session down"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                aria-label="Remove schedule item"
                className="text-danger hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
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
            <div className="sm:col-span-5">
              <Input
                label="Description"
                placeholder="Short summary..."
                disabled={disabled}
                value={item.description || ''}
                onChange={(e) => patchItem(idx, { description: e.target.value })}
              />
            </div>
          </div>
        </div>
      ))}
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={() =>
          onChange([...items, { time: '', title: '', description: '' }])
        }
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Add Schedule Item</span>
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
          className="space-y-3 rounded-md border border-border bg-surface-hover/60 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-caption text-text-muted">
              Speaker #{idx + 1}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled || idx === 0}
                onClick={() => onChange(reorderItems(items, idx, -1))}
                aria-label="Move speaker up"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled || idx === items.length - 1}
                onClick={() => onChange(reorderItems(items, idx, 1))}
                aria-label="Move speaker down"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                className="text-danger hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>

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
                  className="h-12 w-12 rounded-full border border-border object-cover"
                />
              )}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 py-1.5 text-caption font-medium text-text transition-colors hover:bg-surface-hover">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {uploadingKey === `speaker-${idx}`
                    ? 'Uploading...'
                    : item.photoUrl
                    ? 'Replace Photo'
                    : 'Upload Photo'}
                </span>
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
              {item.photoUrl && !disabled && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => patchItem(idx, { photoUrl: '' })}
                >
                  Clear Photo
                </Button>
              )}
            </div>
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
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Add Speaker</span>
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
          className="space-y-3 rounded-md border border-border bg-surface-hover/60 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-caption text-text-muted">
              Sponsor #{idx + 1}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled || idx === 0}
                onClick={() => onChange(reorderItems(items, idx, -1))}
                aria-label="Move sponsor up"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled || idx === items.length - 1}
                onClick={() => onChange(reorderItems(items, idx, 1))}
                aria-label="Move sponsor down"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                className="text-danger hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>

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
                  className="h-10 w-24 rounded-sm border border-border bg-white object-contain p-1"
                />
              )}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 py-1.5 text-caption font-medium text-text transition-colors hover:bg-surface-hover">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {uploadingKey === `sponsor-${idx}`
                    ? 'Uploading...'
                    : item.logoUrl
                    ? 'Replace Logo'
                    : 'Upload Logo'}
                </span>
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
              {item.logoUrl && !disabled && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => patchItem(idx, { logoUrl: '' })}
                >
                  Clear Logo
                </Button>
              )}
            </div>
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
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Add Sponsor</span>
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
          className="space-y-2 rounded-md border border-border bg-surface-hover/60 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-caption text-text-muted">
              FAQ #{idx + 1}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled || idx === 0}
                onClick={() => onChange(reorderItems(items, idx, -1))}
                aria-label="Move FAQ up"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled || idx === items.length - 1}
                onClick={() => onChange(reorderItems(items, idx, 1))}
                aria-label="Move FAQ down"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                className="text-danger hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>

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
        </div>
      ))}
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={() => onChange([...items, { question: '', answer: '' }])}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Add FAQ</span>
      </Button>
    </div>
  );
}
