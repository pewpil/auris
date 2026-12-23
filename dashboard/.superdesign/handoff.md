# Auris dashboard design handoff — scaffold slice

This is the first design pass for the Auris dashboard. It establishes the design system and
the initial screen set the frontend can build now: sign-in (session gate) and the
authenticated home shell. Future test-administration screens and Three.js visualisation
surfaces extend this system; they are not designed in this slice.

## 1. Goal, audience, constraints

**Goal.** Give a researcher a calm, trustworthy console for administering Auris navigation
tests from another machine on the local network: sign in, see whether test sessions exist,
and recover cleanly when something is down or the session has ended.

**Audience.** Researchers and lab assistants running test sessions with participants present
and waiting. They use the dashboard in short bursts between tasks, often on a laptop or tablet
at the test bench, and need to read state at a glance and recover without hunting.

**Constraints.**

- Local-network-only web GUI; never exposed to the internet. No third-party network assets:
  fonts are local/system stacks, icons are inline SVG.
- Solid 2.0 SSR, CSS Modules plus design tokens as CSS custom properties (see
  `.opencode/dashboard-guidelines.md`).
- Local admin login, PostgreSQL/Prisma backend, GraphQL endpoint. The UI calls server
  functions; Zustand and client state libraries are not used.
- No existing brand assets, logo, or product copy beyond the name "Auris". A plain text
  wordmark is used; no logo is invented.
- The scaffold's interface stays small and honest: no invented features, no navigation item
  without an implemented or explicitly planned route.
- Light theme only; see §2 for rationale.

## 2. Recommended direction, rationale, alternatives

**Direction: a calm measuring instrument.** The dashboard borrows the vocabulary of the
hardware it administers — an azimuth dial with tick marks, a single amber beam point,
tabular figures, a serif voice for the product and sans for the interface — and uses it
quietly. Surfaces are warm-neutral and low-chroma; ink is a near-black green; the amber
accent appears only at the focus ring and as the beam point on the dial. Primary actions are
ink, not amber.

The memorable moment is the **azimuth dial** on the sign-in page: a single beam at an angle
with an amber landing point, echoing what Auris actually does (sweep the beam, hear the
point). Everything around it is restrained: a plain serif headline, one card, one button.
On the home page the same dial shrinks to a faint "no data" mark, which keeps the system
recognisable without demanding attention during administration.

**Why light only.** The administrator works in a lit room with forms and error text. The
future Three.js visualisations are dark stages embedded inside this shell; the shell's job
is to stay quiet around them. The token layer is theme-ready if dark mode is requested
later, but dark screens would need their own design pass and must be added to
`dashboard/.superdesign/` before implementation.

**Type.** System serif stack (`"Iowan Old Style"`, Palatino, Georgia, `ui-serif`) for the
wordmark, display headline, card/empty/gate titles; system sans for controls and body;
system mono for footer environment facts. The serif is what makes the product feel like an
instrument label from a lab notebook rather than a generic analytics dashboard, and it costs
no network request. Where no serif is installed the system serif fallback keeps the
contrast in voice.

**Alternatives considered.**

- *Neutral utility dashboard* (grey cards, blue accent, Inter-like sans). Rejected: correct
  but anonymous, and it would drift toward the SaaS-card look the project guidelines warn
  against. It also gives no visual connection to sound-and-direction testing.
- *Dark "lab console" everywhere*. Rejected: harder to read forms and recovery text in a lit
  room, and it would compete with the future 3D stage. Dark is reserved for the stage.
- *Amber primary buttons*. Rejected: amber at button size reads as a warning and loses its
  meaning as the beam/focus signal. Ink buttons keep the accent scarce.
- *Sidebar navigation with placeholder items*. Rejected: the scaffold has only two routes;
  a sidebar would be dead navigation.

## 3. Files

| File | Role |
| --- | --- |
| `dashboard/.superdesign/design-system.md` | Concrete tokens, type, spacing, motion, component rules, CSS Module contract, exact token CSS export. |
| `dashboard/.superdesign/auris-dashboard.design.html` | Canonical visual design source: shared SVG sprite, component specimens, two route frames with switchable states and viewport sizes. Self-contained, no external assets. |
| `dashboard/.superdesign/auris-dashboard.figcraft` | Native FigCraft document: variables, text/effect styles, component library with variants and instances, and the `Screens` route frames with every desktop/mobile state. Visual design, components, variables and assets only; specs stay in these `.md` records. |
| `dashboard/.superdesign/handoff.md` | This implementation record. |

## 4. Screen and state inventory

