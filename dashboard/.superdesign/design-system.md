# Auris dashboard design system

The Auris dashboard is a local-network administration console for running and reviewing
navigation tests. Its user is a researcher who is setting up a session, reading system state,
or recovering from an error while a participant may be waiting. That context sets the tone:
quiet, legible, honest, and quick to recover.

The visual language is a **calm measuring instrument**. It borrows the vocabulary of the
hardware it administers (an azimuth dial, tick marks, tabular numbers, a single beam accent)
without becoming a sci-fi console. Serif type carries the product's voice; sans type carries
the interface; mono type carries data and environment facts.

## Principles

1. **Calm before expressive.** One accent, used only where the system is measuring or focused.
2. **State is the content.** Every surface ships its default, loading, empty, error, and
   session states; none is a blank region.
3. **Honest surfaces.** No control without a function and no navigation item without a route.
4. **Legible at arm's length.** High contrast, 16px inputs, 40px controls at fine pointer
   and 44px coarse-pointer targets, no colour-only meaning.
5. **Light shell, dark stage.** The dashboard is a light instrument surface. Future Three.js
   visualisations are dark stages embedded inside it, so the shell never competes with them.

## Theme

The dashboard ships **one light shell**. The `/pointer` visualisation stage is the designed
dark region inside it: a contained measuring stage on a light page, not a dark theme. A
page-level dark mode is not designed or implemented; the token layer is theme-ready if it is
added later. The justification is the working context: an administrator reads forms, counts,
and error text in a lit room, and the dark stage is reserved for inspecting the hardware model.

`color-scheme: light` is set on the root. The stage palette lives in the same token layer under
`--stage-*` names and is scoped to the stage and its readout swatches; it is not a dark mode.
Do not add a dark stylesheet until dark screens are designed in `dashboard/.superdesign/` as
well.

## Colour

Warm-neutral, low-chroma surfaces with a green-black ink and one amber "beam" accent. The
accent is a signal, not a brand wash: it appears on the focus ring, the beam point, and small
live indicators only. Primary actions are ink, not amber.

| Token | Value | Role |
| --- | --- | --- |
| `--bg` | `#F2F4F1` | Page background, app shell |
| `--surface` | `#FBFCFA` | Cards, inputs, raised panels |
| `--surface-sunken` | `#E7EBE6` | Wells, disabled controls, skeleton base |
| `--text` | `#141A17` | Primary text, primary button fill |
| `--text-muted` | `#4E5A53` | Secondary text, hints, support copy |
| `--text-subtle` | `#667169` | Meta, placeholder, disabled text |
| `--border` | `#D5DBD5` | Decorative hairlines, dividers |
| `--border-strong` | `#7C8880` | Control boundaries, input borders |
| `--action` | `#141A17` | Primary button background |
| `--action-hover` | `#2A352F` | Primary button hover |
| `--action-active` | `#0A0F0C` | Primary button pressed |
| `--on-action` | `#FBFCFA` | Text and icons on the primary button |
| `--accent` | `#9C5800` | Focus ring, active beam, accent text |
| `--accent-bright` | `#C77A10` | Beam point on dark or ink surfaces |
| `--accent-tint` | `#F8EEDC` | Reserved accent wash |
| `--danger` | `#A02A1E` | Error borders and marks |
| `--danger-text` | `#8A2117` | Error text on tint or surface |
| `--danger-tint` | `#FBEAE7` | Error alert background |
| `--danger-border` | `#E0B0A8` | Error alert border |
| `--success` | `#1C6647` | Success marks |
| `--success-text` | `#175A3E` | Success text |
| `--success-tint` | `#E7F2EB` | Success alert background |
| `--success-border` | `#A9CDB9` | Success alert border |
| `--info` | `#2A5878` | Info marks |
| `--info-text` | `#234C68` | Info text |
| `--info-tint` | `#E8F0F5` | Info alert background |
| `--info-border` | `#AECADD` | Info alert border |
| `--focus` | `#9C5800` | Focus ring (3px) |

Measured contrast (WCAG 2.x relative luminance):

| Pair | Ratio | Use |
| --- | --- | --- |
| `--text` on `--bg` | 15.96:1 | Body and headings |
| `--text` on `--surface` | 17.15:1 | Card and input text |
| `--text-muted` on `--surface` | 7.01:1 | Hints, lede, meta |
| `--text-muted` on `--bg` | 6.52:1 | Support copy on the page |
| `--text-subtle` on `--surface` | 4.94:1 | Smallest meta only |
| `--accent` on `--bg` | 4.98:1 | Accent text and focus ring |
| `--accent` on `--surface` | 5.36:1 | Accent text on cards |
| `--danger-text` on `--danger-tint` | 7.80:1 | Error alert text |
| `--success-text` on `--success-tint` | 7.12:1 | Success alert text |
| `--info-text` on `--info-tint` | 7.90:1 | Info alert text |
| `--border-strong` on `--surface` | 3.59:1 | Input boundary (non-text) |
| `--on-action` on `--action` | 17.15:1 | Primary button label |
| `--accent-bright` on `--action` | 5.23:1 | Beam point on ink |

Colour rules:

- Never encode a state in colour alone. Errors carry an icon and text; success carries a
  check and text; focus is also a visible ring shape.
- `--border` is decorative. Anything that communicates a control boundary (input, button
  outline, toggle) uses `--border-strong` or stronger.
- Alert backgrounds are always paired with their matching text and border tokens.
- Do not use `--accent` as a large fill or as the primary button colour.

### Dark stage sub-palette (`/pointer`)

`--stage-*` tokens are the contained dark stage inside the light shell. They are used only
inside the pointer stage and for the 10px explanatory swatches in the model readout; the
readout card, header and footer stay on the light tokens. `--stage-beam` is the ToF beam
illustration and the stage control focus ring; `--stage-tof` marks the back-side ToF zone and
`--stage-front` the front-side zone, always paired with text labels or line styles, never
colour alone.

| Token | Value | Role |
| --- | --- | --- |
| `--stage-bg` | `#0E1412` | Stage canvas, preset group well |
| `--stage-panel` | `#161F1B` | Stage bar, pressed preset, loading skeleton bars |
| `--stage-border` | `#5E6E64` | Pressed preset inset ring, module outlines |
| `--stage-line` | `#2E3A34` | Stage hairlines, bar and caption dividers, badge outline |
| `--stage-grid` | `#1B2521` | Decorative stage dot grid |
| `--stage-text` | `#E9EDE8` | Stage titles, pressed preset label |
| `--stage-muted` | `#A9B4AC` | Stage body copy, caption, default preset, illustration labels |
| `--stage-board` | `#1D2722` | Pointer board face |
| `--stage-board-edge` | `#55655B` | Board thickness, dimension marks, connector shading, readout board swatch ring |
| `--stage-module` | `#2B3630` | Sensor, ESP32 and button module bodies |
| `--stage-beam` | `#E8A94C` | Amber ToF beam cone, beam labels, spinner, stage focus ring, fallback markers, readout beam swatch |
| `--stage-tof` | `#7FB0CC` | Back-side ToF zone outline, ghost and readout ToF swatch |
| `--stage-tof-zone` | `#14232B` | Back-side ToF zone fill |
| `--stage-front` | `#C08475` | Front-side zone outline/label and readout sensor swatch |
| `--stage-front-zone` | `#261B18` | Front-side zone fill |

Measured contrast on the stage (WCAG 2.x relative luminance):

