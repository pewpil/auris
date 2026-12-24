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

The dashboard ships **one light shell**. The `/pointer` and `/headpiece` visualisation
stages are the designed dark regions inside it: contained measuring stages on a light page,
not a dark theme. A page-level dark mode is not designed or implemented; the token layer is
theme-ready if it is added later. The justification is the working context: an administrator
reads forms, counts, and error text in a lit room, and the dark stage is reserved for
inspecting the hardware model.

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

### Dark stage sub-palette (`/pointer`, `/headpiece`)

`--stage-*` tokens are the contained dark stages inside the light shell. They are used only
inside the model stages and for the 10px explanatory swatches in the model readouts; the
readout cards, header and footer stay on the light tokens. `--stage-beam` is the pointer ToF
beam illustration, loading spinner, focus ring and fallback markers; `--stage-tof` marks the
back-side ToF zone on the pointer and the back/head-side ESP32, antenna keep-out and right
USB opening on the headpiece; `--stage-front` marks the front-side zone on the pointer and
the front/outward casing aperture, camera mount, camera cable and sensors on the headpiece;
colours are always paired with text labels, line styles or icons, never colour alone.

| Token | Value | Role |
| --- | --- | --- |
| `--stage-bg` | `#0E1412` | Stage canvas, preset group well, strap slot openings |
| `--stage-panel` | `#161F1B` | Stage bar, pressed preset, loading skeleton bars, casing ghost fill, strap keeper fill |
| `--stage-border` | `#5E6E64` | Pressed preset inset ring, module outlines |
| `--stage-line` | `#2E3A34` | Stage hairlines, bar and caption dividers, badge outline, passive outlines |
| `--stage-grid` | `#1B2521` | Decorative stage dot grid |
| `--stage-text` | `#E9EDE8` | Stage titles, pressed preset label |
| `--stage-muted` | `#A9B4AC` | Stage body copy, caption, default preset, illustration labels, casing ghost outline, strap keepers, hidden-side parts |
| `--stage-board` | `#1D2722` | Pointer and headpiece carrier board face |
| `--stage-board-edge` | `#55655B` | Board thickness, dimension marks, connector shading, hex fasteners, readout board swatch ring |
| `--stage-module` | `#2B3630` | Sensor, ESP32, camera and button module bodies |
| `--stage-beam` | `#E8A94C` | Amber ToF beam cone, beam labels, spinner, stage focus ring, fallback markers, readout beam swatch |
| `--stage-tof` | `#7FB0CC` | Pointer back-side ToF zone outline; headpiece back-shell opening, ESP32 cable/outline and antenna keep-out; ghost and readout ToF/Controller swatch |
| `--stage-tof-zone` | `#14232B` | Back-side zone fill; headpiece antenna keep-out fill |
| `--stage-front` | `#C08475` | Front-side zone outline/label; headpiece front-shell aperture, camera mount zone, left USB-C opening and camera cable; readout sensor/Camera swatch |
| `--stage-front-zone` | `#261B18` | Front-side zone fill; headpiece camera lens aperture fill |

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

- Never use the stage tokens as light-shell surfaces. The model readouts stay `--surface`
  with `--text` / `--text-muted`; only their 10px swatches sample the stage palette.