Both route frames live in `auris-dashboard.design.html` under the **Screens** heading. Each
frame has a state selector (a `role="group"` of toggle buttons) and a Desktop/Mobile
viewport selector. The frame starts in its default state; the tab labels mirror the state.

### 4.1 `/login` — `#frame-login`

Default state: **Default** (empty form).

| State (tab) | `data-state` | Trigger in the GUI | What is shown |
| --- | --- | --- | --- |
| Default | `default` | First visit to `/login` with no session | Empty username and password, hint under username, primary "Sign in". |
| Validation | `validation` | Submit with a missing field | Username and/or password border goes danger; error text with icon replaces the hint; submit stays enabled so the user can correct and retry. |
| Signing in | `pending` | Submit with valid fields while the request is in flight | Fields and toggle disabled, values retained, submit shows spinner + "Signing in…" with `aria-busy="true"`; no error alert. |
| Wrong password | `auth` | Server returns bad credentials | Values retained except the password (recommended: clear password, keep username, focus password); danger alert above the submit: "That username and password don't match. Try again." |
| Server unreachable | `server` | Request fails, times out, or the service returns 5xx | Values retained; danger alert: "Can't reach the dashboard service. Check that it's running on this network, then try again." Submit re-enabled. |
| Success | `success` | Server confirms the session | Success alert "Signed in. Opening the dashboard…", button becomes check + "Signed in", controls disabled, then navigate to `/`. |

The password toggle is present in every state at the field's control height target:
40×40px at fine pointer and 44×44px under `pointer: coarse`. There is no
"remember me" control and no "forgot password" link (not supported by the local admin login).

### 4.2 `/` — `#frame-home`

Default state: **Empty** (signed in, no test sessions).

| State (tab) | `data-state` | Trigger in the GUI | What is shown |
| --- | --- | --- | --- |
| Empty | `empty` | Signed in, session list loads and is empty | Shell with wordmark, "Test administration", "Sign out"; title "Test sessions", lede; dial mark + "No test sessions yet" + support copy. |
| Loading | `loading` | Route resolves, list read pending | Same shell and heading; 3 skeleton rows with visually hidden "Loading test sessions" status; `aria-busy="true"` on the content region. |
| Can't load | `error` | List read fails or backend unavailable | Same shell and heading; danger panel with title, explanation, and "Try again" button. Sign out still available. |
| Session ended | `expired` | Session expired or revoked while on the page | Shell stays, header action becomes "Sign in"; a SessionGate panel replaces the content: clock mark, "Your session ended", "Sign in again to continue.", "Sign in". |

There is no session-with-data state in this slice: the backend exposes no session data yet.
When it does, the empty state's slot becomes the list and the loading skeleton is replaced
with row skeletons of the same height.

**State switching and reflow.** States are switched with the tab buttons at the top of each
frame (inline JS, no dev-only controls in the GUI). The design file toggles `hidden` on
`[data-when]` elements, sets values for `[data-value-when]`, and applies attributes/classes
for `[data-attr-when]` / `[data-class-when]`. In the product, render only the current state's
content; the shell is `min-height: 100dvh` with `main` growing, and each state's content is
auto-height, so a shorter error or gate state moves the footer up rather than leaving blank
space. The design frames use a shorter minimum height to make that reflow visible. No hidden
page-level variant is needed because each state lives in the same auto-height column.
Breakpoint behaviour must still be checked per state: the design source provides Desktop
and Mobile for each state.

## 5. Responsive behaviour

Named breakpoints are defined in `design-system.md` (§ Layout and breakpoints): base
(320–479px), `sm` 480px, `md` 720px, `lg` 1024px, `xl` 1280px.

- **Sign-in.** Below 1024px (`lg`) the identity column and the form stack: wordmark and
  "Test administration" at the top, headline and lede, then the card. The azimuth dial is
  hidden below `lg` so the form stays above the fold. The card loses its shadow and its
  padding drops to 24px below 720px (`md`). At 320px everything is one column with a 20px
  page gutter; headline drops to `--text-2xl`.
- **Home shell.** Header always shows wordmark and "Sign out"; the "Test administration"
  descriptor hides below 720px (`md`). Footer stacks to two lines below 720px. The empty
  state stacks the dial mark above the copy below 720px. The gate card takes full width with
  24px padding.
- **Layout width.** Content caps at `--layout-max` (70rem) with `--gutter`
  (`clamp(1rem, 4vw, 2.5rem)`). The design source emulates viewports with container queries
  at 45rem so both viewport sizes can be inspected inside one browser window; the
  implementation uses media queries at the same widths.
- **Safe areas and reflow.** Page shells use `padding-inline: max(var(--gutter), env(safe-area-inset-left))`
  and the footer adds `env(safe-area-inset-bottom)`. Spacing is in rem so 200% text zoom
  grows the layout; inputs stay 16px so iOS does not zoom on focus. Long alert text wraps.