| Pair | Ratio | Use |
| --- | --- | --- |
| `--stage-text` on `--stage-bg` | 15.74:1 | Stage body and state titles |
| `--stage-text` on `--stage-panel` | 14.24:1 | Pressed preset label, stage bar |
| `--stage-text` on `--stage-board` | 12.99:1 | Illustration label on the board |
| `--stage-muted` on `--stage-bg` | 8.70:1 | Caption, default preset |
| `--stage-muted` on `--stage-panel` | 7.87:1 | Supporting copy in state panels |
| `--stage-muted` on `--stage-board` | 7.18:1 | Illustration labels on the board |
| `--stage-beam` on `--stage-bg` | 9.06:1 | Spinner, fallback list markers, focus ring |
| `--stage-beam` on `--stage-panel` | 8.20:1 | Focus ring against the stage bar |
| `--stage-beam` on `--stage-board` | 7.48:1 | Beam illustration |
| `--stage-beam` on `--stage-tof-zone` | 7.82:1 | Beam labels and cone over the back zone |
| `--stage-tof` on `--stage-bg` | 7.97:1 | Back-side label and ghost outline |
| `--stage-tof` on `--stage-panel` | 7.21:1 | Back-side label on state panels |
| `--stage-tof` on `--stage-tof-zone` | 6.88:1 | ToF outlines and fill labels |
| `--stage-tof` on `--stage-board` | 6.58:1 | Back-side ghost on the board |
| `--stage-front` on `--stage-bg` | 6.03:1 | Front-side label |
| `--stage-front` on `--stage-panel` | 5.46:1 | Front-side accent on state panels |
| `--stage-front` on `--stage-front-zone` | 5.43:1 | Front-side zone labels |
| `--stage-front` on `--stage-board` | 4.98:1 | Front-side zone on the board |
| `--stage-border` on `--stage-bg` / `--stage-panel` / `--stage-board` | 3.45 / 3.12 / 2.85:1 | Non-text boundary: the pressed preset inset ring clears 3:1 on the stage and bar; board module outlines are illustration, not controls |
| `--stage-board-edge` on `--stage-bg` / `--stage-board` | 3.01 / 2.49:1 | Illustration edges only; not a control boundary |
| `--stage-line` on `--stage-panel` / `--stage-grid` on `--stage-bg` / `--stage-module` on `--stage-board` | 1.42 / 1.18 / 1.23:1 | Decorative dividers, dot grid and illustration separation only |

Stage colour rules:

- Never use the stage tokens as light-shell surfaces. The model readout stays `--surface`
  with `--text` / `--text-muted`; only its 10px swatches sample the stage palette.
- A pressed preset changes background, label colour and a 1px inset `--stage-border` ring
  together with `aria-pressed="true"`; disabled presets use native `disabled` and 0.55
  opacity. State is never carried by colour alone.
- Stage preset focus is `3px solid var(--stage-beam)` with `1px` offset (9.06:1 on the stage,
  8.20:1 on the bar). The light-surface `--focus` ring is not used inside the stage.
- Illustration zones and the amber cone are redundant with labels and line style; on mobile
  the SVG labels hide but the stage's text description and readout retain the names.
- `--stage-tof` and `--stage-front` are illustration and swatch colours; do not reuse them
  as light-theme status colours. `--stage-beam` is the only stage accent carrying focus and
  attention.

## Typography

Local and system stacks only. No font is fetched from the network.

```css
--font-sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
--font-serif: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, ui-serif, serif;
--font-mono: ui-monospace, "SFMono-Regular", "Cascadia Mono", "Roboto Mono", Menlo, Consolas, monospace;
```

| Token | Size | Role |
| --- | --- | --- |
| `--text-xs` | 0.75rem / 12px | Mono meta, footer facts |
| `--text-sm` | 0.875rem / 14px | Labels, hints, buttons, alert text |
| `--text-base` | 1rem / 16px | Body, inputs (never smaller in a field) |
| `--text-md` | 1.125rem / 18px | Lede, large support copy |
| `--text-lg` | 1.375rem / 22px | Wordmark, card and gate titles |
| `--text-xl` | 1.75rem / 28px | Empty-state title |
| `--text-2xl` | 2.25rem / 36px | Mobile page title |
| `--text-3xl` | 3rem / 48px | Desktop display |

| Token | Value | Role |
| --- | --- | --- |
| `--leading-tight` | 1.1 | Display and page titles |
| `--leading-snug` | 1.3 | Card titles, empty titles |
| `--leading-ui` | 1.4 | Buttons, inputs, alert text |
| `--leading-normal` | 1.55 | Body and support copy |
| `--weight-regular` | 400 | Serif voice, body |
| `--weight-medium` | 500 | Labels, buttons |
| `--weight-semibold` | 600 | Alert titles, emphasis |
| `--tracking-tight` | -0.01em | Serif display and wordmark |
| `--tracking-normal` | 0 | Everything else |
| `--tracking-wide` | 0.04em | Mono environment facts only |
| `--measure` | 66ch | Long-form reading width |

Type rules:

- Serif is for the wordmark, display headlines, card titles, gate titles, and empty-state
  titles. Never set a form label, button, or alert in serif.
- Sans is the interface: labels, controls, body, alerts.
- Mono is data and environment: footer facts, session counts, state labels in the design
  source. Use `font-variant-numeric: tabular-nums` wherever numbers can change.
- Sentence case everywhere. No all-caps labels, no letter-spaced eyebrows.
- Line length stays under `--measure`; support copy stays under 52ch.
- Text resize to 200% must reflow without horizontal scroll. Since spacing is in rem, the
  layout grows with the text.

## Spacing and sizing

A 4px base scale, written in rem so it tracks the user's text size. The number in the token
name is the intended pixel value at a 16px root.

| Token | Value | Token | Value |
| --- | --- | --- | --- |
| `--spacing-4` | 0.25rem | `--spacing-32` | 2rem |
| `--spacing-8` | 0.5rem | `--spacing-40` | 2.5rem |
| `--spacing-12` | 0.75rem | `--spacing-48` | 3rem |
| `--spacing-16` | 1rem | `--spacing-64` | 4rem |
| `--spacing-20` | 1.25rem | `--spacing-80` | 5rem |
| `--spacing-24` | 1.5rem | `--spacing-96` | 6rem |

Sizing and shape tokens:

| Token | Value | Role |
| --- | --- | --- |
| `--control-height` | 2.5rem | Buttons, inputs and toggle at fine pointer (40px); `pointer: coarse` raises it to 2.75rem (44px) |
| `--control-height-lg` | 2.75rem | Larger control height (44px), matches coarse-pointer height |
| `--target-min` | 2.75rem | Coarse-pointer and standalone icon target floor (44px) |
| `--icon-sm` | 1rem | Inline icon in text and errors |
| `--icon-md` | 1.25rem | Default icon |
| `--icon-lg` | 1.5rem | Standalone icon |
| `--icon-stroke` | 1.5 | Icon stroke width |
| `--border-width` | 1px | Hairline and control border |
| `--ring-width` | 3px | Focus ring |
| `--ring-offset` | 2px | Focus ring offset |
| `--radius-xs` | 2px | Marks, skeleton bars |
| `--radius-control` | 6px | Buttons, inputs, alerts |
| `--radius-card` | 10px | Cards, gates |
| `--radius-pill` | 999px | Dots and status marks |

Spacing rules:

- Form fields stack with `--spacing-20`; label to input is `--spacing-8`; input to hint or
  error is `--spacing-8`.
- Card padding is `--spacing-32` on desktop and `--spacing-24` on mobile.
- Page gutters use `--gutter` (`clamp(1rem, 4vw, 2.5rem)`), never a fixed local value.
- Icon to label gap is `--spacing-8`; alert icon to body is `--spacing-12`.

## Elevation

| Token | Value | Use |
| --- | --- | --- |
| `--shadow-card` | `0 1px 0 rgba(20,26,23,.04), 0 12px 32px -24px rgba(20,26,23,.28)` | Login card, gate |
| `--shadow-raised` | `0 2px 6px -4px rgba(20,26,23,.16), 0 24px 48px -28px rgba(20,26,23,.32)` | Reserved for popovers |

Depth in this interface comes mostly from borders and surface changes. Shadows are a whisper,
not a material. Do not add a shadow to alerts, headers, or the empty state.

## Motion

