# Auris dashboard design handoff

This design pass establishes the Auris dashboard design system and the screens designed so
far: sign-in (session gate), the authenticated home shell, and the `/pointer` provisional
model stage. The pointer stage is the first 3D-visualisation surface; the headpiece view,
live hardware data and the remaining test-administration screens extend this system and are
not designed here. The `/pointer`-specific handoff is in §15; the shared records are
`design-system.md`, `auris-dashboard.design.html` and `auris-dashboard.figcraft`.

## 1. Goal, audience, constraints

**Goal.** Give a researcher a calm, trustworthy console for administering Auris navigation
tests from another machine on the local network: sign in, see whether test sessions exist,
recover cleanly when something is down or the session has ended, and inspect a provisional
3D model of the handheld pointer so the dashboard's visualisation surface is established
before live hardware data exists.

**Audience.** Researchers and lab assistants running test sessions with participants present
and waiting. They use the dashboard in short bursts between tasks, often on a laptop or tablet
at the test bench, and need to read state at a glance and recover without hunting. The
`/pointer` view is also used while briefing or checking the handheld hardware layout with the
device in hand, often on the same laptop or tablet on the local network.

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
Three.js visualisation is a dark stage embedded inside this shell; the shell's job is to
stay quiet around it. `/pointer` implements that as the first dark stage: `--stage-*`
tokens scoped to the stage and readout swatches, while the header, page head, readout card
and footer stay on the light tokens. A page-level dark mode is not designed; the token
layer is theme-ready if it is requested later, but dark screens would need their own design
pass and must be added to `dashboard/.superdesign/` before implementation.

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
  room, and it would compete with the dark visualisation stage. Dark is reserved for the
  stage.
- *Amber primary buttons*. Rejected: amber at button size reads as a warning and loses its
  meaning as the beam/focus signal. Ink buttons keep the accent scarce.
- *Sidebar navigation with placeholder items*. Rejected: the app has only a few routes
  (`/login`, `/`, `/pointer`); a sidebar would be dead navigation.

**Pointer view direction: an instrument stage, not a sci-fi console.** `/pointer` keeps the
light scrolling page and embeds one contained dark stage beside a light `Model notes`
card. The stage carries the model, four text preset buttons (Front, Back, Top, Reset view)
and a caption; the readout repeats every part in words and pairs each zone with a label
and swatch, so the page is usable without WebGL and without colour. Alternatives
considered: a full-bleed dark page (rejected — it would make the prototype a separate
product and break the light shell); a single scrolling 3D canvas with floating HUD labels
(rejected — labels over geometry lose contrast and keyboard access, and the stage is too
small a surface to carry the provisional caveat); a separate tab per view (rejected —
view switching is a state of one stage, not four routes). The stage shows the pointer
from the front by default and, in the Back view, tilts the board to expose the back face
with the amber beam leaving the back-side aperture along its normal, which is the one
geometry fact the model states explicitly: the ToF is on the back face, not the top edge.

## 3. Files

| File | Role |
| --- | --- |
| `dashboard/.superdesign/design-system.md` | Concrete tokens (including the 15 `--stage-*` tokens and measured contrast), type, spacing, motion, component rules, CSS Module contract, exact token CSS export. |
| `dashboard/.superdesign/auris-dashboard.design.html` | Canonical visual design source: shared SVG sprite, component specimens, three route frames (`#frame-login`, `#frame-home`, `#frame-pointer`) with switchable states and viewport sizes. Self-contained, no external assets. |
| `dashboard/.superdesign/auris-dashboard.figcraft` | Native FigCraft document: variables (110, including the 15 stage colour variables), text/effect styles, component library with variants and instances, and the `Screens` route frames with every desktop/mobile state for `/login`, `/`, and `/pointer`. Visual design, components, variables and assets only; specs stay in these `.md` records. |
| `dashboard/.superdesign/handoff.md` | This implementation record. |

## 4. Screen and state inventory

The route frames live in `auris-dashboard.design.html` under the **Screens** heading. Each
frame has a state selector (a `role="group"` of toggle buttons) and a Desktop/Mobile
viewport selector. The frame starts in its default state; the tab labels mirror the state.
The three route frames are `/login`, `/`, and `/pointer`.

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

**State switching and reflow (all routes).** States are switched with the tab buttons at the
top of each frame (inline JS, no dev-only controls in the GUI). The design file toggles
`hidden` on `[data-when]` elements, sets values for `[data-value-when]`, and applies
attributes/classes for `[data-attr-when]` / `[data-class-when]`. Note: the pointer frame
uses its own small inline script to toggle view groups and caption/description text; the
state-tab script still toggles its `[data-when]` blocks. In the product, render only the
current state's content; the shell is `min-height: 100dvh` with `main` growing, and each
state's content is auto-height, so a shorter error or gate state moves the footer up rather
than leaving blank space. The design frames use a shorter minimum height to make that
reflow visible. No hidden page-level variant is needed because each state lives in the
same auto-height column. Breakpoint behaviour must still be checked per state: the design
source provides Desktop and Mobile for each state.

### 4.3 `/pointer` — `#frame-pointer`

Default state: **Ready** (pointer model shown from the front). The route works without a
database read and without the admin session; it is a static, provisional model, not live
hardware data. The header carries one quiet `Dashboard` action (left-arrow icon) returning
to `/`, and the home header carries a matching `Pointer view` quiet action linking here.

| State (tab) | `data-state` | Trigger in the GUI | What is shown |
| --- | --- | --- | --- |
| Ready | `ready` | Three.js scene and geometry start and the stage reports ready (the initial state is Loading until then) | Shell with `Dashboard` action; page head ("Pointer view" + lede); dark stage with bar ("Pointer model", `Provisional` badge, four view presets `Front`, `Back`, `Top`, `Reset view`), viewport with the interactive Three.js model (camera fitted per view; Front default), and caption (`Front view · provisional handheld layout`); light `Model notes` card with eight rows, four swatches and note. |
| Loading | `loading` | Route has rendered and the Three.js scene/geometry is still starting (initial state) | Same shell, page head, stage bar and readout; presets are disabled; stage has `aria-busy="true"`; viewport is `role="status"` with a 20px amber spinner (`--icon-md`), "Preparing the pointer model…", body copy and two static skeleton bars; caption `Starting the 3D view`. Readout stays fully available. Initial load does not move focus. |
| Unavailable | `unavailable` | WebGL/renderer cannot start in this browser, scene init fails, the WebGL context is lost, or a retry fails again | Same shell, page head, stage bar and disabled presets; viewport shows the fallback (`role="alert"`, labelled by its heading): heading "3D view unavailable", body copy, a five-item essentials list with amber markers, and a secondary `Try again` button; caption `Static summary · provisional handheld layout`. Readout stays fully available. `Try again` retries renderer init in place; a successful retry moves focus to the stage heading (`Pointer model`, `tabindex="-1"`), while a repeated failure stays Unavailable and moves focus to `Try again`. |

**Views and view presets (Ready only).** `Front`, `Back` and `Top` are toggles (`aria-pressed`), and
`Reset view` is an action that returns to Front (no `aria-pressed`). Selecting a view swaps
the scene content, updates the caption's `Front view` / `Back view` / `Top view` label, and
updates the accessible description and canvas label used by the stage. In the HTML design
source the view switch is demonstrated by swapping three SVG groups in one viewBox
(`data-view-group`: `front`, `back`, `top`): Front and Top ghost the back-side ToF zone
(`--stage-tof`, dashed) and draw **no** beam (the beam is normal to the page in those
views); Back tilts the board (`rotate(-8 360 146)`) and draws the amber beam cone from the
back-face aperture along its normal, out of the back face, not sideways along the board.
All three views draw the dashed ghost outline of the two-shell casing (166 × 61 mm; a
`--stage-panel` fill behind the board face, dashed `--stage-muted` outline above the board
periphery) and the four PCB mounting holes (Ø2.8 mm, `--stage-bg` fill) with hex fasteners
(4 mm across flats): hex nuts on the front face in Front/Top and hex bolt heads on the back
face in Back, inside the rotated board group. Front and Top add the front-zone fill/outline,
the Ø7 mm casing button hole and amber-muted Ø5.5 mm case button cap/plunger around SW1,
and the USB opening in the +x wall. The Ø5.5 mm cap/plunger protrudes 2.0 mm above the
front shell outer face (z 8.1..17.6 mm, top level with the hex-nut tops; shown only as the
concentric ring in plan art); Back adds a dashed casing ring around the Ø5 mm ToF hole and
no front-shell button/USB opening. The Back ring is an intentional emphasis halo (20 px
diameter, 6.67 mm, desktop; 10 px on the half-scale mobile art) concentric with the Ø5 mm
(15 px) back-shell hole; the canonical casing hole and the live Three.js hole tube/rings
are Ø5 mm (r=7.5 px at 3 px/mm). The mobile breakpoint hides the illustration's text labels
while the descriptions and readout retain every name.

