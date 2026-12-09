# Materio-Inspired Design System (`docs/design/design-system.md`)

Extracted from the 3 uploaded Figma screenshots (`media_1796805170955_8bf369bf.jpg`, `media_1796805177383_026627eb.jpg`, `media_1796805310390_6279f5c7.jpg`).

---

## 1. Color Palette

All colors are defined via CSS custom properties in `client/src/index.css` and mapped to semantic Tailwind utilities in `client/tailwind.config.js` (no hardcoded hex values inside JSX components).

| Token | Light Mode Value | Dark Mode Value | Usage |
| --- | --- | --- | --- |
| `--color-primary` | `#9155FD` | `#9155FD` | Primary CTA buttons, active focus rings, progress fills, primary icon tiles |
| `--color-primary-hover` | `#804BDF` | `#804BDF` | Hover/active state for primary buttons |
| `--color-primary-light` | `#C6A7FE` | `#C6A7FE` | Gradient start on active sidebar pill (`linear-gradient(98deg, #C6A7FE, #9155FD 94%)`) |
| `--color-primary-soft` | `rgba(145, 85, 253, 0.12)` | `rgba(145, 85, 253, 0.16)` | Soft primary pill badges, tinted icon backgrounds, active subtle highlights |
| `--color-secondary` | `#8A8D93` | `#8A8D93` | Secondary text, neutral badges (`Meetup`), secondary icon tones |
| `--color-secondary-soft` | `rgba(138, 141, 147, 0.12)` | `rgba(138, 141, 147, 0.16)` | Neutral pill backgrounds |
| `--color-accent` (Info) | `#16B1FF` | `#16B1FF` | Info badges, secondary stat icon accents |
| `--color-accent-soft` | `rgba(22, 177, 255, 0.12)` | `rgba(22, 177, 255, 0.16)` | Info badge background |
| `--color-bg` | `#F4F5FA` | `#28243D` | App page canvas background |
| `--color-surface` | `#FFFFFF` | `#312D4B` | Cards, sidebar, top bar, modals, drawers, inputs |
| `--color-surface-hover` | `#F9FAFC` | `#3D3759` | Table row hover, dropdown/search item hover (`DarkSide > Quick Switch` state) |
| `--color-border` | `rgba(58, 53, 65, 0.12)` | `rgba(231, 227, 252, 0.12)` | Card borders, input outlines, table dividers, sidebar section rules |
| `--color-text` | `rgba(58, 53, 65, 0.87)` | `rgba(231, 227, 252, 0.87)` | Primary headings, body copy, table cells |
| `--color-text-muted` | `rgba(58, 53, 65, 0.60)` | `rgba(231, 227, 252, 0.68)` | Subheadings, captions, timestamps, placeholders, inactive nav labels |
| `--color-success` | `#56CA00` | `#56CA00` | Published/Confirmed status, positive metrics, avatar online dot |
| `--color-success-soft` | `rgba(86, 202, 0, 0.12)` | `rgba(86, 202, 0, 0.16)` | Success pill badges (`Meditation` pill style) |
| `--color-warning` | `#FFB400` | `#FFB400` | Draft/Closed warnings, amber stat icon tiles, notification counters |
| `--color-warning-soft` | `rgba(255, 180, 0, 0.12)` | `rgba(255, 180, 0, 0.16)` | Warning pill badges |
| `--color-danger` | `#FF4C51` | `#FF4C51` | Cancelled/Sold-out states, negative deltas, destructive buttons, validation errors |
| `--color-danger-soft` | `rgba(255, 76, 81, 0.12)` | `rgba(255, 76, 81, 0.16)` | Danger pill badges and error alert surfaces |

---

## 2. Typography