| Token | Value | Use |
| --- | --- | --- |
| `--duration-instant` | 80ms | Press feedback, tab underline |
| `--duration-fast` | 140ms | Hover, focus, alert appearance |
| `--duration-base` | 220ms | Panel or state replacement |
| `--duration-slow` | 360ms | Rare, large transitions |
| `--ease-standard` | `cubic-bezier(.2,0,0,1)` | Default |
| `--ease-enter` | `cubic-bezier(.16,1,.3,1)` | New content arriving |
| `--ease-exit` | `cubic-bezier(.4,0,1,1)` | Content leaving (shorter) |
| `--stagger-step` | 40ms | Short cascades only |

Motion rules:

- Motion explains a change; it never delays input or reading. No entrance animation on the
  sign-in form or the dashboard shell.
- Interactive feedback is immediate: background and border changes at `--duration-fast`.
- State replacement (alert appearing, skeleton to content) fades at `--duration-base`.
- Exits are shorter than entrances.
- Do not animate keyboard-driven or high-frequency actions.
- `prefers-reduced-motion: reduce` collapses all duration tokens to `0.01ms`, removes
  transforms and shimmer, and keeps opacity changes. The spinner stops rotating and the
  pending text ("Signing in…") carries the state.
- The pointer stage has no entrance animation or looping beam. Preset hover/active feedback
  changes background, border and colour at `--duration-fast`; view switches replace the
  visible view immediately, without a slide or zoom. Loading uses the shared spinner rule;
  under reduced motion it stops and "Preparing the pointer model…" carries the state.

## Iconography

- Inline SVG only, drawn from the design file's sprite. `currentColor` for stroke and fill.
- Stroke width 1.5, round caps and joins, 20×20 viewBox for UI icons.
- Sizes: `--icon-sm` inside text and error lines, `--icon-md` by default, `--icon-lg` for
  standalone marks.
- Decorative icons are `aria-hidden="true"` and `focusable="false"`. An icon-only control
  needs an accessible name (`aria-label`) and follows the control-height target: 40×40px at
  fine pointer, 44×44px under `pointer: coarse` (see Focus, targets, and accessibility).
- Match stroke weight to adjacent text weight (500); never mix filled and outlined icons in
  one surface.

## Focus, targets, and accessibility

- Focus: `outline: var(--ring-width) solid var(--focus); outline-offset: var(--ring-offset);`
  on `:focus-visible` only. On error fields the ring may use `--danger`.
- Target size: base controls (buttons, inputs, password toggle) use
  `--control-height` 2.5rem (40px) at fine pointer. Under
  `@media (pointer: coarse)` `--control-height` becomes 2.75rem (44px), matching
  `--control-height-lg` and `--target-min`. `--target-min` (44px) is the coarse-pointer
  and standalone icon-control floor; it is not the fine-pointer control height. The
  40×40px password toggle at fine pointer exceeds the WCAG 2.5.8 AA minimum target size
  of 24×24 CSS px, but does not meet 44×44px; 44×44px is the project target for touch
  (coarse pointer) and standalone icon controls. Raising fine-pointer controls to 44px
  everywhere would require a `--control-height` token change in the tokens, HTML design
  source, FigCraft file and frontend in lockstep, and is not done here.
- Every control has a persistent visible label. Placeholders are never labels.
- Errors: field-level text is tied with `aria-describedby`; form-level errors use
  `role="alert"`. Move focus to the error summary after a failed submit.
- Loading: `aria-busy="true"` on the submitting form or button; the label changes to
  "Signing in…"; do not rely on the spinner alone.
- The password toggle is a `button` with `aria-pressed` and an accessible name that changes
  between "Show password" and "Hide password".
- Reflow: usable at 320px width and at 200% text zoom; no horizontal scrolling; long error
  text wraps; the header never clips the sign-out control.
- **Pointer stage (`/pointer`).** Focus order: header `Dashboard` → `Front` → `Back` → `Top`
  → `Reset view` → (`Unavailable` only) `Try again`. Loading and Unavailable presets are
  disabled and skipped. Presets use `--control-height` (40px fine pointer, 44px coarse) and
  sit in a labelled `role="group"`; `Front`, `Back` and `Top` toggle with `aria-pressed`,
  while `Reset view` is an action without `aria-pressed`. Focus is a 3px `--stage-beam`
  ring with 1px offset. The route starts in Loading, sets `aria-busy="true"` on the stage,
  renders the viewport as `role="status"` and keeps spinner/skeleton bars `aria-hidden`;
  the caption reads "Starting the 3D view". Initial load does not move focus. The
  Unavailable fallback is a `role="alert"` region labelled by its heading, announcing the
  failure and the five facts; `Try again` retries renderer initialisation in place. After
  a successful retry focus moves to the stage heading (`Pointer model`, `tabindex="-1"`);
  after a repeated failure the state stays Unavailable and focus moves to `Try again`. In
  Ready, the canvas is `role="img"` with a per-view accessible name (`Pointer model, Front
  view` etc.) and `aria-describedby` pointing at the current view description; the figure
  is described by the short summary. Illustration labels are a decorative `aria-hidden`
  overlay positioned by projection (`--label-x`/`--label-y` plus chosen `--label-dx`/
  `--label-dy` nudges), kept inside safe viewport padding with collision avoidance and
  hidden when they fit nowhere or on mobile (desktop only), while the per-view
  description, caption and always-visible `Model notes` readout carry every fact, so the 3D
  view has a non-3D equivalent and no fact is locked in the canvas. The HTML design
  source's static SVG carries the same descriptions as `title`/`desc`. A lost WebGL context
  hides the canvas and shows Unavailable.
- Contrast pairs are listed in the colour tables; any new pair must be measured before use.

## Layout and breakpoints

Mobile-first. Breakpoints are values for media queries; CSS custom properties cannot be used
in media conditions, so they are documented, not exported.

| Name | Width | Change |
| --- | --- | --- |
| base | 320–479px | Single column; 16px gutter; mobile header; controls 44px on coarse pointers |
| `sm` | 480px | Same structure; wider support copy |
| `md` | 720px | Home header shows the wordmark descriptor; footer returns to one row |
| `lg` | 1024px | Sign-in becomes two columns (identity + form); content max 1120px |
| `xl` | 1280px | Layout caps at `--layout-max`; gutters reach 40px |

Layout tokens:

```css
--layout-max: 70rem;      /* 1120px content */
--gutter: clamp(1rem, 4vw, 2.5rem);
--header-height: 4rem;
--form-max: 25rem;        /* 400px sign-in form */
```

- The authenticated shell is `min-height: 100dvh` in production: header, flexible main,
  footer. Within the main column every state is content-sized, so a shorter error or gate
  state reflows the footer upward. The design frame uses a shorter minimum height to expose
  that reflow.
- Safe areas: page shells use `padding-inline: max(var(--gutter), env(safe-area-inset-left))`
  and the footer adds `env(safe-area-inset-bottom)` on touch devices.
- The sign-in page is a single column below 1024px; the azimuth dial is decorative and is
  removed on mobile so the form stays above the fold.
- **Pointer view (`/pointer`).** The two-column layout (`minmax(0, 1.55fr) minmax(17rem,
  0.8fr)`, 24px gap, `align-items: start`) switches to one column at or below `md`
  (720px / 45rem container): stage then readout with a 16px gap. The mobile stage keeps the
  title/badge bar and wraps the preset group; the viewport floor drops to 13rem with 12px
  padding, illustration labels are hidden (descriptions remain), and fallback padding
  drops to 16px. The readout keeps 24px padding and loses its shadow. At 320px both
  columns fill the 16px-gutter width, presets wrap inside the stage bar and the SVG scales
  to 100% of the viewport without horizontal scroll. At `lg` and `xl` the columns sit in
  the 1120px measure; the readout is 346px wide with 24px padding. The stage viewport has
  a content floor (`min-height: clamp(15rem, 34vw, 21rem)`) so Loading and Unavailable do
  not collapse the stage; mobile Unavailable grows past the floor to fit its facts, moving
  the footer down. On desktop the (constant, ≈848px with the current copy) readout column
  is taller than the stage in every state, so the page height stays driven by the readout
  rather than by a fixed state height (the Unavailable stage grows a few pixels as the
  longer facts wrap past the 336px floor).