**Implementation — Three.js scene and controls (from the implementation review).**
`pointer-model.ts` reads the canonical provisional
`electronics/pointer/handheld/handheld-layout.json` (wiring-driven placement; heights from
the `solidcraft/` blockout) and builds the board, every fitted component block (DNP R1/R2
use the same module look), zones, USB connector, thumb cap, ToF aperture and beam.
`fitCameraView` centers each view on its oriented bounds and fits the camera distance to a
0.8 NDC margin (FOV 38), refitting on resize; the Back bounds include the beam, while
Front and Top exclude it because the beam is normal to the page and not drawn. Back is a
legible back-face view (direction 0.08, −0.86, −0.5; up input 0, 0, 1, effective camera up ≈ 0.046, −0.499, 0.865) with U3 far left
and the beam cone aligned along the aperture normal. The Ø5.5 mm front case button
cap/plunger height follows the casing record: it protrudes 2.0 mm above the front shell
outer face (z 8.1..17.6 mm, top level with the hex-nut tops). Front-only details hide in Back: the
SW1 thumb cap, USB shell and front-shell casing hardware (USB opening outline, button
rings/plunger and front hex nuts/bores) show in Front/Top only; front-side components ghost
as dashed outlines and the USB shell is drawn as dashed through-board edges. The
two-shell casing outline, ToF hole/rings, back hex bolt heads and mounting holes stay
visible in all views. The front zone has a
`--stage-front-zone` fill beneath its dashed outline, and the back ToF zone is filled on
Back and ghosted on Front/Top. Desktop labels (including `USB` on Front) are an
`aria-hidden` HTML overlay positioned from projected `--label-x` / `--label-y` and chosen
`--label-dx` / `--label-dy` nudges (scene outputs, not design tokens); `placeLabels` keeps
each label inside safe viewport padding (≥8px horizontal / ≥6px vertical, or 2%/2.5% of
the viewport) and avoids overlap with a 4px gap, hiding labels that project outside 0–100%
or fit nowhere. The ESP32 antenna keep-out is modeled in layout data and tests but not
drawn. A `webglcontextlost` event hides the canvas and reports Unavailable; `Try again`
disposes the old scene and starts a fresh renderer context. The HTML and FigCraft
illustrations remain static design references; FigCraft is unchanged by these runtime
behaviors.

**State switching and reflow.** The three states share the stage bar, figure and readout in
one auto-height column. Measured in the HTML design source: desktop stage 670.1×446.6 (bar
73px, viewport 336px floor, caption 35.6px), readout 345.9×847.8, main column
1120×1097.7 (page head 106px); Loading keeps those desktop sizes, and Unavailable's stage
grows to 670.1×454.3 as the longer fallback facts wrap past the 336px floor, while the
readout column (847.8px) stays taller than the stage in every state so the page height is
unchanged. On mobile (simulated 390 viewport, 308px content in the HTML) the stage
viewport hugs its content: Ready 365.7px tall and Loading 347.1px stay near the 13rem
(208px) floor plus state content, while Unavailable grows to 642.2px (FigCraft mobile at
350 wide: Ready 346, Loading 346, Unavailable 609) and pushes the footer down; readout
308×954.1. No hidden page-level variant is needed because each state lives in the same
column.

## 5. Responsive behaviour

Named breakpoints are defined in `design-system.md` (§ Layout and breakpoints): base
(320–479px), `sm` 480px, `md` 720px, `lg` 1024px, `xl` 1280px.

- **Sign-in.** Below 1024px (`lg`) the identity column and the form stack: wordmark and
  "Test administration" at the top, headline and lede, then the card. The azimuth dial is
  hidden below `lg` so the form stays above the fold. The card loses its shadow and its
  padding drops to 24px below 720px (`md`). At 320px everything is one column with a 20px
  page gutter; headline drops to `--text-2xl`.
- **Home shell.** Header always shows wordmark, the quiet `Pointer view` action and
  "Sign out" (or "Sign in" when expired); the "Test administration" descriptor hides below
  720px (`md`). Footer stacks to two lines below 720px. The empty state stacks the dial mark
  above the copy below 720px. The gate card takes full width with 24px padding.
- **Pointer view (`/pointer`).** Page head (title "Pointer view" + lede) above a two-column
  grid: stage (`minmax(0, 1.55fr)`) and `Model notes` card (`minmax(17rem, 0.8fr)`), 24px
  gap, `align-items: start`. At or below 720px / 45rem container width (media queries in
  the product; `@container auris (max-width: 45rem)` in the design source) it becomes one
  column with a 16px gap: stage first, readout second. The stage bar wraps the preset group
  under the title on narrow widths; the stage viewport floor drops from
  `clamp(15rem, 34vw, 21rem)` (336px at desktop) to 13rem with 12px padding; overlay labels
  (and static illustration labels) are hidden, the camera refits the scene on resize, and
  fallback padding drops from 24px to 16px. The readout keeps 24px padding, drops the card
  shadow (desktop-only `--shadow-card`) and fills the column. At 320px both columns fill
  the 16px-gutter content width, presets wrap inside the stage bar, and the
  scene/illustration scales to 100% of the viewport without horizontal scroll. The FigCraft
  mobile shell follows the scaffold convention (350px content width, 20px gutter); the HTML
  design source simulates a 390px viewport inside a wider browser window, so its `vw`-based
  gutter computes from the outer window and leaves a 308px content width (stage 308×365.7
  Ready, 347.1 Loading, 642.2 Unavailable; readout 308×954.1). At a real 390px viewport the gutter resolves to
  16px and the stage fills the content width; readout spacing was verified at 320px.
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
| Header action | `Pointer view` (quiet link to `/pointer`) then `Sign out` (header action in Session ended state: `Pointer view` then `Sign in`) |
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

### Pointer view

| Element | Copy |
| --- | --- |
| Wordmark | `Auris` |
| Header descriptor | `Test administration` |
| Header action | `Dashboard` (quiet link with left-arrow icon, returns to `/`) |
| Page title | `Pointer view` |
| Page lede | `A provisional model of the handheld pointer. Choose a view to inspect the layout; the notes beside it name each part.` |
| Stage heading | `Pointer model` |
| Stage badge | `Provisional` |
| Preset group accessible label | `View preset` |
| View presets | `Front` (default pressed), `Back`, `Top`, `Reset view` (action) |
| Ready caption | `Front view · provisional handheld layout` (label changes to `Back view` / `Top view`) |
| Loading caption | `Starting the 3D view` |
| Unavailable caption | `Static summary · provisional handheld layout` |
| Loading title | `Preparing the pointer model…` |
| Loading body | `The 3D view is starting. The model notes stay available while it loads.` |
| Unavailable title | `3D view unavailable` |
| Unavailable body | `This browser couldn't start the interactive model. The essentials of the pointer layout:` |
| Unavailable facts (five items, in order) | `Board 160 × 55 mm in a 166 × 61 mm two-shell casing, 4× M2.5 hex bolts` · `ToF emitter (U3) on the back side, far left; beam exits the back shell through a Ø5 mm hole` · `Thumb button SW1 left of the ESP32, clear board below; case plunger through the front shell` · `ESP32 DevKit V1 on the front right, USB at the edge; USB opening in the front shell` · `Passives C4, R1, R2 above the ESP32; C1–C3 decoupling near the sensors inside the front shell` |
| Unavailable action | `Try again` |
| Readout heading | `Model notes` |
| Readout — Board | term `Board`; value `160 × 55 mm handheld pointer · 166 × 61 mm casing` (board swatch) |
| Readout — Beam emitter | term `Beam emitter`; value `U3 · VL53L1X (CJMCU-531) · back left` (ToF swatch) |
| Readout — Beam | term `Beam`; value `Amber cone out the back face (normal) · Ø5 mm case hole` (beam swatch) |
| Readout — Thumb button | term `Thumb button`; value `SW1 · left of the ESP32; case plunger and grip below` |
| Readout — Controller | term `Controller`; value `ESP32 DevKit V1 · front right, USB edge` |
| Readout — Sensors | term `Sensors`; value `MPU6050 + HMC5883L · front left` (front swatch) |
| Readout — Passives | term `Passives`; value `C4, R1, R2 top-right above ESP32; C1–C3 near sensors` |
| Readout — Zones | term `Zones`; value `Blue: ToF back side · Red: front side` |
| Readout note | `Provisional layout, not live hardware data. SW1 sits within thumb reach of the right-hand grip, with clear board below for support. Two bolted shells (4× M2.5 hex bolts) enclose the board; the ToF beam exits through a Ø5 mm hole in the back shell. Positions can change.` |
| Stage SVG title / descriptions | title `Pointer model`; Front/Back/Top descriptions as in the HTML `#frame-pointer` `desc` (`A 160 by 55 millimetre handheld pointer board on a dark stage, shown from the front. … The layout is provisional.`; Back: "…tilted to show its back face. The time-of-flight emitter U3 (VL53L1X/CJMCU-531) sits at the far left of the back face, and its amber beam cone projects perpendicularly out of the back face along the aperture normal, not sideways along the board. …"; Top: "…seen in plan. The time-of-flight emitter U3 is on the back face at the far left, so the beam projects out of the page and is not drawn. …"). Every Front/Back/Top description and summary ends with `A dashed casing outline marks the two bolted shells, four hex bolts and the back-shell ToF hole.` Used as the non-3D equivalent of the stage. |
| Illustration labels (desktop; hidden ≤720px) | `160 mm`, `55 mm`, `ESP32`, `ESP32 DevKit V1`, `ESP32 · front`, `USB`, `SW1`, `SW1 · front`, `grip area`, `C4`, `R1`, `R2`, `C1`, `C2`, `C3`, `MPU6050`, `HMC5883L`, `U3 · VL53L1X on back`, `ToF · back side`, `beam out the back face`, `normal to the board`, `Front side` (per-view labels differ; see HTML) |
| Footer left / right | `Auris dashboard` / `Local network only` |

Design-source-only labels (not product copy): state tab labels ("Default", "Validation",
"Signing in", "Wrong password", "Server unreachable", "Success", "Empty", "Loading",
"Can't load", "Session ended", "Ready", "Loading", "Unavailable"), "Desktop", "Mobile",
"Components", "Screens", "Route". Pointer view copy is provisional/placeholder model
copy; the hardware names and layout statements must be re-checked against the electronics
records before being shown as verified data (see §13).

## 7. Component inventory

Component names map to implementation files as in the CSS Module contract
(`design-system.md`). "Route instances" counts instances across `/login`, `/`, and
`/pointer`; the "Specimen" column counts the component library on the same page. Counts
for the shared components list route-rendered instances, not the hidden state copies.