- No new custom properties were needed for the headpiece casing: the two-shell casing ghost
  is a `--stage-panel` fill with a dashed `--stage-muted` outer outline and inner wall line;
  the integral strap keepers reuse the same panel fill, dashed outline and `--stage-bg` slot;
  hex fasteners and connectors use `--stage-board-edge`; the Ø26 camera aperture, camera
  mount zone, left USB-C opening and camera cable use `--stage-front`; the Case_Back right
  USB opening, ESP32 cable/outline and antenna keep-out use `--stage-tof`. DNP R1/R2 use the
  same passive look as other fitted parts plus explicit `R1 DNP` / `R2 DNP` text labels, not
  a line-style-only encoding. All headpiece pairings reuse the measured stage pairs above.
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
- The pointer and headpiece stages have no entrance animation or looping beam. Preset
  hover/active feedback changes background, border and colour at `--duration-fast`; view
  switches replace the visible view immediately, without a slide or zoom. Loading uses the
  shared spinner rule; under reduced motion it stops and "Preparing the pointer model…" or
  "Preparing the headpiece model…" carries the state.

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
- **Pointer stage (`/pointer`).** Focus order: header `Headpiece view` → `Dashboard` →
  `Front` → `Back` → `Top` → `Reset view` → (`Unavailable` only) `Try again`. Loading and
  Unavailable presets are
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
- **Headpiece stage (`/headpiece`).** The same focus contract as `/pointer`: header
  `Pointer view` → `Dashboard`, then `Front` → `Back` → `Top` → `Reset view`, then
  (`Unavailable` only) `Try again`; presets natively `disabled` in Loading and Unavailable;
  stage `aria-busy="true"` and `role="status"` while Loading; fallback is a `role="alert"`
  labelled by `3D view unavailable`; retry focuses the stage heading (`Headpiece model`,
  `tabindex="-1"`) on success and `Try again` on repeated failure; initial load does not
  move focus; a lost WebGL context shows Unavailable. In Ready the canvas is `role="img"`
  with a per-view name (`Headpiece model, Front view` etc.) and `aria-describedby` the
  current view description; the figure references the short summary. The desktop-only
  illustration labels are a decorative `aria-hidden` overlay hidden at 720px and below; the
  per-view descriptions and always-visible `Model notes` readout carry every part, position,
  casing feature, USB link and provisional caveat. The readout is the non-3D equivalent:
  eight rows with 12px semibold terms, 14px values, four colour-coded rows (Board, Camera,
  Controller, Sensors) using `--stage-*` swatches, and an always-visible provisional note
  naming the two-shell casing, Ø26 mm camera aperture, integral strap keepers (22 × 4 mm
  slots, strap not included), left camera and right ESP32 USB exits through separate shells,
  no hub and CAM1 electrical isolation.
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
- **Model views (`/pointer`, `/headpiece`).** The two-column layout (`minmax(0, 1.55fr)
  minmax(17rem, 0.8fr)`, 24px gap, `align-items: start`) switches to one column at or below
  `md` (720px / 45rem container): stage then readout with a 16px gap. The mobile stage keeps
  the title/badge bar and wraps the preset group; the viewport floor drops to 13rem with
  12px padding, illustration labels are hidden (descriptions remain), and fallback padding
  drops to 16px. The readout keeps 24px padding and loses its shadow. At 320px both
  columns fill the 16px-gutter width, presets wrap inside the stage bar and the SVG scales
  to 100% of the viewport without horizontal scroll. At `lg` and `xl` the columns sit in
  the 1120px measure; the readout is 346px wide with 24px padding. The stage viewport has
  a content floor (`min-height: clamp(15rem, 34vw, 21rem)`) so Loading and Unavailable do
  not collapse the stage; mobile Unavailable grows past the floor to fit its facts, moving
  the footer down. On desktop the readout column is taller than the stage in every state,
  so the page height stays driven by the readout rather than by a fixed state height (the
  pointer Unavailable stage grows a few pixels as its longer facts wrap past the 336px
  floor; the headpiece readout is 1225px in FigCraft and 1215px in the HTML design source,
  taller than its 447px Ready/Loading or 552px HTML Unavailable stage).
- **Headpiece view (`/headpiece`).** Same grid and responsive rules as `/pointer`. The
  HTML design-source mobile simulation measures the stage at 308×366 Ready, 347 Loading,
  838 Unavailable and the readout at 308×1339 (the stage grows and pushes the readout and
  footer down; desktop readout dominates at 1215px so the page height is constant). The
  FigCraft 390px frame measures the stage at 350×346 Ready/346 Loading and 350×789
  Unavailable, readout 350×1225, desktop readout 346×1225. The desktop header sits in one
  64px row; below 720px the header stacks the brand row above a right-aligned action row
  that wraps: at 390px the two-action model headers are 72px tall and the three-action home
  header is 116px (two action rows); at 320px model actions wrap to two rows (≈116px) and
  home actions to three rows (≈160px), with no horizontal scroll. The route starts in
  Loading and stays content-sized; no fixed state height is used.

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
- Props: `variant?: "home" | "pointer" | "headpiece"` (defaults to `"home"`),
  `signedIn?: boolean`, `onSignOut?: () => void`.