## Component rules

Each rule names the implementation component and the shape of its CSS Module.

### Button (`Button.tsx` / `Button.module.css`)

- Anatomy: optional leading icon, label, optional trailing icon, optional spinner.
- Variants: `.primary` (ink fill), `.secondary` (surface + strong border), `.quiet` (text
  only), `.block` (full width).
- States: default, hover, focus-visible, active, disabled, loading (`aria-busy`).
- Height `--control-height` (2.5rem / 40px at fine pointer; 2.75rem / 44px under
  `pointer: coarse`), radius `--radius-control`, horizontal padding `--spacing-16`,
  gap `--spacing-8`, label 14px/500.
- Loading keeps the button's width (set `min-width` from the default label) so the layout does
  not jump. Disabled uses the sunken surface and subtle text.
- Primary hover/active never apply while disabled.

### TextField (`TextField.tsx` / `TextField.module.css`)

- Anatomy: `label`, `input`, optional hint, optional error, optional password toggle.
- States: default, hover, focus, filled, invalid (`aria-invalid="true"`), disabled.
- Input height `--control-height` (2.5rem / 40px at fine pointer, raised to 2.75rem / 44px
  under `pointer: coarse`), 16px text, radius `--radius-control`, border `--border-strong`.
- Hint and error occupy the same slot: an error replaces the hint, never stacks below it.
- Error text is 14px `--danger-text` with a 16px alert icon.
- The password toggle is an icon button sized by `--control-height` inside the field's
  trailing edge (40×40px at fine pointer, 44×44px on coarse pointers); the input gets
  trailing padding so text never runs under it.

### Alert (`Alert.tsx` / `Alert.module.css`)

- Anatomy: icon, body, optional title, text, optional action.
- Variants: `.danger`, `.success`, `.info`, and `.panel` (larger padding for a page-level
  state).
- `role="alert"` for errors; `role="status"` for success and info.
- Tinted background, matching border, matching text token, radius `--radius-control`.
- No dismiss control: alerts clear when the underlying state changes.

### EmptyState (`EmptyState.tsx` / `EmptyState.module.css`)

- Anatomy: decorative dial mark, serif title, support copy.
- One layout, two arrangements: mark beside the copy on desktop, stacked on mobile.
- No invented primary action. If a real action exists it is passed as a child.
- The title is a sentence about the data ("No test sessions yet"), and the body says what
  will appear there. Never blame the user for an empty dataset.

### SessionGate (`SessionGate.tsx` / `SessionGate.module.css`)

- Anatomy: clock mark, serif title, support copy, one primary action to sign in.
- Bordered surface panel, max 26rem, radius `--radius-card`, `--shadow-card`.
- It replaces the page content; the shell header stays visible but its sign-out control
  becomes the same route to sign in.

### LoginCard (`LoginCard.tsx` / `LoginCard.module.css`)

- Anatomy: title, support line, form, fields, alert slot, submit.
- Surface card: `--surface`, 1px `--border`, `--radius-card`, `--spacing-32` padding,
  `--shadow-card`; mobile drops the shadow and uses 24px padding.
- The alert slot sits above the submit so it is read before the retry action.
- One submit. No "remember me" until the backend supports a persistent session.

### AppHeader (`AppHeader.tsx` / `AppHeader.module.css`)

- Anatomy: wordmark, descriptor, header actions.
- Props: `variant?: "home" | "pointer"` (defaults to `"home"`), `signedIn?: boolean`,
  `onSignOut?: () => void`.
- Home (`variant="home"` or omitted): a quiet `Pointer view` link with the pointer icon
  (`href="/pointer"`) precedes the quiet session action — `Sign out` with the sign-out icon
  when `signedIn === true`, otherwise a quiet `Sign in` link to `/login` with the sign-out
  icon (session ended). Pointer (`variant="pointer"`): one quiet `Dashboard` link to `/`
  with the left-arrow icon. Actions carry visible text labels and use `--control-height`;
  the header wraps actions on narrow screens.
- The descriptor is hidden below 720px. Height `--header-height`, bottom border, page
  background.

### AppFooter (`AppFooter.tsx` / `AppFooter.module.css`)

- Anatomy: two mono environment facts, "Auris dashboard" and "Local network only".
- Stacked column below 720px (`md`) with `--spacing-4` gap; one row from 720px up.
- Top border only, `--spacing-16` block padding, `--gutter` inline padding; bottom padding
  respects `env(safe-area-inset-bottom)`. Not interactive.

### Icon (`Icon.tsx` / `Icon.module.css`)

- One inline SVG component with a `name` prop (`alert`, `check`, `info`, `eye`, `eyeOff`,
  `signOut`, `clock`, `pointer`, `arrowLeft`, `dial`, `dialEmpty`) and a `size` prop (`sm`,
  `md` default, `lg`, `xl`, `fill`); the SVG is always `aria-hidden="true"`.
- Sizes map to `--icon-sm`, `--icon-md`, `--icon-lg`, `--spacing-40` (40px) and `fill`
  (100% width of the parent, used for the login dial). Stroke is `currentColor`.

### AppShell (`src/layouts/AppShell.tsx` / `AppShell.module.css`)

- Anatomy: header, `main`, footer.
- Main caps at `--layout-max`, uses `--gutter`, and grows to fill the viewport.
- Footer is mono 12px with environment facts: product name and "Local network only".

### Spinner (`Spinner.tsx` / `Spinner.module.css`) and Skeleton (`Skeleton.tsx` / `Skeleton.module.css`)

- Spinner: 1em, 2px, `currentColor`, 800ms linear rotation; static at reduced motion.
- Skeleton: sunken base with a 1.4s shimmer; static at reduced motion; always `aria-hidden`
  with a visually hidden status text nearby.

### PointerStage (`PointerStage.tsx` / `PointerStage.module.css`)

- Anatomy: page head (serif title "Pointer view" + lede) above a two-column
  `.pointer-layout` grid: `PointerStage` (`section`, labelled by "Pointer model") and
  `ModelReadout` (`aside`). The grid is `minmax(0, 1.55fr) minmax(17rem, 0.8fr)` with a
  24px gap and `align-items: start` on desktop, and one column with a 16px gap at or below
  720px (`@container auris (max-width: 45rem)` in the HTML design source; media queries in
  the product). Main column uses the shared `--layout-max` measure and `--gutter`.
- The stage is a rounded dark surface (`--stage-bg`, 1px `--stage-line`, radius
  `--radius-card`, overflow hidden). The stage bar is `--stage-panel` with a bottom
  `--stage-line` divider and 12×16px padding; it holds the "Pointer model" heading (14px
  600 `--stage-text`), the "Provisional" mono badge (11px, 1px `--stage-line` outline,
  pill radius, `--stage-muted`) and the preset group (`div`, `role="group"`,
  `aria-label="View preset"`).
- Presets: four `StagePreset` buttons in order `Front`, `Back`, `Top`, `Reset view`; Front
  is pressed by default. The group is a flex-wrap row with a 2px gap, 3px padding, 1px
  `--stage-line` border, radius `--radius-control` and `--stage-bg` fill. Preset states and
  sizing live in `StagePreset`.