| Component | Variants | Key properties | Route instances | Specimen |
| --- | --- | --- | --- | --- |
| `Wordmark` | — | size inherits; plain text | 3 (login masthead, home header, pointer header) | 1 |
| `Button` | `primary`, `secondary`, `quiet`; `block`; `loading` (`aria-busy`); native `disabled` | `type`, `disabled`, `loading`, `icon` slot | 8 (login submit; home `Try again`; home gate `Sign in`; home header `Pointer view`; home header `Sign out`/`Sign in`; pointer header `Dashboard`; pointer `Try again`; plus quiet links rendered as `a.button` in the HTML) | 13 |
| `TextField` | default, focus, invalid, disabled, with hint, password with toggle | `id`, `name`, `type`, `label`, `value`, `autocomplete`, `hint`, `error`, `disabled`, `showPassword`, `onTogglePassword` | 2 (username, password) plus 2 toggle buttons inside password field | 6 |
| `Alert` | `danger`, `success`, `info`; `panel` (page-level) | `title?`, text, `role` (`alert`/`status`), optional children (action) | 4 (login auth, login server, login success, home error panel) | 3 |
| `EmptyState` | default; stacked on mobile | `title`, body, optional mark, optional action slot | 1 (home) | 1 |
| `SessionGate` | default | `title`, body, action label/target | 1 (home expired) | 0 |
| `LoginCard` | default | children; state comes from the form | 1 (login) + form | 0 |
| `AppHeader` | `home` (default) / `pointer`; home swaps `Sign out` / `Sign in` by `signedIn` | `variant?: "home" \| "pointer"`, `signedIn?: boolean`, `onSignOut?: () => void`; pointer variant renders the quiet `Dashboard` link; home renders the quiet `Pointer view` link plus `Sign out` when signed in or a `Sign in` link to `/login` | 1 per home state and 1 per pointer state | 0 |
| `AppFooter` | default | — | 1 per home state and 1 per pointer state | 0 |
| `AppShell` | default | children | wraps home page | 0 |
| `PointerStage` | `ready`, `loading`, `unavailable` | `state`, `view` (`front`/`back`/`top`), `attempt`, `onView`, `onReset`, `onRetry`, `onReady`, `onUnavailable` | 1 per pointer state | 1 (hero specimen) |
| `StagePreset` | default, hover, active (`aria-pressed="true"`), focus-visible, disabled, active+disabled | `pressed`, `disabled`, `children` (label) | 4 per pointer state (Front, Back, Top, Reset view) | 6 variants shown in the library |
| `ModelReadout` | desktop, mobile (layout) | none; fixed eight-row content | 1 per pointer state | 1 |
| `Spinner` | default | inherits `currentColor`, 1em | 1 (pending submit) + 1 (pointer loading, 20px amber) | 1 |
| `Skeleton` | `line` (`short`/`medium`/`long`), `dot` | decorative (`aria-hidden`) | 9 (3 home rows × dot + 2 lines) + 2 (pointer loading bars) | 9 |
| `Icon` (`Icon.tsx`) | inline SVG marks | `name` (`alert`, `check`, `info`, `eye`, `eyeOff`, `signOut`, `clock`, `pointer`, `arrowLeft`, `dial`, `dialEmpty`); `size` (`sm`, `md` default, `lg`, `xl`, `fill`); always `aria-hidden="true"` | inline icons on alert/field/header actions (including `pointer` and `arrowLeft`) plus the dial marks | 6 |

**Deliberate one-offs** (live in the page module, not a shared component):

- The sign-in identity column: display headline, lede, and the azimuth dial. They exist only
  on `/login`; extracting a component would add props with a single caller.
- The home page heading (`h1` "Test sessions" + lede) and the page shell's footer fact line.
- The password toggle is part of `TextField` anatomy rather than a standalone Button variant.
- The skeleton row geometry (dot + two lines) belongs to the home page; `Skeleton` is only
  the bar primitive.
- The pointer page head (`h1` "Pointer view" + lede) and the pointer stage are one-off
  artwork/behavior owned by `PointerStage`, not a reusable component: in the HTML/FigCraft
  design source the stage is a static SVG (three view groups in one viewBox, `660×300`),
  while the product component owns the Three.js scene, per-view camera fitting, canvas,
  decorative label overlay and retry behavior. The overlay label spans are presentational
  items generated from the stage's label data, not a separate component.
- The `Provisional` badge is a styled span in the stage bar, not a general Badge component
  (single use).

No repeated element is a flat copy in the design source: wordmark, button, field, alert,
empty state, gate, skeleton bar, spinner, stage preset, pointer stage, model readout, and
icons all use shared classes/symbols; the route frames share every component's CSS.
In the FigCraft file, the same holds via components and instances: route frames compose
`LoginShell`, `AppShell` and `PointerShell` instances, and the pointer stage composes
`StagePreset` and `PointerStageArt` instances rather than pasted copies.

## 8. Token and CSS variable mapping

The exact custom properties to export are in `design-system.md` § Token export. Summary:

- **Colour**: `--bg`, `--surface`, `--surface-sunken`, `--text`, `--text-muted`,
  `--text-subtle`, `--border`, `--border-strong`, `--action`, `--action-hover`,
  `--action-active`, `--on-action`, `--accent`, `--accent-bright`, `--accent-tint`,
  `--danger*`, `--success*`, `--info*` (mark, text, tint, border), `--focus`; plus the 15
  dark-stage tokens scoped to `/pointer`: `--stage-bg`, `--stage-panel`, `--stage-border`,
  `--stage-line`, `--stage-grid`, `--stage-text`, `--stage-muted`, `--stage-board`,
  `--stage-board-edge`, `--stage-module`, `--stage-beam`, `--stage-tof`, `--stage-tof-zone`,
  `--stage-front`, `--stage-front-zone` (measured contrast and use rules in
  `design-system.md` § Dark stage sub-palette).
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
| `.page.page-pointer` | `div#pointerPage` in `pointer.module.css` |
| `.pointer-main` / `.pointer-layout` | `main#pointerMain` / `div#pointerLayout` |
| `.pointer-stage` / `.stage-bar` / `.stage-heading` / `.stage-title` / `.stage-badge` | `section#pointerStage` / `div#stageBar` / `div#stageHeading` / `h2#stageTitle` / `span#stageBadge` in `PointerStage.module.css` |
| `.stage-presets` / `.stage-preset` | `div#stagePresets` / `button#stagePreset` (`StagePreset.module.css`; attribute states `:hover:not(:disabled)`, `[aria-pressed="true"]`, `:focus-visible`, `:disabled`) |
| `.stage-figure` / `.stage-viewport` / `.stage-art` | `figure#stageFigure` / state viewport blocks (`#stageViewport`) / illustration or Three.js canvas |
| `.stage-state`, `.stage-fallback`, `.fallback-facts`, `.stage-caption` | state viewport content, fallback block `#stageFallback`, `ul#fallbackFacts`, `footer#stageCaption` |
| `.pointer-readout` / `.readout-*` | `aside#modelReadout` / `h2#readoutTitle`, `dl#readoutList`, `.readoutRow`, `.readoutTerm`, `.readoutValue`, `.readoutSwatch` (`.board`/`.tof`/`.beam`/`.front`), `.readoutNote` in `ModelReadout.module.css` |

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
- **Reflow.** Verified at 320px width for sign-in (default) and home (error); the pointer
  stage and readout were also checked at 320px in every state. All other states share the
  same column rules. Spacing and type are rem-based for 200% zoom. The dial is decorative
  and `aria-hidden`, so hiding it on mobile loses no information.
- **Pointer view (`/pointer`).** Focus order: header `Dashboard` → `Front` → `Back` → `Top`
  → `Reset view` → (Unavailable only) `Try again`. Initial load does not move focus (the
  page loads at the top and the Loading status is announced). In Loading and Unavailable,
  the four presets are natively `disabled` and skipped; the pressed view stays visible.
  Presets are `button` elements in a `role="group"` labelled `View preset`;
  `Front`/`Back`/`Top` use `aria-pressed`, `Reset view` is an action without it.
  Focus-visible on presets is a 3px `--stage-beam` outline offset 1px (9.06:1 on stage,
  8.20:1 on the bar). Targets are `--control-height` (40px fine pointer, 44px coarse). The
  Loading viewport is `role="status"`, the stage carries `aria-busy="true"`, and the
  spinner/skeleton bars are `aria-hidden`; the caption reads "Starting the 3D view". The
  Unavailable fallback is a `role="alert"` region labelled by its heading (`3D view
  unavailable`), so the failure and five facts are announced; `Try again` retries
  renderer/scene initialisation in place. After a successful retry focus moves to the
  stage heading (`Pointer model`, `tabindex="-1"`); after a repeated failure the state
  stays Unavailable and focus moves to `Try again`. In Ready the canvas
  has `role="img"`, a per-view accessible name (`Pointer model, Front view` etc.) and
  `aria-describedby` the current view description; the figure is `aria-describedby` the
  summary, and the Back description states the beam leaves the back face along the
  aperture normal. Desktop labels are a decorative `aria-hidden` overlay
  (`--label-x`/`--label-y` from projection plus chosen `--label-dx`/`--label-dy` nudges),
  placed inside safe viewport padding with collision avoidance, hidden when they fit
  nowhere or on mobile; names remain in the description, caption and readout. The HTML
  design source's static illustration has `role="img"` with a per-view `title`/`desc`
  carrying the same descriptions. A lost WebGL context shows Unavailable. The readout
  is the always-visible, non-3D equivalent: eight `dt`/`dd` pairs with 12px semibold
  terms and 14px values, plus an `aria-hidden` 10px swatch decoration per colour-coded row
  (Board, Beam emitter, Beam, Sensors) with the same fact in text. Zones are named in text
  ("Blue: ToF back side · Red: front side"), never by colour alone. The stage is not a
  keyboard 3D camera: view changes are the three presets plus reset; there is no drag/zoom
  trap. Reduced motion: no stage entrance animation, no looping beam; the loading spinner
  stops and text carries the state; view switches replace content immediately. Copy is in
  §6.
- **Language.** `<html lang="en">`; copy uses plain words and contractions as written in §6.

## 10. Prototype and link map