- Home (`variant="home"` or omitted): a quiet `Pointer view` link with the pointer icon
  (`href="/pointer"`), a quiet `Headpiece view` link with the headpiece icon
  (`href="/headpiece"`), then the quiet session action — `Sign out` with the sign-out icon
  when `signedIn === true`, otherwise a quiet `Sign in` link to `/login` with the sign-out
  icon (session ended). Pointer (`variant="pointer"`): quiet `Headpiece view` (headpiece
  icon, `href="/headpiece"`) then `Dashboard` (`href="/"`, left-arrow icon). Headpiece
  (`variant="headpiece"`): quiet `Pointer view` (pointer icon, `href="/pointer"`) then
  `Dashboard` (`href="/"`, left-arrow icon). Actions carry visible text labels and use
  `--control-height`.
- The descriptor is hidden below 720px. Height at least `--header-height` (64px), bottom
  border, page background. At or below 720px the header stacks the brand row above a
  right-aligned action row whose buttons wrap: model headers (two actions) are 72px tall at
  390px, and the home header (three actions) is 116px (two action rows); at 320px the model
  actions wrap to two rows (≈116px) and home actions to three rows (≈160px). No
  horizontal scrolling at any width.

### AppFooter (`AppFooter.tsx` / `AppFooter.module.css`)

- Anatomy: two mono environment facts, "Auris dashboard" and "Local network only".
- Stacked column below 720px (`md`) with `--spacing-4` gap; one row from 720px up.
- Top border only, `--spacing-16` block padding, `--gutter` inline padding; bottom padding
  respects `env(safe-area-inset-bottom)`. Not interactive.

### Icon (`Icon.tsx` / `Icon.module.css`)

- One inline SVG component with a `name` prop (`alert`, `check`, `info`, `eye`, `eyeOff`,
  `signOut`, `clock`, `pointer`, `headpiece`, `arrowLeft`, `dial`, `dialEmpty`) and a `size`
  prop (`sm`, `md` default, `lg`, `xl`, `fill`); the SVG is always `aria-hidden="true"`.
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

### HeadpieceStage (`HeadpieceStage.tsx` / `HeadpieceStage.module.css`)

- Anatomy: public `/headpiece` stage (`section`, labelled by "Headpiece model"), mirroring
  `PointerStage`: stage bar with `Headpiece model`, `Provisional` badge, `View preset` group
  of four `StagePreset` buttons (Front default pressed, Back, Top, Reset view); figure with
  viewport, illustration/Three.js canvas and caption; same dark surface tokens, radius,
  border, bar/caption padding, focus ring and disabled logic as `PointerStage`, with the
  bar filled `--stage-panel` in both stages.
- States: `ready` (settled default; Front/Back/Top switched in place, Reset view → Front),
  `loading` (initial route state; 20px amber spinner, serif `Preparing the headpiece model…`,
  same body copy as pointer, two skeleton bars, `role="status"`, stage `aria-busy="true"`,
  disabled presets, caption `Starting the 3D view`) and `unavailable` (`role="alert"`
  labelled by `3D view unavailable`, body copy, five essentials in order, secondary
  `Try again`, disabled presets, caption `Static summary · provisional headpiece layout`).
  Retry/focus behavior is identical to `PointerStage`: retry sets Loading and re-arms scene
  initialisation in place; success moves focus to `Headpiece model` (`tabindex="-1"`), a
  repeated failure keeps Unavailable and moves focus to `Try again`; initial load does not
  move focus; a lost WebGL context enters Unavailable.
- **Three.js geometry (provisional blockout).** Read the canonical provisional
  `electronics/headpiece/layout/headpiece-layout.json` and the provisional two-shell
  casing/strap blockout produced in lockstep with the electronics record (102 × 54 mm outer
  footprint, ~30.1 mm outer thickness front to back, 2 mm walls, split at the PCB midplane;
  Case_Front with Ø26 mm camera aperture, left USB-C opening and integral left/right strap
  keepers with 22 × 4 mm slots; Case_Back with right USB opening; four M2.5 hex bolts/nuts
  through H1–H4; casing and strap keepers are provisional, not fabrication authority; strap
  not included). Casing boss/fastener geometry from the same record: four integral Ø4.4 mm
  bosses per shell at layout H1 (5,5), H2 (91,5), H3 (5,43), H4 (91,43) — Case_Front
  z 1.6..14.1, Case_Back z -12..0; M2.5 hex bolts with head z -15.6..-14, Ø2.5 mm shank
  z -14..18.1 and nut face z 16.1..18.1. Draw all four Ø4.4 bosses and Ø2.5 shanks, not
  only the hex head/nut outlines. U1 uses its layout `body_rect` 52 × 29 mm (layout
  x 40..92, y 9.5..38.5), not the 52.55 × 29.55 mm courtyard; the body ends at x=92, flush
  with the USB footprint feature x 92..94 (USB shell drawn to the board edge), with no
  body/USB overlap. Draw the 96 × 48 × 1.6 mm carrier, CAM1 front-left (25 × 25 mm, 4.0 mm
  standoffs, 4× M2 through H5–H8, Ø10 mm lens outward, own direct left USB cable), U2
  MPU6050 above U3 HMC5883L and passives (R1/R2 DNP) front centre-right, U1 30-pin ESP32
  back centre-right (52 × 29 mm body) with antenna keep-out and own direct right USB cable, and the casing
  ghost/cutaway so electronics remain legible. CAM1 is mechanically mounted only and
  electrically isolated from the ESP32/carrier; show separate left (camera) and right
  (ESP32) direct host cables and never imply a hub or shared net. Back keeps +x screen-right
  like the pointer; front-side parts ghost dashed in Back, back-side U1 dashed in Front/Top,
  keep-out visible in all views. Re-generate scene geometry, design art and tests from the
  electronics record when it changes.