## 6. Copy strings (verbatim)

All route copy is **proposed scaffold copy** because the project has no existing product
copy. Treat it as placeholder pending content approval. Strings marked **†** are the ones
most likely to change with the real product voice; the rest are functional.

### Sign-in

| Element | Copy |
| --- | --- |
| Wordmark | `Auris` |
| Masthead note | `Test administration` |
| Display headline † | `Sign in to run test sessions.` |
| Lede † | `Auris turns the space ahead into sound. The dashboard runs on this local network.` |
| Card title | `Sign in` |
| Card support | `Use the local administrator account.` |
| Field label | `Username` |
| Username hint | `The name you sign in with.` |
| Username error | `Enter your username.` |
| Field label | `Password` |
| Password toggle label | `Show password` / `Hide password` (accessible name, changes with `aria-pressed`) |
| Password error | `Enter your password.` |
| Auth error | `That username and password don't match. Try again.` |
| Server error | `Can't reach the dashboard service. Check that it's running on this network, then try again.` |
| Success | `Signed in. Opening the dashboard…` |
| Submit label | `Sign in` |
| Pending label | `Signing in…` |
| Success label | `Signed in` |

### Home

| Element | Copy |
| --- | --- |
| Wordmark | `Auris` |
| Header descriptor | `Test administration` |
| Header action | `Sign out` (header action in Session ended state: `Sign in`) |
| Page title | `Test sessions` |
| Page lede † | `Administer Auris navigation tests from this dashboard.` |
| Empty title | `No test sessions yet` |
| Empty body † | `Sessions you run from this dashboard will appear here.` |
| Loading (visually hidden status) | `Loading test sessions` |
| Error title | `Can't load test sessions` |
| Error body | `The dashboard service didn't answer. Check that it's running on this network, then try again.` |
| Error action | `Try again` |
| Gate title | `Your session ended` |
| Gate body | `Sign in again to continue.` |
| Gate action | `Sign in` |
| Footer left | `Auris dashboard` |
| Footer right | `Local network only` |

Design-source-only labels (not product copy): state tab labels ("Default", "Validation",
"Signing in", "Wrong password", "Server unreachable", "Success", "Empty", "Loading",
"Can't load", "Session ended"), "Desktop", "Mobile", "Components", "Screens", "Route".

## 7. Component inventory

Component names map to implementation files as in the CSS Module contract
(`design-system.md`). "Route instances" counts instances across `/login` and `/` only;
the "Specimen" column counts the component library on the same page.

| Component | Variants | Key properties | Route instances | Specimen |
| --- | --- | --- | --- | --- |
| `Wordmark` | — | size inherits; plain text | 2 (login masthead, home header) | 1 |
| `Button` | `primary`, `secondary`, `quiet`; `block`; `loading` (`aria-busy`); native `disabled` | `type`, `disabled`, `loading`, `icon` slot | 5 (login submit, home sign-out, home sign-in, gate sign-in, try again) | 13 |
| `TextField` | default, focus, invalid, disabled, with hint, password with toggle | `id`, `name`, `type`, `label`, `value`, `autocomplete`, `hint`, `error`, `disabled`, `showPassword`, `onTogglePassword` | 2 (username, password) plus 2 toggle buttons inside password field | 6 |
| `Alert` | `danger`, `success`, `info`; `panel` (page-level) | `title?`, text, `role` (`alert`/`status`), optional children (action) | 4 (login auth, login server, login success, home error panel) | 3 |
| `EmptyState` | default; stacked on mobile | `title`, body, optional mark, optional action slot | 1 (home) | 1 |
| `SessionGate` | default | `title`, body, action label/target | 1 (home expired) | 0 |
| `LoginCard` | default | children; state comes from the form | 1 (login) + form | 0 |
| `AppHeader` | signed-in / signed-out (action swap) | `signedIn` | 1 per home state | 0 |
| `AppFooter` | default | — | 1 per home state | 0 |
| `AppShell` | default | children | wraps home page | 0 |
| `Spinner` | default | inherits `currentColor`, 1em | 1 (pending submit) | 1 |
| `Skeleton` | `line` (`short`/`medium`/`long`), `dot` | decorative (`aria-hidden`) | 9 (3 rows × dot + 2 lines) | 9 |
| `Icon` (`Icon.tsx`) | inline SVG marks | `name` (`alert`, `check`, `info`, `eye`, `eyeOff`, `signOut`, `clock`, `dial`, `dialEmpty`); `size` (`sm`, `md` default, `lg`, `xl`, `fill`); always `aria-hidden="true"` | 9 icons + 1 dial | 6 |