- Figure and viewport: the stage figure contains a viewport (`--stage-bg` with a subtle
  dot grid `--stage-grid` and radial wash) and a caption. The desktop viewport has a 336px
  floor (`min-height: clamp(15rem, 34vw, 21rem)`, 16px padding); mobile lowers the floor
  to 13rem with 12px padding. Ready shows the interactive Three.js canvas
  (`canvas#stageCanvas`, `role="img"`, per-view `aria-label`, `aria-describedby` the current
  view description) filling the viewport. In the HTML and FigCraft design source Ready
  shows the static provisional illustration (`viewBox="0 0 660 300"`, max-width 46rem)
  with Front, Back and Top groups: Front and Top ghost the back-side ToF zone
  (`--stage-tof`, dashed), carry the front-zone fill/outline, and draw no beam; Back tilts
  the board (-8°) and draws the amber beam cone perpendicular to the back face along the
  aperture normal, not sideways along the board. All three views draw the dashed ghost
  outline of the two-shell casing (166 × 61 mm outer shell, 498 × 183 px at 3 px/mm; a
  `--stage-panel` fill behind the board face, dashed `--stage-muted` outline above the
  board periphery), the four PCB mounting holes (Ø2.8 mm, `--stage-bg` with `--stage-muted`
  stroke) and hex fasteners across flats 4 mm (`--stage-board-edge` with `--stage-muted`
  stroke): hex nuts on the front face in Front/Top and hex bolt heads on the back face in
  Back (rotated with the board). Front and Top add the Ø7 mm casing button hole and
  amber-muted Ø5.5 mm case button cap/plunger around SW1, and the USB opening slot in the
  +x wall (x 161–163 mm, y 31–39 mm). The Ø5.5 mm cap/plunger protrudes 2.0 mm above the
  front shell outer face (z 8.1..17.6 mm, top level with the hex-nut tops; plan art shows
  it only as the concentric ring, no height); Back adds a dashed casing ring around the
  Ø5 mm ToF hole and no front-shell button or USB opening. The Back-view ring is an intentional emphasis halo
  (20 px diameter, 6.67 mm, desktop; 10 px on the half-scale mobile art) concentric with
  the Ø5 mm (15 px at 3 px/mm) back-shell hole for legibility; the canonical casing hole
  and the live Three.js hole tube/rings are Ø5 mm (r=7.5 px at 3 px/mm). The static
  illustration is the design reference, not the production geometry.
- **Views and camera (Three.js).** Geometry comes from `src/lib/pointer-model.ts`, which
  reads the canonical provisional `electronics/pointer/handheld/handheld-layout.json`
  (wiring-driven placement; blockout heights from
  `electronics/pointer/handheld/solidcraft/`). The scene draws the board slab and edge,
  every fitted component block in `--stage-module` with edge lines (including DNP R1/R2
  with the same look), the SW1 thumb cap and U3 aperture cylinders, the USB connector block
  at the +X edge, the two-shell casing ghost (166 × 61 mm outer shell, split at the PCB
  midplane z = 0.8 mm) with its four mounting holes, hex nuts on the front / hex bolt
  heads on the back, the front button opening and case button cap/plunger, the USB opening
  and the back ToF hole ring, zones and, in Back only, the amber beam cone and rings
  oriented along the beam direction. The Ø5.5 mm case button cap/plunger follows the casing
  record, protruding 2.0 mm above the front shell outer face (z 8.1..17.6 mm, top level
  with the hex-nut tops). Front-only details hide in Back: the SW1 thumb cap, the USB
  connector shell and the front-shell casing hardware (USB opening outline, button
  rings/plunger and front hex nuts/bores) are visible in Front and Top only; the USB shell
  is drawn in Back as dashed through-board ghost edges, while front-side components
  (including DNP R1/R2) ghost as dashed outlines. The two-shell casing outline, the ToF
  hole/rings, the back hex bolt heads and the four mounting holes remain visible in all
  views (Back included). Each view has its own camera
  orientation: Front raised from +Z; Back a legible back-face view from below and behind
  with a slight tilt (direction 0.08, −0.86, −0.5; +X stays screen-right so U3 stays far
  left and the beam points up-screen along its normal); Top looking straight down.
  `fitCameraView` centers the target on the oriented bounds and solves the distance so the
  farthest bound lands inside a 0.8 NDC margin (FOV 38, 1.02 safety factor, near 0.1, far
  distance × 4 + 200), refitting on every resize. The Back bounds include the beam cone;
  Front and Top exclude it because the beam is normal to the page and is not drawn.
  `Reset view` returns to Front.
- **Zones, DNP and keep-out.** The front zone is filled with `--stage-front-zone` beneath
  its dashed `--stage-front` outline; the back ToF zone is filled with `--stage-tof-zone`
  on the Back face and ghosted dashed in `--stage-tof` on Front/Top; Back ghosts front-side
  parts dashed. The casing ghost and its hardware marks (mounting holes, hex nuts/bolt
  heads, button hole and plunger, USB opening, back ToF hole ring) are illustrative
  silhouette marks, not PCB copper. DNP R1/R2 exist in the model data and geometry but have no special visual
  style (same module material/edge as other parts; no unexplained line-style encoding).
  The ESP32 antenna keep-out is modeled in the layout data and tests but is not drawn in
  the stage.
- **Illustration labels.** Desktop-only HTML overlay spans (`div#stageLabels`,
  `aria-hidden="true"`, pointer-events none, hidden at or below 720px) are anchored to
  layout points and positioned by `placeLabels` from the scene projection through local
  custom properties `--label-x` / `--label-y` (projected percentages) plus `--label-dx` /
  `--label-dy` (chosen pixel nudge). Those four properties are projection outputs set by
  the component, not design tokens (do not export them). Each label is placed inside safe
  viewport padding (at least 8px horizontal / 6px vertical, or 2% / 2.5% of the viewport)
  using a fixed sequence of offset nudges that also avoid overlapping a previously placed
  label by 4px; labels whose projection is outside 0–100% or that fit nowhere inside the
  safe area are hidden. The labels are 9px mono (0.5625rem) in `--stage-muted`,
  `--stage-tof`, `--stage-front` or `--stage-beam` and cover dimensions, part names
  including `USB` on Front, zone labels and the Back-view beam labels. The description,
  summary, caption and readout retain every name on mobile and for assistive technology.
- **State switching.** States are `ready`, `loading` and `unavailable`, with `loading` the
  initial route state until the renderer is ready and Ready the default settled state. All
  three share the stage bar and caption; presets are disabled during loading and
  unavailable. Loading centers a 20px amber spinner, a serif "Preparing the pointer
  model…" title, body copy and two skeleton bars (100% / 62%, `--stage-panel`,
  `aria-hidden`); the viewport is `role="status"` and the stage carries
  `aria-busy="true"`. Unavailable viewport is left-aligned, padded 24px desktop / 16px
  mobile, `role="alert"` labelled by its heading, with heading "3D view unavailable", body
  copy, a five-item list (`--stage-muted` text, amber markers) and a secondary `Try again`
  button. The caption has a top `--stage-line` divider, 8×16px padding, 12px mono
  `--stage-muted` copy and wraps.
- **Retry and focus.** `Try again` re-arms renderer/scene initialisation in place (the old
  scene is disposed; no route reload) and returns to Loading. Initial page load does not
  move focus. After a successful retry, focus moves to the stage heading (`Pointer model`,
  made programmatically focusable with `tabindex="-1"`); after a repeated failure, the
  state stays Unavailable and focus moves to `Try again` (the fallback alert announces the
  failure). A lost WebGL context (`webglcontextlost`) hides the canvas and moves the stage
  to Unavailable.
- Loading and unavailable content is content-sized inside the viewport floor; when the
  fallback facts exceed the floor on mobile the stage grows and the footer follows. On
  desktop the readout column (≈848px with the current copy) is taller than the stage in
  every state, so the page height tracks the readout rather than a fixed state height.
- Copy strings are listed verbatim in `handoff.md`; do not substitute generic state copy.

### StagePreset (`StagePreset.tsx` / `StagePreset.module.css`)

- Anatomy: a single text button: 12px sans 500, line-height 1, `white-space: nowrap`,
  radius 4px (local nested-tab radius), horizontal padding `--spacing-12`, min-height
  `--control-height` (40px fine pointer, 44px coarse pointer).