- **Static design-source art.** `viewBox="0 0 660 300"` (desktop) and half-scale mobile
  compositions (4 px/mm desktop, 2 px/mm mobile). Shows casing ghost fill/outline + inner
  wall line, strap keeper tabs and 22 × 4 mm slots, Ø26 aperture ring, left camera
  opening/cable (`--stage-front`), right ESP32 opening/cable (`--stage-tof`), hex fasteners,
  H1–H4 and H5–H8, antenna keep-out, sensors/passives and ghost hidden-side parts; Front/Top
  show the front plan (Top adds a plan centreline), Back shows Case_Back with front-side
  ghosts. Casing hardware includes the four Ø4.4 mm bosses (r 8.8 px desktop / 4.4 px
  mobile; `--stage-panel` fill, 1 px `--stage-muted` stroke, opacity 0.6, drawn before the
  hex nuts/heads) and the Ø2.5 mm bolt shanks (r 5 px desktop / 2.5 px mobile;
  `--stage-line` fill with 0.8 px `--stage-muted` stroke, at each H1–H4 centre). Both shells'
  bosses share the same layout footprint, so each view draws the near-side boss once; the
  shank is projected as its Ø2.5 mm plan circle (a static 2D plan cannot show the z-length;
  the nut bore/clearance sub-pixel differences are not separately drawn). U1 body is the
  52 × 29 mm body rect: desktop rect x 280, y 80, 208 × 116 px (SVG/FigCraft local; board
  x 120..504, y 42..234), mobile x 140, y 40, 104 × 58 px, flush with the USB shell at
  x 488..504 desktop / 244..252 mobile. Desktop-only 9px mono labels cover casing shell and
  thickness, strap keeper/slot, Ø26 aperture, CAM1, H5–H8, U1, sensors, passives, both USB
  exits and the isolation/no-hub/strap-not-included note; mobile hides illustration labels
  while descriptions, summary and readout keep every fact.
- No new tokens: casing and strap reuse `--stage-panel` (ghost/keeper fill), `--stage-muted`
  (casing/strap/ghost outlines and hidden parts), `--stage-front` (Case_Front aperture,
  camera mount/cable/left opening/Camera and Sensors swatches), `--stage-tof` (Case_Back
  opening, ESP32 cable/outline, antenna keep-out, Controller swatch), `--stage-board-edge`
  (fasteners/connectors), `--stage-bg` (slots). Copy strings are in `handoff.md` §6/§16.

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

### HeadpieceReadout (`HeadpieceReadout.tsx` / `HeadpieceReadout.module.css`)

- Mirrors `ModelReadout` anatomy and styling: `aside` labelled by `h2` "Model notes", a `dl`
  of eight rows and a closing note, visible in every stage state; card `--surface`, 1px
  `--border`, `--radius-card`, 24px padding, desktop shadow only (none at ≤720px), rows
  12px gap, terms 12px semibold `--text-muted`, values 14px/21.7 `--text`, note 14px/19.6
  `--text-muted`.
- Rows in order (copy verbatim in `handoff.md` §6/§16): Board (board swatch), Camera (front
  swatch), Camera mount (no swatch), Controller (tof swatch), Sensors (front swatch), Strap
  keepers (no swatch), USB links (no swatch), Passives (no swatch). The four swatches are
  decorative `aria-hidden` 10px squares; every fact is also in text. Desktop 346px wide /
  1225px tall in FigCraft; mobile 350px/1225px.