**Deliberate one-offs** (live in the page module, not a shared component):

- The sign-in identity column: display headline, lede, and the azimuth dial. They exist only
  on `/login`; extracting a component would add props with a single caller.
- The home page heading (`h1` "Test sessions" + lede) and the page shell's footer fact line.
- The password toggle is part of `TextField` anatomy rather than a standalone Button variant.
- The skeleton row geometry (dot + two lines) belongs to the home page; `Skeleton` is only
  the bar primitive.

No repeated element is a flat copy in the design source: wordmark, button, field, alert,
empty state, gate, skeleton bar, spinner, and icons all use shared classes/symbols; the two
route frames share every component's CSS.

## 8. Token and CSS variable mapping

The exact custom properties to export are in `design-system.md` § Token export. Summary:

- **Colour**: `--bg`, `--surface`, `--surface-sunken`, `--text`, `--text-muted`,
  `--text-subtle`, `--border`, `--border-strong`, `--action`, `--action-hover`,
  `--action-active`, `--on-action`, `--accent`, `--accent-bright`, `--accent-tint`,
  `--danger*`, `--success*`, `--info*` (mark, text, tint, border), `--focus`.
- **Type**: `--font-sans`, `--font-serif`, `--font-mono`, `--text-xs`…`--text-3xl`,
  `--leading-*`, `--weight-*`, `--tracking-*`, `--measure`.
- **Space**: `--spacing-4`…`--spacing-96`.
- **Size/shape**: `--control-height`, `--control-height-lg`, `--target-min`, `--icon-*`,
  `--border-width`, `--ring-width`, `--ring-offset`, `--radius-*`, `--shadow-card`,
  `--shadow-raised`.
- **Motion**: `--duration-*`, `--ease-*`, `--stagger-step`.
- **Layout**: `--layout-max`, `--gutter`, `--header-height`, `--form-max`.
- **Media**: `prefers-reduced-motion: reduce` collapses durations; `pointer: coarse` raises
  `--control-height` to 2.75rem.

Mapping from design-source classes to implementation selectors (examples):

| Design source | Implementation |
| --- | --- |
| `.button.primary` | `button#button.primary, a#button.primary` in `Button.module.css` |
| `.field` / `.input` / `.field-error` | `div#field` / `input#fieldInput` / `p#fieldError` |
| `.alert.danger.panel` | `div#alert.danger.panel` |
| `.empty` | `section#emptyState` |
| `.gate` | `section#sessionGate` |
| `.login-card` | `section#loginCard` |
| `.app-header` | `header#appHeader` |
| `.page.page-login` | `main#loginPage` |
| `.page.page-home` | `div#appShell` + `main#homePage` |

The design source uses a container query at 45rem only to let one browser window show both
viewports; the product uses media queries at the named breakpoints (720px, 1024px).

## 9. Accessibility notes

- **Focus order.** `/login`: masthead (non-interactive) → Username → password toggle (after
  the password input in DOM order, visually inside the field) → Password → Sign in. The
  error alert is not focusable; it is announced via `role="alert"`. `/`: Sign out / Sign in
  in the header → (error state) Try again; (expired) Gate "Sign in". No focus traps, no
  skip link needed for two controls; add a skip link when navigation grows.
- **Focus visibility.** `:focus-visible` only, 3px `--focus` ring with 2px offset; on invalid
  inputs the ring colour switches to `--danger` while the border is also danger-coloured.
  The password toggle uses an inset ring so it is not clipped by the field edge. Example
  static focus states are in the design source's Button specimen (`.is-focus`).
- **Contrast.** Measured pairs are in `design-system.md`; the lowest text pair is
  `--text-subtle` on `--surface` at 4.94:1 and the lowest non-text control boundary is
  `--border-strong` on `--surface` at 3.59:1. Alert text is at least 7.1:1 against its tint.
- **Labels and errors.** Every field has a persistent `<label for>`. Placeholders are not
  used. Field errors use `aria-invalid="true"` and `aria-describedby` referencing only the
  messages actually rendered (do not include the hidden error id in the default state; the
  design source keeps both ids in the DOM so states can be switched). Form-level alerts use
  `role="alert"` for errors and `role="status"` for success. On a failed submit, move focus
  to the first invalid field; for the auth and server errors keep focus in the form (or on
  the alert with `tabindex="-1"`) and keep the message immediately above the submit.
- **Buttons.** Icon + label for sign-out and sign-in controls; the avatar-less quiet button
  still has a text label. Icon-only controls (password toggle, skeleton) have accessible
  names or are `aria-hidden`.