- **Primary Sans Font:** `Inter` (loaded via Google Fonts; fallback `system-ui, -apple-system, sans-serif`).
- **Monospace Font:** `JetBrains Mono` (loaded via Google Fonts for Registration IDs, slugs, and HTML/code helpers).
- **Scale & Weights:**
  - **KPI / Stat Display:** `1.5rem` (`24px`), `line-height: 1.33`, `font-weight: 600`, `letter-spacing: -0.02em`, `tabular-nums`.
  - **Page Title (`h1`):** `1.375rem`–`1.5rem` (`22px`–`24px`), `line-height: 1.33`, `font-weight: 600`.
  - **Card / Section Title (`h2`):** `1.0625rem`–`1.125rem` (`17px`–`18px`), `line-height: 1.4`, `font-weight: 500`–`600`.
  - **Subheading / List Title (`h3`):** `0.9375rem` (`15px`), `line-height: 1.45`, `font-weight: 500`–`600`.
  - **Body:** `0.875rem` (`14px`), `line-height: 1.5`, `font-weight: 400`.
  - **Caption / Meta:** `0.75rem` (`12px`), `line-height: 1.4`, `font-weight: 400`.
  - **Sidebar Section Divider Label:** `0.75rem` (`12px`), uppercase, `letter-spacing: 0.06em`, `font-weight: 500`.
  - **Button Text:** `0.875rem` (`14px`) / `0.75rem` (`12px` sm), `font-weight: 500`, crisp tracking.

---

## 3. Spacing, Layout, Radius & Shadows

- **Shell Structure:**
  - Collapsible Left Sidebar (`260px` / `16.25rem` wide on desktop `lg+`; slide-over drawer `< lg`).
  - Sticky Top Utility Bar (`64px` / `4rem` height, transparent/blurred canvas-aligned bar with mobile menu toggle, quick search trigger, theme toggle, and org avatar with online status dot + sign out).
  - Main Content Container: `max-w-7xl` (`1280px`–`1440px`) with `16px` (`px-4`) mobile and `24px` (`px-6`) desktop gutters.