| Element | Design source target | Product destination | Status |
| --- | --- | --- | --- |
| Home header "Sign out" | `#frame-login` | POST sign-out, redirect to `/login` | Route exists (login); server action to be implemented by backend |
| SessionGate "Sign in" | `#frame-login` | Link to `/login` | Route exists |
| Home header "Sign in" (expired) | `#frame-login` | Link to `/login` | Route exists |
| Home header "Pointer view" | `#frame-pointer` (Ready) | Link to `/pointer` | Route designed; no auth/session required |
| Pointer header "Dashboard" | `#frame-home` | Link to `/` | Route exists; no DB read needed for `/pointer` |
| Pointer presets `Front` / `Back` / `Top` / `Reset view` | `#frame-pointer` state change (view groups) | In-place view state on `/pointer`; no route change, no history entry | Implemented — Three.js scene view switching with camera fitting per view |
| Pointer `Try again` (Unavailable) | `#frame-pointer` (`unavailable` → `loading` → `ready`) | Retry renderer/scene initialisation in place (new attempt, no route reload); stay Unavailable if it fails again | Implemented — fallback is a `role="alert"` region; successful retry moves focus to the stage heading (`Pointer model`, `tabindex="-1"`), repeated failure keeps Unavailable and moves focus to `Try again`; initial load does not steal focus; a lost WebGL context also shows Unavailable |
| Sign-in success | (state change) | Client navigation to `/` after session cookie is set | Route exists |
| Sign-in form submit | (state change) | Server function; sets HTTP-only session cookie | Backend to implement |
| Sign-in "Try again" | not designed as a separate control | Resubmits the form | — |
| Header nav items | none | none | Intentionally absent; no dead links |

Planned and **not** in the design or navigation yet: session detail, headpiece view, live
hardware data, device/hardware status, session history. Add them to `design-system.md`,
this file, and the design source together before adding navigation. The `/pointer` stage
is a provisional model, not live hardware data.

## 11. Implementation acceptance criteria

**Status.** `/pointer` frontend, backend and automated tester items are checked from the
completed implementation review. Manual screen-reader/axe, 200% text-zoom and physical
hardware checks remain open (unchecked). The automated run is verified: Vitest 181 passed
across 25 files, Playwright E2E 16 passed, and typecheck, lint and build pass.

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
- [x] `/pointer` is reachable without a session or DB read; home header shows the `Pointer
      view` link and the pointer header shows the `Dashboard` link (left-arrow icon).
- [x] `PointerStage`, `StagePreset`, `ModelReadout` and the route module use the stage tokens
      only inside the stage/swatches; light surfaces keep the light tokens.
- [x] `/pointer` implements Ready, Loading and Unavailable as real conditions (renderer
      starting/failed, WebGL unavailable): Loading disables presets, sets `aria-busy="true"`
      on the stage, renders the status viewport and `Starting the 3D view` caption;
      Unavailable renders the alert fallback with the heading, body, five facts and
      `Try again` (retry in place), with disabled presets and
      `Static summary · provisional handheld layout` caption. No dev toggle substitutes for
      a state.
- [x] The stage renders the pointer with Three.js when available, from
      `electronics/pointer/handheld/handheld-layout.json`, with Front (default), Back and
      Top view presets and Reset view; each view fits the camera to its bounds. Back shows
      the board's back face and the amber beam cone leaving the back-face aperture along
      its normal; Front and Top draw no beam (ToF ghost/normal only). DNP R1/R2 have no
      special visual style; the antenna keep-out is data/tests only. The fallback and
      per-view description match the design source.
- [x] Stage presets: pressed state via `aria-pressed`, Reset has no `aria-pressed`,
      focus-visible 3px `--stage-beam` offset 1px, disabled at 0.55 opacity, hover only
      when not disabled; reduced motion suppresses transitions/spinner rotation.
- [x] `Model notes` copy and illustration labels match §6 verbatim and keep "provisional,
      not live hardware data" visible in every state; the description updates with the view.
      Desktop overlay labels are decorative, positioned by projected custom properties and
      hidden outside the viewport safe bounds or on mobile.
- [x] `/pointer` reflows to one column at 720px, no horizontal scroll at 320px, and the
      viewport floor adapts (13rem mobile, fallback padding 16px).
- [x] `/pointer` retry/focus behavior: fallback region is `role="alert"`; initial load does
      not move focus; after a successful retry focus moves to the stage heading
      (`Pointer model`, `tabindex="-1"`); after repeated failure focus moves to
      `Try again`; a lost WebGL context also enters Unavailable.
- [x] `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` pass.

**Backend**

- [ ] A server function or action handles sign-in (username/password), sign-out, and session
      lookup; failures are distinguishable as invalid credentials versus service
      unavailable so the UI can show the right alert.
- [ ] Session cookie is HTTP-only; no credentials or session tokens are logged or rendered.
- [ ] A lightweight home data read returns the session list (empty array supported) so the
      empty/loading/error states are reachable; an "has any sessions" check is sufficient
      for this slice if full list data is not ready.
- [ ] Session expiry revokes the session so `/` can render the SessionGate state.
- [x] `/pointer` requires no session cookie and no database query; if it shares the app
      shell, the header switches to the `Dashboard` action.

**Tester**

- [x] Snapshot/component tests for Button variants and loading, TextField error/hint/toggle
      association, Alert roles, the SessionGate, StagePreset states, and the three
      PointerStage states.
- [x] Route tests for `/login` (default, validation, pending, auth error, server error,
      success), `/` (empty, loading, error, expired), and `/pointer` (ready, loading,
      unavailable; view switching Front/Back/Top/Reset; presets disabled outside ready),
      mocking the renderer and server functions.
- [x] Automated Playwright E2E coverage for `/pointer`: loading while the Three.js chunk is
      gated, WebGL unavailable fallback and retry recovery, and 390px/320px no horizontal
      scroll.
- [ ] Keyboard pass: Tab order, focus ring visible on every control, Enter submits, toggle
      operates with Space/Enter, presets operate with Enter/Space while ready, alerts and
      status announced in a screen reader (manual).
- [ ] Reflow pass at 320px and 200% text zoom; no horizontal scroll; 40px controls at fine
      pointer and 44px controls at coarse pointer, including the password toggle and stage
      presets; stage presets wrap without overflow.
- [ ] Colour contrast spot-check against the pairs in `design-system.md` (light pairs and
      the `--stage-*` pairs); no axe violations in the implemented pages.
- [ ] 3D geometry checks confirm the staging matches the electronics records: ToF U3 on the
      back far-left with the beam inside/out of the back face along its normal, SW1 left of
      the ESP32 with clear board below, ESP32 front-right at the USB edge, passives top-right
      above the ESP32, sensors front-left; physical hardware remains unverified.

## 12. Evidence and verification

**Design source:** `dashboard/.superdesign/auris-dashboard.design.html` (self-contained;
shared SVG sprite, CSS tokens and component styles, component specimens, `#frame-login`,
`#frame-home` and `#frame-pointer` route frames).

**Implementation files reviewed (lockstep):**

- Route and state machine: `src/routes/pointer.tsx` (`pointer.module.css`;
  `src/routes/pointer.test.tsx`). The public route reads no session or DB; `loading` is the
  initial stage state; `Try again` increments the scene attempt and returns to `loading`.
- Stage and controls: `src/components/PointerStage.tsx`
  (`PointerStage.module.css`; `PointerStage.test.tsx`), `StagePreset.tsx` (+ module/test),
  `ModelReadout.tsx` (+ module/test), `Button`, `Spinner`, and `AppHeader.tsx` (+ module/test).
- Geometry source of truth: `src/lib/pointer-model.ts` imports the provisional
  `electronics/pointer/handheld/handheld-layout.json` (wiring-driven placement; blockout
  heights from `electronics/pointer/handheld/solidcraft/`); `src/lib/pointer-model.test.ts`
  asserts board, components, zones, USB, ergonomics, beam, DNP R1/R2 and antenna keep-out
  data stay in lockstep with the layout record.
- End-to-end: `tests/e2e/pointer.spec.ts` (public load/readout, loading with the Three.js
  chunk gated, WebGL failure fallback and retry recovery, 390px/320px no horizontal scroll).

**Pages/layers:** single design page; top-level sections "Components" (specimens including
Wordmark, Button, TextField, Alert, EmptyState, Skeleton, Spinner) and "Screens" (three
route frames with state and viewport tabs). Route layers and their states are in §4.
FigCraft (`auris-dashboard.figcraft`) holds the same route frames and component sets.

**What was verified.**

- Static checks on the HTML design file with a Python HTML parser (re-run in this follow-up
  after adding `role="alert"` to the fallback): no unbalanced or unclosed tags, no
  duplicate `id`s, every `href="#…"` and `<use href="#…">` resolves, CSS braces balanced,
  every HTML class defined in CSS, every `data-when` / `data-*-when` token is a declared
  state, and all frame states have selectors. For `/pointer`, the three state blocks, the
  three view groups, preset attributes (`aria-pressed`, `data-view`), descriptions
  (`#stage-art-desc`) and caption labels were checked.
- WCAG contrast computed for every semantic colour pair listed in `design-system.md`,
  including the 15 `--stage-*` pairs (measured ratios recorded in the dark-stage table).