- **Targets.** Buttons, inputs and the password toggle use `--control-height`: 2.5rem
  (40px) at fine pointer, raised to 2.75rem (44px) under `pointer: coarse`, where
  `--target-min` (44px) is the target floor for touch and standalone icon controls. At fine
  pointer the password toggle is 40×40px inside the 40px field; on coarse pointers the
  input, button and toggle all grow to 44px. The 40×40px fine-pointer toggle exceeds the
  WCAG 2.5.8 AA minimum target size (24×24 CSS px) but does not meet 44×44px; 44×44px is
  the coarse-pointer and standalone-icon project target. Raising fine-pointer controls to
  44px everywhere is a `--control-height` token change that must be applied to tokens, the
  HTML design source, the FigCraft file and the frontend in lockstep, and is not assumed
  here.
- **Loading.** Submit: `aria-busy` on the form, label changes to "Signing in…", spinner is
  `aria-hidden`, button width is stable because it is `block`. Home: content region has
  `aria-busy="true"`, skeleton is `aria-hidden`, visually hidden "Loading test sessions"
  status announces once.
- **Errors are not colour-only.** Each has an icon, a text message, and a title for
  page-level errors. Success has a check icon and text.
- **Reduced motion.** All duration tokens collapse, the spinner stops rotating (label carries
  the state), the skeleton shimmer is disabled, and no transforms are used on state changes.
- **Reflow.** Verified at 320px width for sign-in (default) and home (error); all other
  states share the same column rules. Spacing and type are rem-based for 200% zoom. The
  dial is decorative and `aria-hidden`, so hiding it on mobile loses no information.
- **Language.** `<html lang="en">`; copy uses plain words and contractions as written in §6.

## 10. Prototype and link map

| Element | Design source target | Product destination | Status |
| --- | --- | --- | --- |
| Home header "Sign out" | `#frame-login` | POST sign-out, redirect to `/login` | Route exists (login); server action to be implemented by backend |
| SessionGate "Sign in" | `#frame-login` | Link to `/login` | Route exists |
| Home header "Sign in" (expired) | `#frame-login` | Link to `/login` | Route exists |
| Sign-in success | (state change) | Client navigation to `/` after session cookie is set | Route exists |
| Sign-in form submit | (state change) | Server function; sets HTTP-only session cookie | Backend to implement |
| Sign-in "Try again" | not designed as a separate control | Resubmits the form | — |
| Header nav items | none | none | Intentionally absent; no dead links |

Planned and **not** in the design or navigation yet: session detail, live 3D visualisation,
device/hardware status, session history. Add them to `design-system.md`, this file, and the
design source together before adding navigation.

## 11. Implementation acceptance criteria

**Frontend**

- [ ] Tokens exported from `src/styles/tokens/` using the exact names in `design-system.md`;
      `src/app.css` imports them and sets `color-scheme: light`.
- [ ] One CSS Module per component/page at the mirrored path, root id camelCase, variants as
      classes, tokens only (no local hex/px values where a token exists).
- [ ] Components implemented: `Wordmark`, `Button`, `TextField`, `Alert`, `EmptyState`,
      `SessionGate`, `LoginCard`, `AppHeader`, `AppFooter`, `AppShell`, `Spinner`,
      `Skeleton`, plus a small inline SVG icon component.
- [ ] Every route state in §4 is implemented and reachable through the real conditions
      listed there; no dev-only toggle substitutes for a state.
- [ ] Copy matches §6 verbatim (subject to content approval of † strings).
- [ ] Sign-in page shows the dial only at `lg` and above; mobile stacks identity and card.
- [ ] Home shell reflows: shorter states pull the footer up; no fixed state heights.
- [ ] Password toggle switches `type`, `aria-pressed`, `aria-label`, icon; focus stays on
      the toggle. It is disabled while pending.
- [ ] On submit failure focus moves to the first invalid field (validation) or stays in the
      form (auth/server); alerts have `role="alert"`/`role="status"` as specified.
- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` pass.

**Backend**

- [ ] A server function or action handles sign-in (username/password), sign-out, and session
      lookup; failures are distinguishable as invalid credentials versus service
      unavailable so the UI can show the right alert.
- [ ] Session cookie is HTTP-only; no credentials or session tokens are logged or rendered.
- [ ] A lightweight home data read returns the session list (empty array supported) so the
      empty/loading/error states are reachable; an "has any sessions" check is sufficient
      for this slice if full list data is not ready.
- [ ] Session expiry revokes the session so `/` can render the SessionGate state.

**Tester**

- [ ] Snapshot/component tests for Button variants and loading, TextField error/hint/toggle
      association, Alert roles, and the SessionGate.
- [ ] Route tests for `/login` (default, validation, pending, auth error, server error,
      success) and `/` (empty, loading, error, expired), mocking the server functions.
- [ ] Keyboard pass: Tab order, focus ring visible on every control, Enter submits, toggle
      operates with Space/Enter, alerts announced in a screen reader (manual).
- [ ] Reflow pass at 320px and 200% text zoom; no horizontal scroll; 40px controls at fine
      pointer and 44px controls at coarse pointer, including the password toggle.
- [ ] Colour contrast spot-check against the pairs in `design-system.md`; no axe violations
      in the implemented pages.

## 12. Evidence and verification

**Design source:** `dashboard/.superdesign/auris-dashboard.design.html` (self-contained;
shared SVG sprite, CSS tokens and component styles, component specimens, `#frame-login`
and `#frame-home` route frames).

**Pages/layers:** single design page; top-level sections "Components" (7 specimens:
Wordmark, Button, TextField, Alert, EmptyState, Skeleton, Spinner) and "Screens" (two
route frames with state and viewport tabs). Route layers and their states are in §4.

**What was verified.**

- Static checks on the design file with a Python HTML parser: no unbalanced or unclosed tags,
  no duplicate `id`s, every `href="#…"` and `<use href="#…">` resolves, CSS braces balanced,
  every HTML class defined in CSS, every `data-when` / `data-*-when` token is a declared
  state, and all frame states have selectors.
