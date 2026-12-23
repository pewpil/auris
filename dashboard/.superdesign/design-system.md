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

The scaffold ships **one theme: light**. Dark mode is not designed or implemented, so it is not
in the design source; the token layer is theme-ready if it is added later. The justification is
the working context: an administrator reads forms, counts, and error text in a lit room, and the
future 3D stage supplies the only dark region the interface needs.

`color-scheme: light` is set on the root. Do not add a dark stylesheet until dark screens are
designed in `dashboard/.superdesign/` as well.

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
- Contrast pairs are listed in the colour table; any new pair must be measured before use.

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

- Anatomy: wordmark, descriptor, sign-out control.
- No navigation items until routes exist. The descriptor is hidden below 720px.
- Height `--header-height`, bottom border, page background.

### AppFooter (`AppFooter.tsx` / `AppFooter.module.css`)

- Anatomy: two mono environment facts, "Auris dashboard" and "Local network only".
- Stacked column below 720px (`md`) with `--spacing-4` gap; one row from 720px up.
- Top border only, `--spacing-16` block padding, `--gutter` inline padding; bottom padding
  respects `env(safe-area-inset-bottom)`. Not interactive.

### Icon (`Icon.tsx` / `Icon.module.css`)

- One inline SVG component with a `name` prop (`alert`, `check`, `info`, `eye`, `eyeOff`,
  `signOut`, `clock`, `dial`, `dialEmpty`) and a `size` prop (`sm`, `md` default, `lg`,
  `xl`, `fill`); the SVG is always `aria-hidden="true"`.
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

- **Pages:** `Design System` (specimens and component gallery) and `Screens` (route frames
  `/login · Desktop 1280`, `/login · Mobile 390`, `/ · Desktop 1280`, `/ · Mobile 390`, each
  containing its state frames, default state first).
- **Variables (collection `Auris`, mode `Light`, 95):** `color/*` (the 28 semantic colour
  tokens above), `type/*` (sizes, leading, weights, tracking, measure), `space/spacing-*`,
  `size/*`, `radius/*`, `motion/duration-*`, `motion/ease-*`, `layout/*`, `breakpoint/*`,
  `font/*`, `elevation/shadow-*`. Colour variables are bound on the palette swatches;
  component fills carry the resolved hex values.
- **Text styles (13):** `Type/Display` (Georgia 48/52/-0.72), `Type/Page title`
  (Georgia 44/48/-0.66), `Type/Card title` (Georgia 28/34/-0.28), `Type/Empty title`
  (Georgia 28/36/-0.28), `Type/Gate title` (Georgia 22/29/-0.22), `Type/Wordmark`
  (Georgia 22/22/-0.22), `Type/Lede` (Noto Sans 18/28), `Type/Body` (Noto Sans 16/25),
  `Type/Body small` (Noto Sans 14/20), `Type/Label` (Noto Sans Medium 14/20),
  `Type/Alert title` (Noto Sans Semi Bold 14/20), `Type/Button` (Noto Sans Medium 14/14),
  `Type/Meta` (Liberation Mono 12/17/+0.48).
- **Effect styles (2):** `Elevation/Card`, `Elevation/Raised` matching `--shadow-card` and
  `--shadow-raised`.
- **Component sets (14):** `Draw/Icon`, `Draw/Dial`, `Primitive/Skeleton`, `Core/Button`,
  `Core/TextField`, `Core/Alert`, `Domain/EmptyState`, `Domain/SessionGate`,
  `Domain/SkeletonList`, `Domain/LoginCard`, `Domain/LoginShell`, `Layout/AppHeader`,
  `Layout/AppFooter`, `Layout/AppShell`, plus single components `Wordmark` and `Spinner`.
  Variant property names mirror the CSS variants and viewports: `Variant` (Primary,
  Secondary, Quiet), `State` (Default, Hover, Focus, Active, Disabled, Loading, Success),
  `Kind` (Text, Password), `Tone` (Danger, Success, Info), `Size` (Inline, Panel),
  `Layout` (Row, Stacked), `Viewport` (Desktop, Mobile), `Action` (Sign out, Sign in),
  `Descriptor` (Shown, Hidden), `Auth` (Active, Expired), `Icon`, `Dial`, `Shape`.
  `Layout/AppShell` exposes a named `Content` slot and `Domain/LoginShell` a `Panel` slot.
- **Instances:** screens compose `LoginShell` → `LoginCard`, `AppShell` → `AppHeader`,
  `EmptyState`, `SkeletonList`, `Alert`, `SessionGate`, `AppFooter`; nothing is pasted as a
  flat copy.

**FigCraft-specific substitutions (not token changes):**

- Fonts are the locally available Georgia, Noto Sans and Liberation Mono in place of the
  CSS system stacks; the exported token stacks above stay authoritative for the product.
- Interaction states are static variants; durations, easings and breakpoints are recorded
  as variables and specimens but the file does not animate or link prototypes.
- Viewport variants are fixed Desktop 1280 and Mobile 390 frames; 320px, `sm`, `md` and
  `lg` behaviour is defined by the breakpoint table and handled in the HTML/implementation.
- The empty-state dial instances are scaled from 120px to 64px (Row) and 48px (Stacked);
  strokes scale with the vector as they do in the HTML SVG.
- See `handoff.md` §14 for the full mapping, state table, deviations and verification.

## Surface state inventory

| Surface | States designed in the scaffold |
| --- | --- |
| `/login` | default, validation error, pending submit, authentication error, server unavailable, success transition |
| `/` (home) | empty (default/no data), loading, read error / backend unavailable, session expired gate |

Planned later, not designed now: home with test sessions, session detail, live 3D
visualisation, device status, audit history. They extend this system; they do not replace it.