- Implementation is a separate `HeadpieceReadout` component (`HeadpieceReadout.tsx` /
  `HeadpieceReadout.module.css`); `ModelReadout` stays pointer-only and its rows are
  unchanged. Both content sets stay verbatim to `handoff.md` §6/§16.

### Pointer view page (`src/routes/pointer.tsx` / `pointer.module.css`)

- Route `/pointer` needs no database read and does not sit behind the admin session gate.
  It renders the light page shell (`AppHeader variant="pointer"` with `Headpiece view` and
  `Dashboard` actions, main, AppFooter) for a researcher checking the provisional pointer
  layout.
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

### Headpiece view page (`src/routes/headpiece.tsx` / `headpiece.module.css`)

- Route `/headpiece` needs no database read and does not sit behind the admin session gate.
  It mirrors `/pointer`: light shell with `AppHeader variant="headpiece"` (`Pointer view`
  and `Dashboard`), main at `--layout-max` with headpiece vertical gap (32px desktop / 24px
  mobile), page head (title `Headpiece view`, lede) and `.headpiece-layout` grid holding
  `HeadpieceStage` and `HeadpieceReadout`, then `AppFooter`.
- Route state: `view` (default `front`), `stageState` (initial `loading`) and `attempt`
  (incremented by `Try again`); `HeadpieceStage` reports `onReady`/`onUnavailable` once the
  scene settles; no dev-only state toggle. Copy is verbatim from `handoff.md` §6/§16.
- At 320px one column (stage then readout, 16px gap), SVG scales to the column width,
  labels hide, readout wraps; rem-based spacing reflows at 200% text zoom with no fixed
  state height. Desktop readout (1215px HTML / 1225px FigCraft) is taller than the stage
  in every state; mobile Unavailable grows and pushes the readout and footer down.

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
| Headpiece view page | `src/routes/headpiece.tsx` | `styles/pages/headpiece.module.css` | `div#headpiecePage` |
| HeadpieceStage | `src/components/HeadpieceStage.tsx` | `styles/components/HeadpieceStage.module.css` | `section#headpieceStage` |
| HeadpieceReadout | `src/components/HeadpieceReadout.tsx` | `styles/components/HeadpieceReadout.module.css` | `aside#headpieceReadout` |

`/headpiece` selector mapping (design source classes → implementation):

| Design source class | Implementation selector / component |
| --- | --- |
| `.page.page-headpiece` | `div#headpiecePage` in `headpiece.module.css` |
| `.headpiece-main`, `.headpiece-layout` | `main#headpieceMain`, `div#headpieceLayout` |
| `.page-head`, `.page-title`, `.page-lede` | page head elements (title `Headpiece view` + lede) |
| `.headpiece-stage` | `section#headpieceStage` in `HeadpieceStage.module.css` |
| `.stage-bar`, `.stage-heading`, `.stage-title`, `.stage-badge`, `.stage-presets`, `.stage-preset`, `.stage-figure`, `.stage-viewport`, `.stage-art`, `.stage-state`, `.stage-fallback`, `.fallback-facts`, `.stage-caption`, `.stage-labels`, `.stage-label` | same shared stage anatomy as `/pointer`; `HeadpieceStage` uses `div#stageBar`, `h2#stageTitle`, `div#stagePresets`, `button#stagePreset`, `figure#stageFigure`, viewport/fallback/caption in its own module |
| `.headpiece-readout` | `aside#headpieceReadout` in `HeadpieceReadout.module.css` |
| `.readout-title`, `.readout-list`, `.readout-row`, `.readout-term`, `.readout-value`, `.readout-swatch`, `.readout-note` | `h2#readoutTitle`, `dl#readoutList`, repeated `.readoutRow` groups, `.readoutTerm`, `.readoutValue`, `.readoutSwatch` (`.board` / `.tof` / `.beam` / `.front`), `.readoutNote` |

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