- States and variants: Default (transparent, `--stage-muted`); Hover while not disabled
  (`--stage-panel` fill, `--stage-text`); Active/pressed (`aria-pressed="true"`:
  `--stage-panel`, `--stage-text`, inset `0 0 0 1px var(--stage-border)`); Focus-visible
  (3px `--stage-beam` outline, 1px offset); Disabled (native `disabled`, opacity 0.55,
  not-allowed cursor); ActiveDisabled (pressed while disabled, used during loading and
  unavailable so the current view stays legible). `Reset view` is an action, not a toggle,
  and never receives `aria-pressed`.
- Transition background-color and color at `--duration-fast` with `--ease-standard`;
  hover/active rules never apply while disabled.
- FigCraft `Core/StagePreset` has these six static variants; the HTML/implementation uses
  `:hover:not(:disabled)`, `[aria-pressed="true"]`, `:focus-visible` and `:disabled`.

### ModelReadout (`ModelReadout.tsx` / `ModelReadout.module.css`)

- Anatomy: `aside` labelled by its `h2` "Model notes", a `dl` of eight rows and a closing
  note. Visible in every stage state (including loading and unavailable); it is the
  non-3D reference for the model.
- Card: `--surface`, 1px `--border`, `--radius-card`, 24px padding at desktop and mobile,
  `--shadow-card` desktop only (no shadow at or below 720px). Rows stack with a 12px gap.
- Row: 2px gap, 12px bottom padding, 1px `--border` bottom divider; the last row drops
  both divider and padding. Term 12px semibold/18.6 `--text-muted` in a flex row with an
  8px gap; optional 10px square swatch (`--radius-xs`, `aria-hidden`) before the term:
  Board (`--stage-board` + inset 1px `--stage-board-edge`), Beam emitter (`--stage-tof`),
  Beam (`--stage-beam`), Sensors (`--stage-front`). Value 14px/21.7 `--text`, wrapping;
  note 14px/19.6 `--text-muted`.
- Rows in order (copy verbatim in `handoff.md`): Board, Beam emitter, Beam, Thumb button,
  Controller, Sensors, Passives, Zones. Not interactive; no controls. Desktop shell width
  346px; full width on mobile (350px at the 390px frame).
- FigCraft `Domain/PointerReadout` has Desktop and Mobile variants; both carry the same
  eight rows, the four swatches and the provisional note.

### Pointer view page (`src/routes/pointer.tsx` / `pointer.module.css`)

- Route `/pointer` needs no database read and does not sit behind the admin session gate.
  It renders the light page shell (AppHeader with the Dashboard action, main, AppFooter)
  for a researcher checking the provisional pointer layout.
- Route state: `view` (default `front`), `stageState` (initial `loading`) and `attempt`
  (incremented by `Try again`). `PointerStage` reports `onReady`/`onUnavailable` once scene
  setup settles; retry sets Loading and re-arms the scene attempt. No dev-only state toggle
  exists.
- Main is the shared `--layout-max` column with the pointer vertical gap (32px desktop /
  24px mobile), page head (title "Pointer view", lede) and `.pointer-layout` grid holding
  `PointerStage` and `ModelReadout`.
- At 320px the layout is one column, the stage canvas/illustration scales to the available
  width and the readout wraps; the text description stays available even when illustration
  labels are hidden. Spacing is rem-based so 200% text zoom reflows both columns without a
  fixed state height.

## CSS Module contract

The project convention applies to every component and page: one CSS Module per component,
mirrored under `src/styles/`, bound as `style`, root element carrying a camelCase module id,
variants as classes, tokens as CSS custom properties.

| Component / page | TSX | CSS Module | Root selector |
| --- | --- | --- | --- |
| Wordmark | `src/components/Wordmark.tsx` | `styles/components/Wordmark.module.css` | `span#wordmark` |
| Button | `src/components/Button.tsx` | `styles/components/Button.module.css` | `button#button, a#button` |
| TextField | `src/components/TextField.tsx` | `styles/components/TextField.module.css` | `div#field` |
| Alert | `src/components/Alert.tsx` | `styles/components/Alert.module.css` | `div#alert` |
| EmptyState | `src/components/EmptyState.tsx` | `styles/components/EmptyState.module.css` | `section#emptyState` |
| SessionGate | `src/components/SessionGate.tsx` | `styles/components/SessionGate.module.css` | `section#sessionGate` |
| LoginCard | `src/components/LoginCard.tsx` | `styles/components/LoginCard.module.css` | `section#loginCard` |
| AppHeader | `src/components/AppHeader.tsx` | `styles/components/AppHeader.module.css` | `header#appHeader` |
| AppFooter | `src/components/AppFooter.tsx` | `styles/components/AppFooter.module.css` | `footer#appFooter` |
| Icon | `src/components/Icon.tsx` | `styles/components/Icon.module.css` | `svg#icon` |
| Spinner | `src/components/Spinner.tsx` | `styles/components/Spinner.module.css` | `span#spinner` |
| Skeleton | `src/components/Skeleton.tsx` | `styles/components/Skeleton.module.css` | `div#skeleton` |
| AppShell | `src/layouts/AppShell.tsx` | `styles/layouts/AppShell.module.css` | `div#appShell` |
| Sign-in page | `src/routes/login.tsx` | `styles/pages/login.module.css` | `main#loginPage` |
| Home page | `src/routes/index.tsx` | `styles/pages/home.module.css` | `section#homePage` |
| Pointer view page | `src/routes/pointer.tsx` | `styles/pages/pointer.module.css` | `div#pointerPage` |
| PointerStage | `src/components/PointerStage.tsx` | `styles/components/PointerStage.module.css` | `section#pointerStage` |
| StagePreset | `src/components/StagePreset.tsx` | `styles/components/StagePreset.module.css` | `button#stagePreset` |
| ModelReadout | `src/components/ModelReadout.tsx` | `styles/components/ModelReadout.module.css` | `aside#modelReadout` |

`/pointer` selector mapping (design source classes → implementation):

| Design source class | Implementation selector / component |
| --- | --- |
| `.page.page-pointer` | `div#pointerPage` in `pointer.module.css` |
| `.pointer-main`, `.pointer-layout` | `main#pointerMain`, `div#pointerLayout` |
| `.page-head`, `.page-title`, `.page-lede` | page head elements (title/lede as on home) |
| `.pointer-stage` | `section#pointerStage` in `PointerStage.module.css` |
| `.stage-bar`, `.stage-heading`, `.stage-title`, `.stage-badge` | `div#stageBar`, `div#stageHeading`, `h2#stageTitle`, `span#stageBadge` |
| `.stage-presets` | `div#stagePresets` |
| `.stage-preset` | `button#stagePreset` in `StagePreset.module.css` (attribute states, no extra variant class) |
| `.stage-figure`, `.stage-viewport`, `.stage-art` | `figure#stageFigure`, state viewport blocks, illustration/Three.js canvas |
| `.stage-state`, `.stage-fallback`, `.fallback-facts`, `.stage-caption` | state viewport content (`#stageStatus` loading, `div#stageFallback` alert fallback, `ul#fallbackFacts`), `footer#stageCaption` |
| `.stage-labels`, `.stage-label` (`.tof` / `.front` / `.beam`) | `div#stageLabels` (`aria-hidden` overlay), `span.stageLabel` in `PointerStage.module.css`; positioned by local `--label-x` / `--label-y` / `--label-dx` / `--label-dy` projection outputs (not exported tokens) |
| `.pointer-readout` | `aside#modelReadout` in `ModelReadout.module.css` |
| `.readout-title`, `.readout-list`, `.readout-row`, `.readout-term`, `.readout-value`, `.readout-swatch`, `.readout-note` | `h2#readoutTitle`, `dl#readoutList`, repeated `.readoutRow` groups, `.readoutTerm`, `.readoutValue`, `.readoutSwatch` (`.board` / `.tof` / `.beam` / `.front`), `.readoutNote` |