- **Grid & Card Rhythm:** `24px` (`gap-6`) dashboard grid, `20px`–`24px` (`p-5` / `p-6`) card padding.
- **Border Radius:**
  - `sm` (`4px` / `0.25rem`): small checkboxes, micro-bars.
  - `md` (`6px` / `0.375rem`): buttons, inputs, selects, icon tiles, list highlights.
  - `lg` (`8px` / `0.5rem`): cards, modals, tables, popovers (matching Materio's crisp `6px`–`8px` card geometry).
  - `xl` (`12px` / `0.75rem`): public hero banner media frames.
  - `pill` (`9999px`): badges, avatars, and right-rounded active sidebar items (`rounded-r-full`).
- **Shadows:**
  - `--shadow-card`: `0 2px 10px 0 rgba(58, 53, 65, 0.10)` (light) / `0 2px 10px 0 rgba(19, 17, 32, 0.35)` (dark).
  - `--shadow-popover`: `0 10px 25px -5px rgba(58, 53, 65, 0.18)`.
  - `--shadow-primary`: `0 4px 8px -4px rgba(145, 85, 253, 0.42)`.
  - `--shadow-nav-active`: `0 4px 8px -4px rgba(145, 85, 253, 0.48)`.

---

## 4. Component Styles

- **Buttons (`Button.jsx`):**
  - `primary`: `#9155FD` fill, white text, `--shadow-primary`, hover `#804BDF`, `rounded-md`.
  - `secondary`: `1px solid var(--color-border)` (or primary outlined look), `--color-surface` fill, `--color-text`, hover `--color-surface-hover`.
  - `danger`: `#FF4C51` fill, white text, hover darkened `#E04347`.
  - `ghost`: transparent fill, `--color-text-muted`, hover `--color-surface-hover`.
  - Disabled: `opacity-50 cursor-not-allowed`. Loading: inline `lucide-react` `Loader2` spin icon + disabled state.
- **Form Controls (`Input`, `Textarea`, `Select`, `Checkbox`, `Radio`, `Toggle`):**
  - Outlined `1px solid var(--color-border)` on `--color-surface`, `rounded-md`, `py-2 px-3`, focus ring `2px solid var(--color-primary-soft)` + `border-primary`, error state `border-danger` + `text-danger` alert message.
  - Custom/styled `Checkbox`, `Radio`, and `Toggle` using `--color-primary` checked accent.
- **Stat Cards (`StatCard.jsx`):**
  - Surface card with `--shadow-card`, `rounded-lg`, `p-5`, featuring a `40px` (`h-10 w-10`) `rounded-md` tinted or solid semantic icon tile (`primary`, `success`, `warning`, `info`) alongside muted caption + semibold `24px` metric.
- **Cards, Tables & Tabs:**
  - Cards: `--color-surface`, `rounded-lg`, `--shadow-card`, hairline `border-border`.
  - Tables: clean uppercase `12px` header row (`bg-surface-hover`), hairline `border-border` row dividers, hover highlight `--color-surface-hover`.
  - Tabs: bottom hairline border with `2px solid var(--color-primary)` active tab underline + `text-primary` + `lucide-react` tab icon.
- **Badges (`Badge.jsx`):** Soft tinted pill badges (`primary`, `neutral`, `success`, `warning`, `danger`, `info`) with `12px` medium text (`rounded-full px-2.5 py-0.5`).
- **Modals & Drawers (`Modal.jsx`, `Drawer.jsx`):** `--color-surface` elevated panels with `--shadow-popover`, dark dimmed backdrop (`bg-slate-950/50 backdrop-blur-sm`), `lucide-react` `X` close button, Escape-key close.
- **Empty States & Toasts:** Centered dashed `border-border` `--color-surface` card with tinted circular icon container; toasts styled via CSS variables (`--color-surface`, `--color-text`, `--color-border`).

---

## 5. Layout Pattern & Responsive Behavior

- **Organizer Workspace Shell:**
  - **Desktop (`1280px`):** Fixed `260px` left sidebar (`MATERIO`-style EventHub brand header, uppercase `MANAGEMENT` section header, `Dashboard`, `My Events`, `Create Event` links with right-rounded purple gradient active pill) + top utility bar (theme toggle, org profile chip with green online dot, logout) + main content container.
  - **Tablet (`768px`) & Mobile (`375px`):** Sidebar collapses into a slide-over left drawer triggered by a hamburger icon in the top utility bar; multi-column stat grids (`grid-cols-1 sm:grid-cols-3`) and tables collapse to stacked cards (`md:hidden`) with full-width action buttons.
- **Auth & Public Flows:** Centered surface cards without sidebar on `/login` and `/signup`; full-bleed themed `ClassicTemplate` without organizer sidebar on `/events/:eventId/preview`, `/event/:slug`, and `/registrations/:registrationId`.

---

## 6. Assumptions, Ambiguities & Extension to Unpictured Screens

### What Was Guessed
- **Brand Name & Wordmark:** Kept `EventHub` with a purple gradient `E` badge matching Materio's `M` icon mark style.
- **Iconography:** Replaced all inline SVGs and ASCII arrows (`↑`, `↓`, `&times;`) with `lucide-react` icons across the UI.
- **Font:** Used `Inter` (Materio's Figma standard font) + `JetBrains Mono` for codes/slugs.

### Ambiguity Flagged
- **Light vs. Dark Default:** Screenshot 1 is split 50/50 Light & Dark, Screenshot 2 is Dark (`#28243D`), and Screenshot 3 is Light (`#F4F5FA`). Both palettes are captured cleanly in the token table above.

### App Screens Without Direct Screenshots (How Style Extends)
1. **Login & Signup (`/login`, `/signup`):** Centered `--color-surface` card (`rounded-lg`, `--shadow-card`) on `--color-bg`, brand logo mark header, outlined inputs, full-width primary gradient/purple button, soft primary-tinted Demo Credentials card.
2. **My Events (`/events`) & Create Event Wizard (`/events/new`):** Top filter pill tabs (`primary` active pill) + search input, 3-col event card grid with status `Badge`s, 3-step horizontal Materio stepper (`primary` active step, `success` completed check step).
3. **Manage Event (`Overview`, `Participants`, `TicketEditor`, `FormFieldEditor`, `LandingPageBuilder`):** Shared header card with `primary` underline tabs; `Overview` uses Materio stat icon tiles + primary progress bars; `Participants` uses clean filter bar, Materio table (`1280px`), stacked mobile cards (`375px`), and right slide-over `Drawer`; builders reuse `Input`, `Select`, `Toggle`, `Checkbox`, `Button`, and surface cards.
4. **Public Landing Page (`ClassicTemplate` + 7 sections + `RegistrationForm` + `ConfirmationPage` + `404`):** Preserves `event.landingPage.theme` CSS variables (`--ev-primary`, `--ev-bg`, `--ev-text`, `--ev-font`) while adopting Materio card radius (`8px`), soft shadows, spacing, and typography scale, with `#9155FD`, `#FFFFFF`, `#3A3541`, and `Inter` as the default landing theme values.