- WCAG contrast computed for every semantic colour pair listed in `design-system.md`.
- Rendered in headless Chromium (Playwright's cached headless shell, 1× scale) at:
  - `/login` desktop 1280px: Default, Signing in, Wrong password;
  - `/login` mobile (390px viewport inside a 420px window): Validation, Server unreachable,
    Success;
  - `/login` 320px window: Default (reflow, no horizontal overflow);
  - `/` desktop 1280px: Empty, Loading, Can't load;
  - `/` mobile 390px viewport: Empty, Session ended;
  - `/` 320px window: Can't load (reflow, no horizontal overflow).
  Screenshots were inspected for hierarchy, spacing, state switching, and overflow.
- Confirmed by rendering: the mobile column stack, dial hidden below `lg`, error alert
  placement above the submit, pending button with spinner, success state, skeleton list,
  gate card, and the footer moving up in shorter states.

**What was not verified.**

- No real screen-reader run (NVDA/VoiceOver) and no automated axe audit; accessibility is
  specified and statically checked, not tool-audited.
- 200% text zoom was not emulated directly; verified only through rem-based spacing and the
  320px width check.
- Dark mode is intentionally not designed; not in the design source.
- Prototype links were not exercised end-to-end (they are anchor targets inside the design
  file); real routing and server actions belong to implementation.
- The design source's password toggle, form inputs, and tab buttons are visual/interaction
  demonstrations; production behavior (focus management, cookie flow, server calls) is
  specified in §9–§11, not implemented here.
- Breakpoint checks were done at 320px, 390px, and 1280px only; 720px, 1024px, and 1280px
  breakpoints follow the documented rules but were not individually screenshot-checked.

## 13. Open questions for the user

1. Approve or replace the three † copy strings (sign-in headline/lede, home lede, empty-state
   body). They are the only copy that states what Auris does.
2. Confirm light-only is acceptable for the scaffold, or request a dark shell pass.
3. Confirm the sign-in route name (`/login`) and that `/` is the authenticated home.
4. Confirm that the home data read can expose an empty session list this slice; otherwise the
   Empty state stays a designed placeholder until the first data surface exists.

## 14. FigCraft native design source (`auris-dashboard.figcraft`)

**File.** `dashboard/.superdesign/auris-dashboard.figcraft` is a native FigCraft document,
saved and reopened through FigCraft (not a renamed HTML export). It holds visual design,
variables, styles, components, vectors and instances only; specs, annotations, token tables
and this handoff stay in the `.md` records.

**Relationship to the HTML.** `auris-dashboard.design.html` remains the canonical
accessible HTML reference: semantic markup, live CSS pseudo-classes, media queries and hover
or focus behaviour can only be exercised there. The `.figcraft` file is the editable design
library built from the same tokens, copy, geometry and state inventory; it is the file to
use when editing components or composing new screens.

### 14.1 Pages and frames

| Page | Content | Layers |
| --- | --- | --- |
| `Design System` (page 1) | Root frame `Design System` (1280 wide, vertical auto layout, 9,320 tall): type specimens, colour specimens with bound swatches, elevation, space/shape/motion specimens, and the component gallery with live instances. | 1,174 layers: 377 frames, 160 instances, 358 text, 95 vectors, 14 sets, 80 variants/mains |
| `Screens` (page 2) | Four route frames: `/login · Desktop 1280`, `/login · Mobile 390` (each 6 state frames), `/ · Desktop 1280`, `/ · Mobile 390` (each 4 state frames). Default state is first in every route frame; all states are nested inside their route frame. | 850 layers: 322 frames, 194 instances, 212 text, 98 vectors |

No orphaned instances, no hidden layers and no out-of-bounds instances remain.

### 14.2 Variables and styles

- **Variables:** 95 in collection `Auris`, single mode `Light` (28 colour, 19 type,
  12 space, 10 size, 4 radius, 5 duration, 3 easing, 4 layout, 5 breakpoint, 3 font,
  2 elevation). Colour variables are bound to the palette swatches; component layers carry
  the resolved values from §8. There is no dark mode or second collection.
- **Text styles:** 13 (`Type/Display`, `Type/Page title`, `Type/Card title`,
  `Type/Empty title`, `Type/Gate title`, `Type/Wordmark`, `Type/Lede`, `Type/Body`,
  `Type/Body small`, `Type/Label`, `Type/Alert title`, `Type/Button`, `Type/Meta`).
- **Effect styles:** 2 (`Elevation/Card`, `Elevation/Raised`), mirrored as effects on the
  desktop `LoginCard` variants and both `SessionGate` variants (`Elevation/Card` only).

### 14.3 Component sets (14 sets, 80 variants/mains, 94 `component.list` entries)

| Set | Variants | Notes |
| --- | --- | --- |
| `Draw/Icon` | `Icon=Alert, Check, Info, Eye, EyeOff, SignOut, Clock` | 20px vectors from the HTML sprite; stroke colour overridden per instance. |
| `Draw/Dial` | `Dial=Full, Empty` | Full 320×320 art; Empty drawn for the empty state. |
| `Wordmark`, `Spinner` | single components | Plain text wordmark; open spinner arc. |
| `Primitive/Skeleton` | `Shape=Dot, Short, Medium, Long` | Bars fill instance width; base `#E7EBE6`. |
| `Core/Button` | `Variant=Primary, Secondary, Quiet` × `State=Default, Hover, Focus, Active, Disabled, Loading` (Primary adds `State=Success`) | Loading carries the spinner; Quiet instances carry the leading sign-out icon and per-state icon colour. |
| `Core/TextField` | `Kind=Text, Password` × `Default, Focus, Invalid, Disabled, Filled` | Hint, error row with icon, reveal/reveal-off toggle, disabled styling. |
| `Core/Alert` | `Tone=Danger, Success, Info` × `Size=Inline, Panel` | Icon, body, optional title (panel), wrapping text; button slot in Danger Panel for "Try again". |
| `Domain/EmptyState` | `Layout=Row, Stacked` | 64px dial beside 28px serif title and body; stacked variant 48px dial on mobile. |
| `Domain/SessionGate` | `Viewport=Desktop, Mobile` | Desktop 416 wide / pad 32, Mobile 350 wide / pad 24; clock mark, title, body, primary action. |
| `Domain/SkeletonList` | `Viewport=Desktop, Mobile` | Three skeleton rows (dot + medium/short, long/short, medium/short). |
| `Layout/AppHeader` | `Action=Sign out, Sign in` × `Descriptor=Shown, Hidden` | Wordmark; descriptor hidden in mobile variant; quiet button with sign-out icon. |
| `Layout/AppFooter` | `Viewport=Desktop, Mobile` | Mono meta line; stacked on mobile. |
| `Layout/AppShell` | `Viewport=Desktop, Mobile` × `Auth=Active, Expired` | Header slot, main (title "Test sessions", lede, 1120px desktop / fill mobile, min-height 560 so shorter states pull the footer up), footer slot; named `Content` slot exposed for state content. |
| `Core/LoginCard` | `Viewport=Desktop, Mobile` × `State=Default, Validation, Pending, AuthError, ServerError, Success` | Header, fields, alert, submit; desktop 400 wide / pad 32 / shadow, mobile 350 wide / pad 24 / no shadow. |
| `Domain/LoginShell` | `Viewport=Desktop, Mobile` | `/login` page frame: masthead, display headline, lede, dial (desktop only), named `Panel` slot receiving the matching `LoginCard` state. |

### 14.4 Screen state mapping

| Screen frame (`Screens` page) | FigCraft composition | HTML `#frame-login` / `#frame-home` state |
| --- | --- | --- |
| `/login` state `State=Default` | `Domain/LoginShell` + `Core/LoginCard` `State=Default` | `default` |
| `State=Validation` | `LoginCard` `State=Validation` (danger field borders, error rows, submit enabled) | `validation` |
| `State=Pending (Signing in)` | `LoginCard` `State=Pending` (disabled fields, spinner + "Signing in…") | `pending` |
| `State=AuthError (Wrong password)` | `LoginCard` `State=AuthError` (danger inline alert above submit) | `auth` |
| `State=ServerError (Server unreachable)` | `LoginCard` `State=ServerError` (danger inline alert) | `server` |
| `State=Success (Signed in)` | `LoginCard` `State=Success` (success inline alert, "Signed in" button) | `success` |
| `/` state `State=Empty` | `AppShell` `Auth=Active` + `EmptyState` `Layout=Row` (Desktop) / `Stacked` (Mobile) | `empty` |
| `State=Loading` | `AppShell` `Auth=Active` + `SkeletonList` | `loading` |
| `State=Error (Can't load)` | `AppShell` `Auth=Active` + `Alert` `Tone=Danger, Size=Panel` 704px desktop / 350px mobile | `error` |
| `State=Expired (Session ended)` | `AppShell` `Auth=Expired` (header action "Sign in") + `SessionGate` Desktop/Mobile | `expired` |

The visually hidden "Loading test sessions" status is specified in §9 and the HTML; the
`.figcraft` skeleton is decorative (`aria-hidden` in the HTML). Heading/ARIA semantics stay
in the HTML and implementation; FigCraft layers name the region and carry the copy.

### 14.5 Deviations and limitations in the FigCraft file

1. **Fonts.** Local Georgia (serif), Noto Sans (sans) and Liberation Mono (mono) stand in
   for the CSS system stacks, since the file uses local fonts only. Text metrics can differ
   slightly from a given OS; the CSS token stacks in `design-system.md` remain authoritative.
2. **Static interaction states.** Hover, focus, active, disabled, loading and success are
   drawn as variants (component sets) or state frames, not live pseudo-classes. Durations
   and easings exist as variables/variables specimens only; the file has no animation,
   prototype links or flow starting points. The link map in §10 and the HTML anchors remain
   the prototype specification.
3. **Viewport coverage.** The file stores fixed geometry, so Desktop 1280 and Mobile 390 are
   separate variants/frames. The 320px, `sm` (480), `md` (720) and `lg` (1024) breakpoints
   are documented in `design-system.md` only. Mobile variants apply the container-query
   rules: header descriptor hidden, footer stacked, dial hidden, stacked empty state, gate
   350px with 24px padding, login card 350px with 24px padding and no shadow.
4. **Dial scaling.** `EmptyState` instances of `Draw/Dial` (`Dial=Empty`) are scaled
   120→64px (Row) and 120→48px (Stacked); stroke widths scale with the vector to 0.67px and
   0.50px, mirroring how the HTML SVG scales its 1.25 stroke inside the viewBox.
5. **Text measures.** Sign-in display uses 420px desktop / 350px mobile with balanced
   wrapping (14ch / 18ch + `text-wrap: balance` in CSS); lede is 462px desktop (42ch) and
   fills 350px mobile; empty body is capped at 400px (40ch) in Row and fills 350px in
   Stacked; error alert body is capped at 432px (48ch).
6. **Skeleton.** Rows match the HTML geometry (40rem desktop list, 350px mobile, 32px dot,
   10px lines, 20px row gaps) but are static; shimmer is specified only in CSS.
7. **Placeholder copy and demo values.** All copy is the §6 copy verbatim; field demo values
   and masked password placeholders are reused from the HTML design source only. They are
   not credentials and no real account data appears in the file.
8. **Opening page.** The file opens on `Design System`; `Screens` is the second page. Both
   pages are required for lockstep edits.

### 14.6 Verification of the FigCraft file

- Inspected page trees and layer counts with FigCraft before and after saving; file saved
  clean (`dirty: false`, 164,667 bytes) at the path above.
- Rendered and inspected screenshots of every designed state at 1280 and 390, plus the
  component sets (Button, TextField, Alert, EmptyState, SessionGate, AppHeader, AppFooter,
  AppShell, LoginCard, SkeletonList, Dial, Wordmark, Spinner, Icons) and the specimens.
- Checked for orphaned instances (`node.find orphaned` → none), hidden layers (none) and
  nested instances outside their parent frames (none).
- Not verified in FigCraft: live accessibility tree/roles, text resize/200% zoom,
  intermediate breakpoints (320/480/720/1024), animations or prototype navigation, and
  font fallback on a machine without Georgia/Noto Sans/Liberation Mono. These remain
  specified in §5, §9 and `design-system.md` and are verified in the HTML design source
  and the implementation checklist.