`AppHeader` accepts `variant` (`"home"` default, `"pointer"`), `signedIn` and `onSignOut`;
the home variant renders the quiet `Pointer view` link and `Sign out`/`Sign in`, and the
pointer variant renders the quiet `Dashboard` link. `AppFooter`, `Button`, `Spinner` and
`Icon` are reused unchanged apart from `Icon` gaining `pointer` and `arrowLeft` names.
Repeated presets and readout rows use the shared component or shared row markup, never
flat duplicates.

Naming inside a module: root id is the element's role (`field`, `alert`, `button`); child ids
are `parentRole + ChildRole` (`fieldLabel`, `fieldInput`, `fieldHint`, `fieldError`,
`fieldToggle`, `alertIcon`, `alertBody`, `alertTitle`, `alertText`). Variants are single
camelCase words: `.primary`, `.secondary`, `.quiet`, `.block`, `.panel`, `.danger`,
`.success`, `.info`, `.short`, `.medium`, `.long`, `.sm`, `.md`, `.lg`, `.xl`, `.fill`,
`.invalid`. `Icon` is the only component whose root is `svg#icon` (sized by `.sm`/`.md`
default/`.lg`/`.xl`/`.fill`); `AppFooter` is the shell's mono environment-fact footer
(`footer#appFooter`, stacked below 720px, one row from 720px).

Example shape:

```css
button#button, a#button {
  /* base */

  & > span#buttonLabel { /* label */ }

  &:focus-visible { /* ring */ }

  &.primary { /* ink fill */ }
  &.secondary { /* surface + border */ }
  &.quiet { /* text only */ }
  &.block { width: 100%; }
}
```

## Token export

The frontend should create `src/styles/tokens/` with one file per group (`color.css`,
`type.css`, `space.css`, `size.css`, `radius.css`, `elevation.css`, `motion.css`,
`layout.css`) and import them from `src/app.css` in that order. This is the exact property
set:

```css
:root {
  color-scheme: light;

  /* Color: surfaces and text */
  --bg: #F2F4F1;
  --surface: #FBFCFA;
  --surface-sunken: #E7EBE6;
  --text: #141A17;
  --text-muted: #4E5A53;
  --text-subtle: #667169;
  --border: #D5DBD5;
  --border-strong: #7C8880;

  /* Color: action */
  --action: #141A17;
  --action-hover: #2A352F;
  --action-active: #0A0F0C;
  --on-action: #FBFCFA;

  /* Color: accent */
  --accent: #9C5800;
  --accent-bright: #C77A10;
  --accent-tint: #F8EEDC;

  /* Color: feedback */
  --danger: #A02A1E;
  --danger-text: #8A2117;
  --danger-tint: #FBEAE7;
  --danger-border: #E0B0A8;
  --success: #1C6647;
  --success-text: #175A3E;
  --success-tint: #E7F2EB;
  --success-border: #A9CDB9;
  --info: #2A5878;
  --info-text: #234C68;
  --info-tint: #E8F0F5;
  --info-border: #AECADD;

  /* Color: focus */
  --focus: #9C5800;

  /* Color: dark stage (/pointer only; never applied to light surfaces) */
  --stage-bg: #0E1412;
  --stage-panel: #161F1B;
  --stage-border: #5E6E64;
  --stage-line: #2E3A34;
  --stage-grid: #1B2521;
  --stage-text: #E9EDE8;
  --stage-muted: #A9B4AC;
  --stage-board: #1D2722;
  --stage-board-edge: #55655B;
  --stage-module: #2B3630;
  --stage-beam: #E8A94C;
  --stage-tof: #7FB0CC;
  --stage-tof-zone: #14232B;
  --stage-front: #C08475;
  --stage-front-zone: #261B18;

  /* Type */
  --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --font-serif: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, ui-serif, serif;
  --font-mono: ui-monospace, "SFMono-Regular", "Cascadia Mono", "Roboto Mono", Menlo, Consolas, monospace;

  --text-xs: 0.75rem;
  --text-sm: 0.875rem;
  --text-base: 1rem;
  --text-md: 1.125rem;
  --text-lg: 1.375rem;
  --text-xl: 1.75rem;
  --text-2xl: 2.25rem;
  --text-3xl: 3rem;

  --leading-tight: 1.1;
  --leading-snug: 1.3;
  --leading-ui: 1.4;
  --leading-normal: 1.55;

  --weight-regular: 400;
  --weight-medium: 500;
  --weight-semibold: 600;

  --tracking-tight: -0.01em;
  --tracking-normal: 0;
  --tracking-wide: 0.04em;
  --measure: 66ch;

  /* Space */
  --spacing-4: 0.25rem;
  --spacing-8: 0.5rem;
  --spacing-12: 0.75rem;
  --spacing-16: 1rem;
  --spacing-20: 1.25rem;
  --spacing-24: 1.5rem;
  --spacing-32: 2rem;
  --spacing-40: 2.5rem;
  --spacing-48: 3rem;
  --spacing-64: 4rem;
  --spacing-80: 5rem;
  --spacing-96: 6rem;

  /* Size */
  --control-height: 2.5rem;
  --control-height-lg: 2.75rem;
  --target-min: 2.75rem;
  --icon-sm: 1rem;
  --icon-md: 1.25rem;
  --icon-lg: 1.5rem;
  --icon-stroke: 1.5;
  --border-width: 1px;
  --ring-width: 3px;
  --ring-offset: 2px;

  /* Radius */
  --radius-xs: 2px;
  --radius-control: 6px;
  --radius-card: 10px;
  --radius-pill: 999px;

  /* Elevation */
  --shadow-card: 0 1px 0 rgba(20, 26, 23, 0.04), 0 12px 32px -24px rgba(20, 26, 23, 0.28);
  --shadow-raised: 0 2px 6px -4px rgba(20, 26, 23, 0.16), 0 24px 48px -28px rgba(20, 26, 23, 0.32);

  /* Motion */
  --duration-instant: 80ms;
  --duration-fast: 140ms;
  --duration-base: 220ms;
  --duration-slow: 360ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-enter: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);
  --stagger-step: 40ms;

  /* Layout */
  --layout-max: 70rem;
  --gutter: clamp(1rem, 4vw, 2.5rem);
  --header-height: 4rem;
  --form-max: 25rem;
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --duration-instant: 0.01ms;
    --duration-fast: 0.01ms;
    --duration-base: 0.01ms;
    --duration-slow: 0.01ms;
    --stagger-step: 0ms;
  }
}

@media (pointer: coarse) {
  :root {
    --control-height: 2.75rem;
  }
}
```

## FigCraft design source

The editable component library and screen compositions live in
`dashboard/.superdesign/auris-dashboard.figcraft`, kept in lockstep with
`auris-dashboard.design.html` and this document. It holds visual design, components,
variables, styles and vectors only; token tables, states and handoff notes stay here and in
`handoff.md`.

- **Pages:** `Design System` (specimens and component gallery, including the pointer view
  specimens and the `StagePreset`, `PointerStage`, `PointerReadout` and `PointerShell`
  sets) and `Screens` (route frames `/login · Desktop 1280`, `/login · Mobile 390`,
  `/ · Desktop 1280`, `/ · Mobile 390`, `/pointer · Desktop 1280`, `/pointer · Mobile 390`,
  each containing its state frames, default state first).
- **Variables (collection `Auris`, mode `Light`, 110):** `color/*` (43: the 28 light
  semantic colour tokens above plus the 15 `color/stage-*` tokens),
  `type/*` (19: sizes, leading, weights, tracking, measure), `space/spacing-*` (12),
  `size/*` (10), `radius/*` (4), `motion/duration-*` (5), `motion/ease-*` (3), `layout/*`
  (4), `breakpoint/*` (5), `font/*` (3), `elevation/shadow-*` (2). Colour variables are
  bound on the palette swatches (43 swatches, including the 15 stage swatches) and on the
  pointer component layers; the remaining illustration shadows use literal black opacity.