- Rendered in headless Chromium (Playwright headless shell, 1× scale) with screenshots
  for `/login` (desktop Default/Signing in/Wrong password; mobile Validation/Server
  unreachable/Success; 320px Default), `/` (desktop Empty/Loading/Can't load; mobile
  Empty/Session ended; 320px Can't load), and `/pointer`:
  - desktop 1280px: Ready (Front), Loading, Unavailable, plus Back and Top view switches;
  - mobile simulated 390px viewport: Ready, Loading, Unavailable;
  - 320px window: Ready and Unavailable (reflow, no horizontal overflow).
  Screenshots were inspected for hierarchy, spacing, state switching, view switching and
  overflow.
- Confirmed by rendering: the mobile column stack; header descriptor hidden on mobile;
  the pointer stage and readout stack with a 16px gap; desktop stage/readout columns
  (`1040px` layout: stage `670.1px` + 24px gap + readout `345.9px`); footer moved down by
  taller mobile states; view switches change the SVG group and caption; presets disabled
  outside Ready; the fallback wraps past the desktop viewport floor (stage 454.3px) but the
  readout column keeps the page height.
- Measured geometry (headless Chromium, `measure2.mjs`): desktop stage 670.1×446.6
  Ready/Loading and 670.1×454.3 Unavailable (bar 73, viewport 336 floor, caption 35.6),
  readout 345.9×847.8, main 1120×1097.7, page head 106; mobile simulated 390: stage
  308×365.7 Ready / 347.1 Loading / 642.2 Unavailable, readout 308×954.1, main 388
  (heights 1595.4 / 1576.8 / 1871.8), page head 155.6.
- **Implementation coverage (recorded from frontend/tester; test suite re-run after the
  final casing changes):** the live Three.js scene and the Loading/Unavailable/retry
  transitions pass. `fitCameraView` fits each view's oriented bounds to a 0.8 NDC margin
  (Back legible, beam along the aperture normal; Front/Top no beam), the front zone has a
  fill, the `USB` label is present on Front, overlay labels are placed by
  `--label-x`/`--label-y` with `--label-dx`/`--label-dy` nudges inside safe padding with
  collision avoidance (hidden where they fit nowhere), and DNP R1/R2 and the antenna
  keep-out are modeled in data/tests without a stage visual distinction. The fallback is a
  `role="alert"`; initial load does not move focus, a successful retry moves focus to the
  stage heading (`Pointer model`, `tabindex="-1"`), a repeated failure moves focus to
  `Try again`, and `webglcontextlost` enters Unavailable. Geometry lockstep with the
  canonical handheld layout and SolidCraft blockout is asserted by unit tests; the
  automated suites pass (Vitest 181 across 25 files, Playwright E2E 16; typecheck, lint
  and build pass).

**What was not verified.**

- No real screen-reader run (NVDA/VoiceOver) and no automated axe audit; accessibility is
  specified, statically checked and covered by DOM/unit/E2E assertions, not tool-audited.
- 200% text zoom was not emulated directly; verified only through rem-based spacing and the
  320px width check (including the pointer stage/readout at 320px).
- Dark mode is intentionally not designed; the `/pointer` stage is the only dark region.
- Prototype links were not exercised end-to-end (they are anchor targets inside the design
  file); production routing/state transitions are covered by unit/E2E tests and server
  actions remain with the backend's tests.
- The design source's password toggle, form inputs, tab buttons and pointer presets are
  visual/interaction demonstrations; production behaviour (focus management, cookie flow,
  server calls, WebGL scene, retry) is specified in §9–§11 and implemented in the product,
  not runnable in the static design file.
- The HTML and FigCraft stage remains static: the HTML SVGs and FigCraft vector art do not
  run WebGL, camera fitting, label projection or retry. The live Three.js scene is verified
  through the implementation's unit/E2E coverage, not rendered inside the design file.
- Physical hardware/electronics were not measured or regenerated in this pass; the stage
  follows the provisional `handheld-layout.json` and SolidCraft blockout, and the layout
  record remains `PROVISIONAL - not fabrication`.
- Design-source breakpoint checks were done at 320px, 390px, and 1280px only; 720px, 1024px,
  and 1280px breakpoints follow the documented rules but were not individually
  screenshot-checked for every state.
- The FigCraft file's Back/Top stage art variants are built in `Draw/PointerStageArt` but
  are not composed into the route frames (see §14.5 and §15); view switching is verified
  in the HTML design source and the live Three.js scene, not by extra FigCraft route frames.
- FigCraft was later re-synced for the revised pointer placement and re-verified: the
  `Draw/PointerStageArt` variants were updated (Top now includes the front-zone fill and
  outline, and the back ToF aperture is Ø5 mm), and the file saved clean and reopened
  without repairs (see §14.6 and §15.8). The fallback `role="alert"` is semantic markup,
  and runtime camera/label/retry behavior is not part of the static `.figcraft` model.

## 13. Open questions for the user

1. Approve or replace the three † copy strings (sign-in headline/lede, home lede, empty-state
   body). They are the only copy that states what Auris does.
2. Confirm light-only is acceptable for the scaffold, or request a dark shell pass.
3. Confirm the sign-in route name (`/login`) and that `/` is the authenticated home.
4. Confirm that the home data read can expose an empty session list this slice; otherwise the
   Empty state stays a designed placeholder until the first data surface exists.
5. **Resolved.** The canonical provisional geometry source is
   `electronics/pointer/handheld/handheld-layout.json` (documented in
   `handheld-layout.md`; blockout heights from `solidcraft/`). `src/lib/pointer-model.ts`
   consumes it and `src/lib/pointer-model.test.ts` asserts board, component, zone, USB, beam
   and DNP/antenna lockstep. The layout remains provisional, not fabrication or measured
   hardware data; move the electronics record and stage together when it changes.
6. **Resolved.** `/pointer` stays public on the local network (no session, no database read);
   `Dashboard` returns to `/`. If that changes later, the header action and empty/unavailable
   behaviour are unaffected.
7. **Resolved.** `Try again` retries renderer/scene initialisation in place (no route
   reload). A repeated failure stays Unavailable and moves focus to `Try again`; a
   successful retry moves focus to the stage heading (`Pointer model`, `tabindex="-1"`).
8. **Resolved.** The stage starts in Loading until the renderer is ready and then becomes
   Ready; it does not flash a static illustration first. Unavailable shows the facts
   fallback only when WebGL/scene startup fails or the WebGL context is lost.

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
| `Design System` (page 1) | Root frame `Design System` (1280 wide, vertical auto layout, 15,713 tall): type specimens, colour specimens with bound swatches (43, including the 15 stage swatches in `Colour palette`), elevation, space/shape/motion specimens, the pointer stage and readout specimens, and the component gallery with live instances. | 2,088 layers: 521 frames, 220 instances, 568 text, 349 rectangles, 181 vectors, 124 ellipses, 19 sets, 106 components |
| `Screens` (page 2) | Six route frames: `/login · Desktop 1280`, `/login · Mobile 390` (each 6 state frames), `/ · Desktop 1280`, `/ · Mobile 390` (each 4 state frames), `/pointer · Desktop 1280`, `/pointer · Mobile 390` (each 3 state frames). Default state is first in every route frame; all states are nested inside their route frame. | 1,574 layers: 536 frames, 286 instances, 445 text, 130 vectors, 42 ellipses, 135 rectangles |

No orphaned instances, no hidden layers and no out-of-bounds instances remain (re-checked
after adding `/pointer`; `node.find orphaned` returned none).

`/pointer` route frames in detail:

| Frame | Size / position | State frames (top to bottom) |
| --- | --- | --- |
| `/pointer · Desktop 1280` (3509) | 1280×3852 at x3920, y0 | `Ready` 3510 (y0, h1220), `Loading` 3659 (y1316, h1220), `Unavailable` 3746 (y2632, h1220). Each composes `Layout/PointerShell` `Viewport=Desktop` with `Domain/PointerStage` + `Domain/PointerReadout` inserted into its `Content` slot (horizontal: stage 670×446, gap 24, readout 346×856). Desktop state heights match because the readout column (856px) is taller than the stage; the 670×446 Unavailable stage holds the longer facts with the narrower local fonts (HTML grows that stage to 454.3px). |
| `/pointer · Mobile 390` (3853) | 390×5183 at x5340, y0 | `Ready` 3854 (y0, h1576), `Loading` 3985 (y1672, h1576), `Unavailable` 4070 (y3344, h1839). Each composes `Layout/PointerShell` `Viewport=Mobile` with `PointerStage` + `PointerReadout` inserted vertically (gap 16, 350 wide): stage 350×346 Ready/Loading, 350×609 Unavailable (taller, so the frame and downstream footer reflow). |

### 14.2 Variables and styles

- **Variables:** 110 in collection `Auris`, single mode `Light` (28 light semantic colours
  plus 15 `color/stage-*` = 43 colour; 19 type; 12 space; 10 size; 4 radius; 5 duration;
  3 easing; 4 layout; 5 breakpoint; 3 font; 2 elevation). Colour variables are bound to the
  palette swatches (47 palette children: 43 swatches including the 15 stage swatches) and
  to the pointer sets and route frames (including the 126 stage-variable bindings on the
  casing ghost art, holes, hex fasteners and openings; stage
  preset/preset-group/illustration literals); component layers otherwise carry the resolved
  values from §8. There is no dark mode or second collection.
- **Text styles:** 13 (`Type/Display`, `Type/Page title`, `Type/Card title`,
  `Type/Empty title`, `Type/Gate title`, `Type/Wordmark`, `Type/Lede`, `Type/Body`,
  `Type/Body small`, `Type/Label`, `Type/Alert title`, `Type/Button`, `Type/Meta`).
  Pointer stage and readout layers carry per-layer font properties matching the CSS rules
  (e.g. Georgia 22/28.6 title, 14/21.7 values, 12/18.6 terms, 9px illustration labels,
  11px badge) rather than a new shared text style.
- **Effect styles:** 2 (`Elevation/Card`, `Elevation/Raised`), mirrored as effects on the
  desktop `LoginCard` variants and both `SessionGate` variants (`Elevation/Card` only) and
  on the desktop `PointerReadout` (mobile readout has no shadow).

### 14.3 Component sets (19 sets, 106 variants/mains, 125 `component.list` entries)

| Set | Variants | Notes |
| --- | --- | --- |
| `Draw/Icon` | `Icon=Alert, Check, Info, Eye, EyeOff, SignOut, Clock, Pointer, ArrowLeft` | 20px vectors from the HTML sprite; stroke colour overridden per instance. `Pointer` and `ArrowLeft` added for the `/pointer` navigation actions. |
| `Draw/Dial` | `Dial=Full, Empty` | Full 320×320 art; Empty drawn for the empty state. |
| `Wordmark`, `Spinner` | single components | Plain text wordmark; open spinner arc. |
| `Primitive/Skeleton` | `Shape=Dot, Short, Medium, Long` | Bars fill instance width; base `#E7EBE6`. |
| `Core/Button` | `Variant=Primary, Secondary, Quiet` × `State=Default, Hover, Focus, Active, Disabled, Loading` (Primary adds `State=Success`) | Loading carries the spinner; Quiet instances carry the leading sign-out icon and per-state icon colour. Used for pointer `Try again` (Secondary Default) and header links. |
| `Core/TextField` | `Kind=Text, Password` × `Default, Focus, Invalid, Disabled, Filled` | Hint, error row with icon, reveal/reveal-off toggle, disabled styling. |
| `Core/Alert` | `Tone=Danger, Success, Info` × `Size=Inline, Panel` | Icon, body, optional title (panel), wrapping text; button slot in Danger Panel for "Try again". |
| `Domain/EmptyState` | `Layout=Row, Stacked` | 64px dial beside 28px serif title and body; stacked variant 48px dial on mobile. |
| `Domain/SessionGate` | `Viewport=Desktop, Mobile` | Desktop 416 wide / pad 32, Mobile 350 wide / pad 24; clock mark, title, body, primary action. |
| `Domain/SkeletonList` | `Viewport=Desktop, Mobile` | Three skeleton rows (dot + medium/short, long/short, medium/short). |
| `Layout/AppHeader` | `Action=Sign out, Sign in, Dashboard` × `Descriptor=Shown, Hidden` | Wordmark; descriptor hidden in mobile variant. Sign out/Sign in carry the sign-out icon; Dashboard carries the left-arrow icon. Home frames now show a quiet `Pointer view` action (pointer icon) before sign-out/sign-in. |
| `Layout/AppFooter` | `Viewport=Desktop, Mobile` | Mono meta line; stacked on mobile. |
| `Layout/AppShell` | `Viewport=Desktop, Mobile` × `Auth=Active, Expired` | Header slot, main (title "Test sessions", lede, 1120px desktop / fill mobile, min-height 560 so shorter states pull the footer up), footer slot; named `Content` slot exposed for state content. |
| `Core/LoginCard` | `Viewport=Desktop, Mobile` × `State=Default, Validation, Pending, AuthError, ServerError, Success` | Header, fields, alert, submit; desktop 400 wide / pad 32 / shadow, mobile 350 wide / pad 24 / no shadow. |
| `Domain/LoginShell` | `Viewport=Desktop, Mobile` | `/login` page frame: masthead, display headline, lede, dial (desktop only), named `Panel` slot receiving the matching `LoginCard` state. |
| `Draw/PointerStageArt` | `View=Front, Top, Back` × `Viewport=Desktop, Mobile` | 660×300 desktop and 330×150 mobile vector compositions. All views draw the dashed ghost outline of the 166 × 61 mm two-shell casing (`--stage-panel` fill behind the board face, dashed `--stage-muted` outline above the board periphery), four mounting holes (Ø2.8 mm) with hex fasteners (4 mm across flats): hex nuts on the front face in Front/Top, hex bolt heads on the back face in Back. Front and Top ghost the back-side ToF zone (`--stage-tof`, dashed), carry the front-zone fill/outline, the Ø7 mm button hole with amber-muted Ø5.5 mm case button cap/plunger at SW1 (protruding 2.0 mm above the front shell outer face, z 8.1..17.6 mm, top level with hex-nut tops; plan art shows no height), and the USB opening in the +x wall, and draw no beam; Back tilts the board (-8°), adds a dashed casing-ring halo (20 px Ø) around the Ø5 mm (15 px) ToF hole and draws the amber beam cone along the back-face aperture normal. Mobile variants omit illustration labels. |
| `Core/StagePreset` | `State=Default, Hover, Active, Focus, Disabled, ActiveDisabled` | 40px high, 4px radius, stage tokens bound to fills, strokes and label; Focus is the 3px `--stage-beam` ring (drawn as an outline/ring), Disabled 0.55 opacity. |
| `Domain/PointerStage` | `State=Ready, Loading, Unavailable` × `Viewport=Desktop, Mobile` | Desktop 670×446; Mobile 350×346 (Ready, Loading) and 350×609 (Unavailable, the longer facts wrap). Ready composes a `Draw/PointerStageArt` instance and four `Core/StagePreset` instances (Front Active, Back/Top/Reset Default). Loading composes spinner, two skeleton bars, status copy and four disabled presets. Unavailable composes the heading, body, five facts and a `Core/Button` Secondary "Try again" instance with disabled presets. |
| `Domain/PointerReadout` | `Viewport=Desktop, Mobile` | 346×856 desktop (with card shadow) and 350×856 mobile (no shadow), taller after the casing copy wraps to two lines and the note grows; eight rows, four swatches (Board, Beam emitter, Beam, Sensors) and the provisional note. |
| `Layout/PointerShell` | `Viewport=Desktop, Mobile` | Light shell for `/pointer`: `Layout/AppHeader` `Action=Dashboard` instance, main with page head ("Pointer view" + lede) and a named `Content` slot, and `Layout/AppFooter` instance. Slot children are the `Domain/PointerStage` and `Domain/PointerReadout` instances. |

Named slots: `Layout/AppShell` `Content`, `Domain/LoginShell` `Panel`, `Layout/PointerShell`
`Content`. Variant property names mirror the CSS variants and viewports: `Variant` (Primary,
Secondary, Quiet), `State`, `Kind`, `Tone`, `Size` (Inline, Panel), `Layout` (Row, Stacked),
`Viewport` (Desktop, Mobile), `Action` (Sign out, Sign in, Dashboard), `Descriptor`
(Shown, Hidden), `Auth` (Active, Expired), `Icon`, `Dial`, `Shape`, `View` (Front, Top,
Back).

### 14.4 Screen state mapping

| Screen frame (`Screens` page) | FigCraft composition | HTML `#frame-login` / `#frame-home` / `#frame-pointer` state |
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
| `/pointer` state `State=Ready` | `PointerShell` + `PointerStage` `State=Ready` (Front art + Front preset Active) + `PointerReadout` | `ready` |
| `State=Loading` | `PointerShell` + `PointerStage` `State=Loading` (spinner, skeleton, disabled presets) + `PointerReadout` | `loading` |
| `State=Unavailable` | `PointerShell` + `PointerStage` `State=Unavailable` (fallback facts + `Try again`, disabled presets) + `PointerReadout` | `unavailable` |

The visually hidden "Loading test sessions" status is specified in §9 and the HTML; the
`.figcraft` skeleton is decorative (`aria-hidden` in the HTML). Heading/ARIA semantics stay
in the HTML and implementation; FigCraft layers name the region and carry the copy.
For `/pointer`, all 225 text layers across the desktop and mobile route frames (60 unique
strings) were checked against the §6 copy table; no stale phrases (e.g. SW1 above ESP32 or a
sideways beam) remain.

### 14.5 Deviations and limitations in the FigCraft file

1. **Fonts.** Local Georgia (serif), Noto Sans (sans) and Liberation Mono (mono) stand in
   for the CSS system stacks, since the file uses local fonts only. Text metrics can differ
   slightly from a given OS; the CSS token stacks in `design-system.md` remain authoritative.
   The pointer readout height differs slightly from the HTML measurement (856px FigCraft vs
   847.8px HTML) from local font metrics and wrapping; the desktop Unavailable stage stays
   670×446 in FigCraft while the HTML stage grows to 454.3px from the wider wrapped facts.
2. **Static interaction states.** Hover, focus, active, disabled, loading and success are
   drawn as variants (component sets) or state frames, not live pseudo-classes. Durations
   and easings exist as variables/variables specimens only; the file has no animation,
   prototype links or flow starting points. The link map in §10 and the HTML anchors remain
   the prototype specification.
3. **Viewport coverage.** The file stores fixed geometry, so Desktop 1280 and Mobile 390 are
   separate variants/frames. The 320px, `sm` (480), `md` (720) and `lg` (1024) breakpoints
   are documented in `design-system.md` only. Mobile variants apply the container-query
   rules: header descriptor hidden, footer stacked, dial hidden, stacked empty state, gate
   350px with 24px padding, login card 350px with 24px padding and no shadow, pointer
   readout 350px with no shadow, pointer stage 350px with 12px viewport padding and no
   illustration labels, mobile stage viewport floor 13rem (346px card height).
4. **Dial scaling.** `EmptyState` instances of `Draw/Dial` (`Dial=Empty`) are scaled
   120→64px (Row) and 120→48px (Stacked); stroke widths scale with the vector to 0.67px and
   0.50px, mirroring how the HTML SVG scales its 1.25 stroke inside the viewBox.
5. **Text measures.** Sign-in display uses 420px desktop / 350px mobile with balanced
   wrapping (14ch / 18ch + `text-wrap: balance` in CSS); lede is 462px desktop (42ch) and
   fills 350px mobile; empty body is capped at 400px (40ch) in Row and fills 350px in
   Stacked; error alert body is capped at 432px (48ch).
6. **Skeleton.** Rows match the HTML geometry (40rem desktop list, 350px mobile, 32px dot,
   10px lines, 20px row gaps) but are static; shimmer is specified only in CSS. Pointer
   loading skeleton bars are two static `Primitive/Skeleton` instances (100%/62% width).
7. **Placeholder copy and demo values.** All copy is the §6 copy verbatim; field demo values
   and masked password placeholders are reused from the HTML design source only. They are
   not credentials and no real account data appears in the file. Pointer copy is marked
   provisional and is not live hardware data.
8. **Opening page.** The file opens on `Design System`; `Screens` is the second page. Both
   pages are required for lockstep edits.
9. **Pointer stage art is static.** In FigCraft the Ready stage shows the static SVG-derived
   vector art (`Draw/PointerStageArt`), not a Three.js canvas. Six art variants (Front, Top,
   Back × Desktop, Mobile) exist as a component set; the route frames compose the default
   Front art only, with the Back and Top art variants prepared for view-switch compositions
   (see §15). View switching, focus pseudo-classes and the live scene are demonstrated in
   the HTML design source and specified for implementation.
10. **Pointer view-switch composition coverage.** The three `/pointer` route frames cover
    Ready (Front), Loading and Unavailable. Back and Top views are represented by
    `Draw/PointerStageArt` variants and the per-view caption/description copy in §6/§15, not
    by additional route frames. This is deliberate (view switching is a state of one
    stage, not a route); if screenshots of Back/Top composed in context are required, compose
    the Back/Top art instances into copies of the Ready state.
11. **Runtime stage behaviors are not FigCraft geometry.** The live Three.js per-view camera
    fitting (including beam bounds for Back), projected decorative label overlay and hidden
    out-of-bounds labels, front-zone fill, USB connector label, and the alert/retry focus
    behavior are runtime details recorded in §4.3, §9 and `design-system.md`; the FigCraft
    stage stays static vector art showing the Front default plus Back/Top art variants. DNP
    R1/R2 have no visual style and the antenna keep-out is not drawn, in FigCraft or the
    live stage.
12. **Mobile pointer shell width.** FigCraft mobile route frames use the existing 350px
    content width (20px gutter) and the scaffold mobile shell convention (32px/36px page
    title, `-0.48` tracking), while the HTML design source simulated at 390px inside a wider
    browser window derives the gutter from `vw` (308px content) and shows a 44px title. The
    product at a real 390px viewport resolves a 16px gutter and 32px title.
13. **Miscellaneous literal colours.** Remaining non-token literals are intentional:
    `#000000` stage floor shadows (black opacity in the HTML), light footer meta `#667169`
    (bound to `color/text-subtle` on the pointer shell and `/pointer` route frames), and
    `#9747FF` component-set outlines (FigCraft editor UI, not rendered content).
14. **Static stage art boxes are illustrative approximations.** The HTML SVG and
    `Draw/PointerStageArt` plan rectangles (including the two-shell casing ghost, mounting
    holes, hex nuts/bolt heads, button hole/plunger, USB opening and ToF hole ring) are
    hand-placed at the stage scale (3 px/mm) to keep centres, sides and relative positions
    in lockstep with the canonical layout; they are not mechanically derived from
    `handheld-layout.json`. Exact geometry, wiring-driven placement and the casing record
    live in `electronics/pointer/handheld/handheld-layout.json` and the live Three.js scene
    (`src/lib/pointer-model.ts`).

### 14.6 Verification of the FigCraft file

- Inspected page trees and layer counts with FigCraft before and after saving; file saved
  clean (`dirty: false`, 288,013 bytes, 110 variables) at the path above.
- Rendered and inspected screenshots of every designed state at 1280 and 390, plus the
  component sets (Button, TextField, Alert, EmptyState, SessionGate, AppHeader, AppFooter,
  AppShell, LoginCard, SkeletonList, Dial, Wordmark, Spinner, Icons, PointerStageArt,
  StagePreset, PointerStage, PointerReadout, PointerShell) and the specimens. For
  `/pointer`, desktop Ready/Unavailable and mobile Ready/Loading/Unavailable were screenshot
  checked at the route-frame level, plus the art variants.
- Checked all six `/pointer` states structurally: `Content` slot layouts, stage/readout
  geometry, disabled presets in Loading/Unavailable, caption text, fallback facts, and
  readout rows/swatches.
- Checked for orphaned instances (`node.find orphaned` → none), hidden layers (none) and
  nested instances outside their parent frames (none).
- Not verified in FigCraft: live accessibility tree/roles, text resize/200% zoom,
  intermediate breakpoints (320/480/720/1024), animations or prototype navigation, and
  font fallback on a machine without Georgia/Noto Sans/Liberation Mono. These remain
  specified in §5, §9 and `design-system.md` and are verified in the HTML design source
  and the implementation checklist. The live Three.js scene is not rendered in FigCraft
  (static art only); its runtime behavior is verified in the implementation's tests
  (§12). The FigCraft file was later updated for the revised pointer art (see §15.8) and
  reopened clean.

## 15. `/pointer` — pointer view handoff

### 15.1 Goal, audience, constraints

**Goal.** Give the researcher a contained 3D-capable stage to inspect the provisional
handheld pointer layout from the front, back and top, with a plain-language `Model notes`
readout beside it, reachable in one click from the home header and back to the dashboard.

**Audience.** A researcher or lab assistant briefing or checking the handheld hardware on
the local network, often with the pointer in hand. They need orientation facts at a glance
(where the ToF and its beam are, where the thumb button and ESP32 sit) and must never
mistake the provisional model for live hardware data.

**Constraints.**

- Route `/pointer` works without a session or database read, on the local network only.
  Header actions are the only navigation: `Pointer view` on `/` and `Dashboard` on
  `/pointer` (left-arrow icon, visible text label).
- Geometry is provisional and must stay in lockstep with the electronics design records
  (`electronics/`, wiring/netlist-driven PCB placement, SolidCraft/KiCad geometry). The
  canonical provisional source is `electronics/pointer/handheld/handheld-layout.json`
  (`handheld-layout.md`; blockout heights from `solidcraft/`), consumed by
  `src/lib/pointer-model.ts` and asserted by `src/lib/pointer-model.test.ts`. When the
  electronics geometry changes, update the layout record, model data, scene and tests
  together; the stage must never present invented live data.
- Three.js is the visualisation runtime; the design source has no Three.js dependency and
  shows a static SVG with the same views and states. Non-3D equivalents are mandatory: the
  `Model notes` readout in every state, text descriptions per view, and the Unavailable
  fallback covering the essentials.
- CSS Modules + `--stage-*` tokens (`design-system.md`), Solid 2.0, no external assets.

### 15.2 Direction, rationale, alternatives

The pointer page is a **measuring-instrument stage inside the light shell**: one rounded
dark stage (`--stage-bg`, `--stage-line` border) on the left, one light `Model notes` card
on the right, quiet serif page head above. The stage's visual vocabulary is the board and
its labelled zones, not a sci-fi HUD: module bodies in `--stage-module`, the board face in
`--stage-board` with `--stage-board-edge` thickness and dimension lines, the back-side ToF
zone ghosted in dashed `--stage-tof`, the front-side zone in `--stage-front`, and the one
amber accent (`--stage-beam`) reserved for the live beam cone, the loading spinner, the
focus ring and the fallback markers. The `Provisional` badge stays visible in the stage bar
and the note is always rendered, so the page never claims measured hardware data.

Rationale: the stage is the largest dark region in a light application, so it reads as an
instrument window rather than a theme change; the readout beside it gives a stable,
scrollable, screen-reader-friendly description even when the stage is absent. Alternatives
considered and rejected: a full-page dark 3D canvas (separate product feel, loses the light
shell's calm); a single canvas with floating HUD labels (contrast and keyboard problems,
tiny readable area); separate routes per view (view is a state of one stage, and a Back
link would add navigation for no task gain); showing the beam side-on from the front view
(physically wrong — the beam leaves the back face along its normal, so Front and Top must
draw no beam and Back must tilt the board to show it).

### 15.3 Flows and screens

1. **Enter:** from `/` header, activate `Pointer view` → `/pointer` (Ready default if the
   renderer starts). Direct URL works without a session.
2. **Ready (default):** stage bar `Pointer model` + `Provisional` + presets; viewport shows
   the Front view of the board (ToF ghost dashed on the back zone, no beam); caption
   `Front view · provisional handheld layout`; `Model notes` eight rows + note.
3. **Inspect views:** `Back` → board tilted (−8°), back face exposed, U3 on the back far
   left, amber cone leaving the back-face aperture along its normal (`beam out the back
   face`, `normal to the board`), front-side parts dashed; caption `Back view · …`. `Top` →
   plan view, ToF ghost/normal only, no beam; caption `Top view · …`. `Reset view` → Front.
   Presets keep focus; only the pressed view has `aria-pressed="true"`.
4. **Loading:** while the scene/renderer starts, the same stage bar (presets disabled down
   the list), viewport `role="status"` with spinner, `Preparing the pointer model…`, body,
   two skeleton bars; caption `Starting the 3D view`; readout remains available. Initial
   page load does not move focus.
5. **Unavailable:** if WebGL/renderer cannot start, the scene fails, or the WebGL context
   is lost, stage bar with disabled presets; fallback alert region (`role="alert"`,
   labelled by its heading) with heading `3D view unavailable`, body, five essentials in
   order, secondary `Try again`; caption `Static summary · provisional handheld layout`;
   readout remains available. `Try again` retries renderer initialisation in place; a
   successful retry moves focus to the stage heading (`Pointer model`, `tabindex="-1"`),
   while a repeated failure stays Unavailable and moves focus to `Try again`.
6. **Leave:** `Dashboard` (header) → `/`.

Focus order in each state is listed in §9; the view presets are skipped in Loading and
Unavailable because they are natively disabled.

### 15.4 Copy and tokens (verbatim source)

The exact strings are in §6 (`### Pointer view`) and the full stage/readout copy in the
HTML `#frame-pointer`; do not substitute generic state copy. Tokens are the 15 `--stage-*`
properties in `design-system.md` § Dark stage sub-palette with measured contrast pairs;
the light shell, readout card and header/footer keep the light tokens. Component anatomy
rules are in `design-system.md` § Component rules — `PointerStage`, `StagePreset`,
`ModelReadout`, `Pointer view page`.

### 15.5 Responsive behaviour

Named breakpoints: base 320–479, `sm` 480, `md` 720, `lg` 1024, `xl` 1280 (§5). `/pointer`
uses a two-column grid above 45rem container width (720px) and one column at or below it:
stage then readout, 16px gap; stage viewport floor 13rem with 12px padding; illustration
labels hidden (descriptions/readout carry them); fallback padding 16px; readout 24px
padding without shadow. At 320px the stage, presets (wrapping) and readout fit the 16px
gutter with no horizontal scroll. Measured HTML: desktop layout 1040px (stage 670.1×446.6
Ready/Loading, 454.3 Unavailable, readout 345.9×847.8); mobile simulated 390 readout
308×954.1 with stage 308×365.7 Ready / 347.1 Loading / 642.2 Unavailable. FigCraft mobile
350px wide: stage 350×346 Ready/Loading, 350×609 Unavailable; readout 350×856; desktop
readout 346×856; desktop Unavailable stage 670×446.

### 15.6 Accessibility and copy notes

Summarised from §9: visible 3px `--stage-beam` focus ring offset 1px; semantic `button`s
in a labelled `role="group"`; `aria-pressed` only on toggles; `role="status"` + `aria-busy`
for Loading; `role="alert"` on the Unavailable fallback; `role="img"` accessible name and
`aria-describedby` per view, and `aria-describedby` summary on the figure; initial load
does not move focus, a successful retry focuses the stage heading (`Pointer model`,
`tabindex="-1"`), and a repeated failure focuses `Try again`; readout is a `dl` with
non-colour text for every swatch (Zones named in words); reduced motion removes
transitions and spinner rotation; the stage has no drag/zoom trap; the Provisional
disclaimer is present in every state. Illustration labels are a decorative `aria-hidden`
overlay inside the viewport (projected through `--label-x`/`--label-y` plus chosen
`--label-dx`/`--label-dy` nudges, kept inside safe padding with collision avoidance and
hidden when they fit nowhere or on mobile), where the description, caption and readout
remain. Camera fitting per view is an implementation detail (Back legible, beam along the
back-face normal); DNP R1/R2 have no special visual style and the antenna keep-out is
modeled in data/tests only.

### 15.7 FigCraft mapping and component inventory

| FigCraft element | Kind | Variants / props | Where used |
| --- | --- | --- | --- |
| `Layout/PointerShell` | component set | `Viewport=Desktop, Mobile`; named `Content` slot | 1 instance per `/pointer` state frame (6 route instances) |
| `Domain/PointerStage` | component set | `State=Ready, Loading, Unavailable` × `Viewport=Desktop, Mobile`; 670×446 desktop, 350×346/350×609 mobile | composed inside `PointerShell` Content slots and as specimens; 1 instance per route state |
| `Domain/PointerReadout` | component set | `Viewport=Desktop, Mobile`; 346×856 / 350×856; 8 rows, 4 swatches, note; desktop shadow only | 1 per route state + specimen |
| `Draw/PointerStageArt` | component set | `View=Front, Top, Back` × `Viewport=Desktop, Mobile`; 660×300 / 330×150; all views carry the dashed two-shell casing ghost, 4 mounting holes and hex fasteners (nuts Front/Top, bolts Back), Front/Top the Ø7 mm button hole + Ø5.5 mm case button cap/plunger (2.0 mm proud of the front shell, z 8.1..17.6 mm, level with hex-nut tops; plan art shows no height) and USB opening, Back the Ø5 mm ToF hole ring/halo; 74 casing/mounting layers added this pass | Front desktop/mobile composed in `PointerStage` Ready variants and as specimens (2 each); Top and Back variants built with 0 instances (available for view-switch compositions) |
| `Core/StagePreset` | component set | `State=Default, Hover, Active, Focus, Disabled, ActiveDisabled` | 4 per `PointerStage` variant (Front active; Back/Top/Reset default; disabled presets in Loading/Unavailable), also in route states: 4 per state × 6 states = 24, plus 24 in the 6 `PointerStage` variants/specimens = 48 total (Default 12, Active 4, Disabled 24, ActiveDisabled 8) |
| `Layout/AppHeader` | existing set extended | added `Action=Dashboard` × `Descriptor`; home variants gained quiet `Pointer view` action | 1 per route state; `Pointer view` on home frames |
| `Draw/Icon` | existing set extended | added `Icon=Pointer`, `Icon=ArrowLeft` | header actions |
| `Core/Button` | existing set reused | Secondary Default for `Try again` in Unavailable; Quiet for header actions | 1 header instance per state; 2 in each Unavailable state (header + Try again) |

Token bindings: the pointer component layers and route frames bind their colours to the
stage/light variables (Draw/PointerStageArt including 126 new bindings for the casing
ghost, holes, hex fasteners and openings; Core/StagePreset 12; Domain/PointerStage;
Domain/PointerReadout 64; Layout/PointerShell 6; pointer route frames), plus footer meta
binding. Variables: 110 (95 light + 15 stage); palette 47 children. Intentional non-token
literals remain only for `#000000` stage floor shadows, light footer meta, and editor set
outlines (§14.5).

### 15.8 Evidence, verification and deviations

- **HTML design source verified:** static structure (duplicate ids, resolved hrefs/`use`
  refs, class coverage, state tokens); screenshots at 1280 (Ready Front, Loading,
  Unavailable, Back, Top), simulated 390 (Ready, Loading, Unavailable), and 320 (Ready,
  Unavailable); measured geometry as in §4.3 and §12. Back and Top view switches verified
  visually; no beam in Front/Top, amber beam out the back face in Back; presets disabled
  in Loading/Unavailable.
- **Implementation verified (recorded from the frontend/tester review; test suite re-run
  after the final casing changes):**
  the live Three.js scene renders from the canonical layout with per-view camera fitting
  (`fitCameraView`, FOV 38, 0.8 NDC margin, refit on resize); Loading is the initial stage
  state until the renderer is ready; WebGL/scene failures and `webglcontextlost` render the
  `role="alert"` fallback; `Try again` retries in place with the documented focus moves
  (stage heading on success, `Try again` on repeated failure); the front-zone fill, `USB`
  label, decorative projected label overlay with safe-padding/overlap avoidance and
  fit-nowhere hiding, and data-only DNP R1/R2 and antenna keep-out behaviors are in place;
  `pointer-model.test.ts` asserts lockstep with
  `electronics/pointer/handheld/handheld-layout.json` and SolidCraft blockout heights;
  unit tests (`PointerStage`, `StagePreset`, `ModelReadout`, `AppHeader`, route tests) and
  E2E (`tests/e2e/pointer.spec.ts`: gated chunk loading, WebGL failure + retry, 390/320
  reflow) pass: Vitest 181 passed across 25 files, Playwright E2E 16 passed, and
  typecheck, lint and build pass. The full suite (typecheck, lint, tests, E2E and browser
  checks) was re-run after the final casing changes and passes.
- **FigCraft verified:** saved clean (`dirty: false`, 288,013 bytes; 110 variables; 2,088
  Design System layers / 1,574 Screens layers) and reopened without repairs; all six
  `/pointer` state frames present with correct sizes/positions and nested state frames
  (desktop heights 1220 each; mobile 1576/1576/1839; route frames 1280×3852 and 390×5183);
  slot children in `PointerShell` content; copy checked across 225 text layers / 60 unique
  strings with no stale phrases (readout values/note, fallback facts, casing copy; SW1 only
  left of ESP32; no sideways beam); screenshots of desktop Ready/Unavailable and mobile
  Unavailable; six art variants and `StagePreset` states inspected; orphaned instances
  none. FigCraft was **edited** in the casing pass: `Draw/PointerStageArt` gained the
  two-shell casing ghost outline, four mounting holes, hex nuts (Front/Top) / hex bolt
  heads (Back), button hole + plunger and USB opening (Front/Top), and the back ToF hole
  ring (74 new layers; 126 new stage-variable bindings), and the readout/fallback copy was
  updated; the runtime camera/label/retry behaviors remain outside the static FigCraft
  model.
- **Deviations:** FigCraft Back/Top art variants are not composed into route frames (view
  switches are represented in the HTML and by the art variants + caption copy); FigCraft
  mobile shell uses 350px content/20px gutter/32px title vs the HTML's simulated-390
  `vw`-derived 308px content and 44px title; readout height 856 vs 847.8px from local font
  metrics/wrapping and the desktop Unavailable stage stays 670×446 vs HTML 454.3px;
  fonts are local stand-ins for system stacks; stage is static vector art in FigCraft and
  the HTML design source. The casing ghost outline, hex fasteners, mounting holes, button
  hole/plunger, USB opening and ToF hole ring are hand-placed illustrative approximations
  of the canonical casing (`handheld-layout.json` `casing`/`mounting_holes`), not
  fabrication geometry; the Back-view dashed casing ring is an emphasis halo (20 px
  diameter desktop / 10 px mobile, 6.67 mm) around the true Ø5 mm (15 px) back-shell hole,
  which the live Three.js scene draws with its Ø5 mm hole tube/rings. The live scene
  view-gates the front-shell casing hardware (USB opening outline, button rings/plunger and
  front hex nuts/bores) to Front/Top, keeping the shell outline, ToF hole/rings, back hex
  bolt heads and mounting holes visible in all views, matching the static art. The live
  scene's Ø5.5 mm case button cap/plunger height follows the casing record: 2.0 mm proud
  of the front shell outer face (z 8.1..17.6 mm, top level with the hex-nut tops). DNP
  R1/R2 are modeled but not visually distinguished in the live
  stage (no unexplained line-style encoding), and the ESP32 antenna keep-out is modeled in
  layout data/tests but not visualized.
- **Not verified / open (manual or outside this record pass):** real screen-reader run
  (NVDA/VoiceOver), automated axe audit and 200% text-zoom emulation remain manual/unverified
  (contrast pairs are measured; rem sizing and the 320px reflow were checked); physical
  hardware/electronics measurements and fabrication remain outside this pass (layout is
  `PROVISIONAL - not fabrication`); intermediate breakpoints 480/720/1024 not individually
  screenshot-checked; the live Three.js scene was not rendered in FigCraft (static art).
  The automated counts are no longer pending: Vitest 181 passed across 25 files,
  Playwright E2E 16 passed, and typecheck, lint and build pass (re-run after the final
  casing changes).