`AppHeader` accepts `variant` (`"home"` default, `"pointer"`, `"headpiece"`), `signedIn` and
`onSignOut`; the home variant renders quiet `Pointer view` and `Headpiece view` links before
`Sign out`/`Sign in`; the pointer variant renders `Headpiece view` then `Dashboard`; the
headpiece variant renders `Pointer view` then `Dashboard`. `AppFooter`, `Button`, `Spinner`
and `Icon` are reused unchanged apart from `Icon` gaining `pointer`, `headpiece` and
`arrowLeft` names (the headpiece icon is the headband/ear-cup glyph with a small camera
mark). Repeated presets and readout rows use the shared component or shared row markup,
never flat duplicates.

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

  /* Color: dark stage (/pointer and /headpiece; never applied to light surfaces) */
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

- **Pages:** `Design System` (3,076 layers: 645 frames, 296 instances, 796 text, 613
  rectangles, 268 vectors, 310 ellipses, 125 components, 23 component sets; includes the
  pointer and headpiece view specimens and the `StagePreset`, `PointerStage`,
  `HeadpieceStage`, `PointerReadout`, `HeadpieceReadout`, `PointerShell`, `HeadpieceShell`
  and `HeadpieceStageArt` sets) and `Screens` (2,337 layers: 750 frames, 402 instances, 699
  text, 172 vectors, 100 ellipses, 214 rectangles; route frames `/login · Desktop 1280`,
  `/login · Mobile 390`, `/ · Desktop 1280`, `/ · Mobile 390`, `/pointer · Desktop 1280`,
  `/pointer · Mobile 390`, `/headpiece · Desktop 1280`, `/headpiece · Mobile 390`, each
  containing its state frames, default state first).
- **Variables (collection `Auris`, mode `Light`, 110 — unchanged):** `color/*` (43: the 28
  light semantic colour tokens above plus the 15 `color/stage-*` tokens), `type/*` (19:
  sizes, leading, weights, tracking, measure), `space/spacing-*` (12), `size/*` (10),
  `radius/*` (4), `motion/duration-*` (5), `motion/ease-*` (3), `layout/*` (4),
  `breakpoint/*` (5), `font/*` (3), `elevation/shadow-*` (2). Colour variables are bound on
  the palette swatches (43 swatches, including the 15 stage swatches) and on the pointer and
  headpiece component layers (including the headpiece casing, strap keepers, apertures,
  openings, fasteners and USB links; no new variables were added for the casing); the
  remaining illustration shadows use literal black opacity.
- **Text styles (13):** unchanged (`Type/Display` … `Type/Meta`). Pointer and headpiece
  stage, art and readout layers carry per-layer font properties matching the CSS rules
  (Georgia 22/28.6 title, 14/21.7 values, 12/18.6 terms, 9px illustration labels, 11px
  badge).
- **Effect styles (2):** `Elevation/Card`, `Elevation/Raised` matching `--shadow-card` and
  `--shadow-raised`; mirror effects appear on desktop `LoginCard`, both `SessionGate`
  variants, the desktop `PointerReadout` and the desktop `HeadpieceReadout` cards (mobile
  readouts have no shadow).