- **Text styles (13):** `Type/Display` (Georgia 48/52/-0.72), `Type/Page title`
  (Georgia 44/48/-0.66), `Type/Card title` (Georgia 28/34/-0.28), `Type/Empty title`
  (Georgia 28/36/-0.28), `Type/Gate title` (Georgia 22/29/-0.22), `Type/Wordmark`
  (Georgia 22/22/-0.22), `Type/Lede` (Noto Sans 18/28), `Type/Body` (Noto Sans 16/25),
  `Type/Body small` (Noto Sans 14/20), `Type/Label` (Noto Sans Medium 14/20),
  `Type/Alert title` (Noto Sans Semi Bold 14/20), `Type/Button` (Noto Sans Medium 14/14),
  `Type/Meta` (Liberation Mono 12/17/+0.48). Pointer stage and readout layers carry
  per-layer font properties matching the CSS rules (Georgia 22/28.6 title, 14/21.7 values,
  12/18.6 terms, 9px illustration labels, 11px badge).
- **Effect styles (2):** `Elevation/Card`, `Elevation/Raised` matching `--shadow-card` and
  `--shadow-raised`; mirror effects appear on desktop `LoginCard`, both `SessionGate`
  variants, and the desktop `PointerReadout` card (mobile readout has no shadow).
- **Component sets (19 sets; 104 variants plus 2 standalone components `Wordmark` and
  `Spinner`; 125 `component.list` entries):** `Draw/Icon` (9: Alert, Check, Info, Eye,
  EyeOff, SignOut, Clock, Pointer, ArrowLeft), `Draw/Dial` (2), `Primitive/Skeleton` (4),
  `Core/Button` (19), `Core/TextField` (10), `Core/Alert` (6), `Domain/EmptyState` (2),
  `Domain/SessionGate` (2), `Domain/LoginCard` (12), `Domain/LoginShell` (2),
  `Domain/SkeletonList` (2), `Layout/AppHeader` (6: Action=Sign out/Sign in ×
  Descriptor=Shown/Hidden, plus Action=Dashboard × Descriptor=Shown/Hidden),
  `Layout/AppFooter` (2), `Layout/AppShell` (4), and the pointer sets:
  - `Draw/PointerStageArt` (6): `View=Front, Top, Back` × `Viewport=Desktop, Mobile`;
    660×300 desktop and 330×150 mobile vector compositions. Front and Top ghost the
    back-side ToF zone and carry the front-zone fill and outline; all views carry the
    dashed two-shell casing ghost outline, four mounting holes and hex fasteners (nuts on
    Front/Top, bolt heads on Back; 74 casing/mounting layers added in the casing pass),
    Front/Top the Ø7 mm button hole + Ø5.5 mm case button cap/plunger (2.0 mm proud of the
    front shell, z 8.1..17.6 mm, level with hex-nut tops; plan art shows no height) and USB
    opening, and Back a casing ring/halo around the Ø5 mm ToF hole; Back tilts the board and draws the amber cone
    perpendicular to the back face. Mobile variants omit illustration labels, matching the
    HTML mobile rule.
  - `Core/StagePreset` (6): `State=Default, Hover, Active, Focus, Disabled,
    ActiveDisabled`; 40px high, 4px radius, stage tokens bound to fills, strokes and label.
  - `Domain/PointerStage` (6): `State=Ready, Loading, Unavailable` ×
    `Viewport=Desktop, Mobile`. Ready composes the Front `Draw/PointerStageArt` instance
    and four `Core/StagePreset` instances (Front active); Loading composes spinner,
    skeleton bars and disabled presets; Unavailable composes fallback facts and a
    `Core/Button` secondary `Try again` instance with disabled presets. Sizes:
    670×446 desktop; 350×346 mobile Ready/Loading; 350×609 mobile Unavailable.
  - `Domain/PointerReadout` (2): `Viewport=Desktop, Mobile`; 346×856 desktop and 350×856
    mobile (taller after the casing copy wraps and the note grows), both with the eight
    rows, four swatches and note; desktop only has the card shadow.
  - `Layout/PointerShell` (2): `Viewport=Desktop, Mobile`; AppHeader `Action=Dashboard`
    instance, main with page head and named `Content` slot, and AppFooter instance.
  Named slots: `Layout/AppShell` `Content`, `Domain/LoginShell` `Panel`,
  `Layout/PointerShell` `Content`. Variant property names mirror the CSS variants and
  viewports: `Variant` (Primary, Secondary, Quiet), `State`, `Kind`, `Tone`, `Size`
  (Inline, Panel), `Layout` (Row, Stacked), `Viewport` (Desktop, Mobile), `Action`
  (Sign out, Sign in, Dashboard), `Descriptor` (Shown, Hidden), `Auth` (Active, Expired),
  `Icon`, `Dial`, `Shape`, `View` (Front, Top, Back).
- **Instances:** screens compose `LoginShell` → `LoginCard`, `AppShell` → `AppHeader`,
  `EmptyState`, `SkeletonList`, `Alert`, `SessionGate`, `AppFooter`, and
  `PointerShell` → `AppHeader` (Dashboard) + `PointerStage` + `PointerReadout` +
  `AppFooter`; the stage composes `Core/StagePreset` and `Draw/PointerStageArt`
  instances. Nothing is pasted as a flat copy.

**FigCraft-specific substitutions (not token changes):**

- Fonts are the locally available Georgia, Noto Sans and Liberation Mono in place of the
  CSS system stacks; the exported token stacks above stay authoritative for the product.
- Interaction states are static variants; durations, easings and breakpoints are recorded
  as variables and specimens but the file does not animate or link prototypes.
- Viewport variants are fixed Desktop 1280 and Mobile 390 frames; 320px, `sm`, `md` and
  `lg` behaviour is defined by the breakpoint table and handled in the HTML/implementation.
- The pointer Ready stage is a static vector illustration in place of the live Three.js
  canvas; the six `Draw/PointerStageArt` variants cover Front, Top and Back on both
  viewports, while the route frames' Ready state composes the default Front view and the
  HTML design source is the interactive view-switching reference.
- Mobile FigCraft pointer frames use the existing 350px content width (20px side gutter)
  and 32px/36px page title from the scaffold's mobile shell convention; the HTML design
  source simulated inside a wider browser window derives gutter and title size from the
  outer window, and at a real 390px viewport uses a 16px gutter and 32px title. Readout
  heights differ by a few pixels (856px FigCraft vs 847.8px HTML) from local font metrics
  and wrapping.
- The empty-state dial instances are scaled from 120px to 64px (Row) and 48px (Stacked);
  strokes scale with the vector as they do in the HTML SVG.
- The live stage's per-view camera fitting, projected HTML label overlay, data-only DNP and
  antenna keep-out decisions, and renderer-failure alert/retry focus behavior are runtime
  implementation details recorded in `handoff.md` §15.8; the FigCraft stage remains static
  vector art and needed no visual change for them.
- See `handoff.md` §14 and §15 for the full mapping, state table, pointer detail,
  deviations and verification.

## Surface state inventory

| Surface | States designed in the design source |
| --- | --- |
| `/login` | default, validation error, pending submit, authentication error, server unavailable, success transition |
| `/` (home) | empty (default/no data), loading, read error / backend unavailable, session expired gate |
| `/pointer` | ready (default settled state; Front/Back/Top view presets and Reset view in the HTML), loading (initial state until the renderer is ready), WebGL/renderer unavailable fallback (`role="alert"`) with `Try again` (retries in place) |

Planned later, not designed now: home with test sessions, session detail, headpiece view,
live hardware data/device status, audit history. They extend this system; they do not
replace it. The `/pointer` stage is a provisional model, not live hardware data.