- **Component sets (23 sets; 123 variants plus 2 standalone components `Wordmark` and
  `Spinner`; 125 components, 148 `component.list` entries):** `Draw/Icon` (10: Alert, Check,
  Info, Eye, EyeOff, SignOut, Clock, Pointer, Headpiece, ArrowLeft), `Draw/Dial` (2),
  `Primitive/Skeleton` (4), `Core/Button` (19), `Core/TextField` (10), `Core/Alert` (6),
  `Domain/EmptyState` (2), `Domain/SessionGate` (2), `Core/LoginCard` (12),
  `Domain/LoginShell` (2), `Domain/SkeletonList` (2), `Layout/AppHeader` (8:
  Action=Sign out/Sign in/Pointer/Headpiece × Descriptor=Shown/Hidden), `Layout/AppFooter`
  (2), `Layout/AppShell` (4), and the pointer and headpiece sets:
  - `Draw/PointerStageArt` (6): `View=Front, Top, Back` × `Viewport=Desktop, Mobile`;
    660×300 desktop and 330×150 mobile vector compositions (unchanged pointer casing pass).
  - `Core/StagePreset` (6): `State=Default, Hover, Active, Focus, Disabled,
    ActiveDisabled`; 40px high, 4px radius, stage tokens bound to fills, strokes and label.
  - `Domain/PointerStage` (6): `State=Ready, Loading, Unavailable` ×
    `Viewport=Desktop, Mobile`; desktop 670×446, mobile 350×346 Ready/Loading and 350×609
    Unavailable. Stage bars now bind `--stage-panel` fill.
  - `Domain/PointerReadout` (2): `Viewport=Desktop, Mobile`; 346×856 / 350×856; desktop
    shadow only.
  - `Layout/PointerShell` (2): `Viewport=Desktop, Mobile`; AppHeader `Action=Pointer`
    instance, main with page head and named `Content` slot, AppFooter instance.
  - `Draw/HeadpieceStageArt` (6): `View=Front, Top, Back` × `Viewport=Desktop, Mobile`;
    660×300 desktop and 330×150 mobile compositions (Front/Top 81/82 layers, Back 101 layers
    desktop; 54/55/78 layers mobile). Each view draws the provisional two-shell casing
    ghost: 102 × 54 mm outer footprint, 2 mm wall inner line, dashed `--stage-muted` outer
    outline and `--stage-panel` fill; integral left/right strap keepers with 22 × 4 mm
    slots; four Ø4.4 mm bosses (`Boss H1–H4` ellipses, 17.6 × 17.6 px desktop / 8.8 × 8.8 px
    mobile, `--stage-panel` fill, 1 px `--stage-muted` stroke, opacity 0.6) and Ø2.5 mm bolt
    shanks (`Shank H1–H4` ellipses 10 × 10 px desktop / 5 × 5 px mobile, `--stage-line`
    fill, 0.8 px `--stage-muted` stroke; Back's `Bolt shank H1–H4` ellipses); hex nuts
    (Front/Top) / bolt heads (Back) at H1–H4; Ø26 aperture over CAM1 (solid `--stage-front`
    on Front/Top, dashed ghost on Back); left camera USB opening and cable; right ESP32 USB
    opening and cable; H5–H8; antenna keep-out; U2/U3; passives with R1/R2 DNP labels;
    hidden-side parts dashed. Front/Top solid camera + sensors + cable, ghost U1 body rect
    (280, 80, 208 × 116 px desktop; 140, 40, 104 × 58 px mobile); Back solid Case_Back/ESP32
    body rect/U1 USB shell flush at 488..504 desktop / 244..252 mobile, ghost front side;
    Top adds a plan centreline. Mobile variants omit illustration labels.
  - `Domain/HeadpieceStage` (6): `State=Ready, Loading, Unavailable` ×
    `Viewport=Desktop, Mobile`. Desktop 670×446 Ready/Loading and 670×557 Unavailable
    (longer casing/strap facts); Mobile 350×346 Ready/Loading and 350×789 Unavailable.
    Ready composes the Front `Draw/HeadpieceStageArt` instance and four `Core/StagePreset`
    instances (Front active); Loading composes spinner, two skeleton bars and disabled
    presets; Unavailable composes five casing/strap fallback facts and a `Core/Button`
    secondary `Try again` instance with disabled presets.
  - `Domain/HeadpieceReadout` (2): `Viewport=Desktop, Mobile`; 346×1225 desktop and
    350×1225 mobile; eight rows (Board, Camera, Camera mount, Controller, Sensors, Strap
    keepers, USB links, Passives), four swatches (Board, Camera, Controller, Sensors) and
    the provisional note; desktop shadow only.
  - `Layout/HeadpieceShell` (2): `Viewport=Desktop, Mobile`; AppHeader `Action=Headpiece`
    instance, `Headpiece view` page head and lede, named `Content` slot, AppFooter
    instance; the header `Descriptor=Hidden` variant stacks brand above wrapping actions.
  Named slots: `Layout/AppShell` `Content`, `Domain/LoginShell` `Panel`,
  `Layout/PointerShell` `Content`, `Layout/HeadpieceShell` `Content`. Variant property names
  mirror the CSS variants and viewports: `Variant` (Primary, Secondary, Quiet), `State`,
  `Kind`, `Tone`, `Size` (Inline, Panel), `Layout` (Row, Stacked), `Viewport` (Desktop,
  Mobile), `Action` (Sign out, Sign in, Pointer, Headpiece), `Descriptor` (Shown, Hidden),
  `Auth` (Active, Expired), `Icon`, `Dial`, `Shape`, `View` (Front, Top, Back).
- **Instances:** screens compose `LoginShell` → `LoginCard`, `AppShell` → `AppHeader`,
  `EmptyState`, `SkeletonList`, `Alert`, `SessionGate`, `AppFooter`, `PointerShell` →
  `AppHeader` (`Action=Pointer`) + `PointerStage` + `PointerReadout` + `AppFooter`, and
  `HeadpieceShell` → `AppHeader` (`Action=Headpiece`) + `HeadpieceStage` +
  `HeadpieceReadout` + `AppFooter`; the stages compose `Core/StagePreset` and the
  `Draw/PointerStageArt` / `Draw/HeadpieceStageArt` instances. Home headers include the
  three-action row (`Pointer view`, `Headpiece view`, session action). Nothing is pasted as
  a flat copy.
- **Screens route-frame sizes:** `/login · Desktop 1280` 1280×4524; `/login · Mobile 390`
  390×4526; `/ · Desktop 1280` 1280×2528; `/ · Mobile 390` 390×2736 (all four 612-high
  states after the 116px mobile header); `/pointer · Desktop 1280` 1280×3852;
  `/pointer · Mobile 390` 390×5207 (Ready/Loading 1584, Unavailable 1847 after the 72px
  mobile header); `/headpiece · Desktop 1280` 1280×5034 (Ready/Loading/Unavailable
  1614 each); `/headpiece · Mobile 390` 390×6569 (Ready/Loading 1978, Unavailable 2421).

**FigCraft-specific substitutions (not token changes):**

- Fonts are the locally available Georgia, Noto Sans and Liberation Mono in place of the
  CSS system stacks; the exported token stacks above stay authoritative for the product.
- Interaction states are static variants; durations, easings and breakpoints are recorded
  as variables and specimens but the file does not animate or link prototypes.
- Viewport variants are fixed Desktop 1280 and Mobile 390 frames; 320px, `sm`, `md` and
  `lg` behaviour is defined by the breakpoint table and handled in the HTML/implementation.
- The pointer and headpiece Ready stages are static vector illustrations in place of the
  live Three.js canvas; the six variants of each `Draw/*StageArt` set cover Front, Top and
  Back on both viewports, while the route frames' Ready state composes the default Front
  view and the HTML design source is the interactive view-switching reference. The headpiece
  casing and strap keeper geometry is a provisional blockout; update the art from the
  electronics casing record when it changes.
- Mobile FigCraft frames use the existing 350px content width (20px side gutter) and the
  scaffold mobile shell convention. The HTML design source simulated inside a wider browser
  window derives its gutter from the outer `vw` and measures 308px content; at a real 390px
  product viewport the gutter is 16px and content is 358px. The headpiece desktop readout is
  1225px tall in FigCraft versus 1215px in the HTML design source from local font metrics
  and wrapping; the mobile simulated HTML readout is 1339px because its narrower 308px
  column wraps more lines. The HTML headpiece stage is 447px Ready/Loading and 552px
  Unavailable desktop (FigCraft 446/557); mobile simulated HTML 366/347/838 (FigCraft
  346/346/789). Mobile header rows: FigCraft Home Hidden 390×116 with two action rows and
  Pointer/Headpiece Hidden 390×72 with one action row, matching the HTML container-query
  stacking rules.
- The empty-state dial instances are scaled from 120px to 64px (Row) and 48px (Stacked);
  strokes scale with the vector as they do in the HTML SVG.
- The live stages' per-view camera fitting, projected HTML label overlay, data-only DNP
  and antenna keep-out decisions, headpiece casing/strap Three.js geometry and
  renderer-failure alert/retry focus behavior are runtime implementation details recorded in
  `handoff.md` §15.8 and §16.8; the FigCraft stages remain static vector art.

## Surface state inventory

| Surface | States designed in the design source |
| --- | --- |
| `/login` | default, validation error, pending submit, authentication error, server unavailable, success transition |
| `/` (home) | empty (default/no data), loading, read error / backend unavailable, session expired gate |
| `/pointer` | ready (default settled state; Front/Back/Top view presets and Reset view in the HTML), loading (initial state until the renderer is ready), WebGL/renderer unavailable fallback (`role="alert"`) with `Try again` (retries in place) |
| `/headpiece` | ready (default settled state; Front/Back/Top view presets and Reset view in the HTML; static provisional casing/strap art in FigCraft), loading (initial state until the renderer is ready), WebGL/renderer unavailable fallback (`role="alert"`, casing/strap essentials) with `Try again` (retries in place) |

Planned later, not designed now: home with test sessions, session detail, live hardware
data/device status, audit history. They extend this system; they do not replace it. The
`/pointer` and `/headpiece` stages are provisional models, not live hardware data.
