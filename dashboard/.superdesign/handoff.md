# Auris dashboard design handoff

This design pass establishes the Auris dashboard design system and the screens designed so
far: sign-in (session gate), the authenticated home shell, the `/pointer` provisional model
stage and the `/headpiece` provisional model stage (including its two-shell casing and
strap keepers). The model stages are the 3D-visualisation surfaces; live hardware data and
the remaining test-administration screens extend this system and are not designed here.
The `/pointer`-specific handoff is in §15 and the `/headpiece` handoff is in §16; the shared
records are `design-system.md`, `auris-dashboard.design.html` and `auris-dashboard.figcraft`.

## 1. Goal, audience, constraints

**Goal.** Give a researcher a calm, trustworthy console for administering Auris navigation
tests from another machine on the local network: sign in, see whether test sessions exist,
recover cleanly when something is down or the session has ended, and inspect provisional
3D models of the handheld pointer and the head-mounted headpiece so the dashboard's
visualisation surfaces are established before live hardware data exists. The headpiece
model includes a provisional two-shell casing with strap keepers; it is a blockout, not
fabrication authority.

**Audience.** Researchers and lab assistants running test sessions with participants present
and waiting. They use the dashboard in short bursts between tasks, often on a laptop or tablet
at the test bench, and need to read state at a glance and recover without hunting. The
`/pointer` and `/headpiece` views are also used while briefing or checking the hardware
layout with the device in hand, often on the same laptop or tablet on the local network.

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
- Headpiece geometry is provisional and kept in lockstep with the electronics records
  (`electronics/headpiece/layout/headpiece-layout.json`, its layout record and the
  provisional two-shell casing/strap blockout being modeled in parallel). The casing (102 ×
  54 mm outer footprint, ~30.1 mm thick, 2 mm walls, split at the PCB midplane) and its
  Ø26 mm camera aperture, left/right USB openings and integral 22 × 4 mm strap keeper slots
  are provisional, not fabrication authority; no strap is included in the model.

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

**Headpiece view direction: the same instrument stage, with the casing as a light ghost.**
`/headpiece` mirrors `/pointer` with the same stage tokens, four presets, caption pattern
and light `Model notes` card. The headpiece is worn on the head, so the illustration adds
the provisional two-shell casing as a dashed ghost/cutaway around the electronics (panel
fill, muted dashed outer outline and inner wall line) so the carrier, camera module,
sensors, ESP32, hex fasteners and both USB cables remain legible. The casing's defining
features are called out directly in art and copy: the Ø26 mm aperture centred on the
camera lens, the left camera USB-C opening and cable (front shell, `--stage-front`), the
right ESP32 USB opening and cable (back shell, `--stage-tof`) on the opposite side, the
integral left/right strap keepers near the top with 22 × 4 mm slots (strap not included),
and the four M2.5 hex bolts closing the shells through H1–H4. The illustration never
implies an electrical connection or hub between CAM1 and U1: CAM1 is screwed to the
front only, its own cable exits left directly to the host, and U1 has its own right-side
cable. Alternatives rejected: solid opaque casing walls (would hide the electronics and
contradict the cutaway requirement), one shared side USB trunk (physically wrong — the
notes and art show two independent links), and dropping the casing to keep the board-only
view (misses the strap attachment requirement and the user's strap/wear task).

## 3. Files

| File | Role |
| --- | --- |
| `dashboard/.superdesign/design-system.md` | Concrete tokens (including the 15 `--stage-*` tokens and measured contrast; no new tokens were needed for the headpiece casing/strap), type, spacing, motion, component rules including headpiece components, CSS Module contract, exact token CSS export. |
| `dashboard/.superdesign/auris-dashboard.design.html` | Canonical visual design source: shared SVG sprite (including the headpiece icon), component specimens, four route frames (`#frame-login`, `#frame-home`, `#frame-pointer`, `#frame-headpiece`) with switchable states and viewport sizes. Self-contained, no external assets. |
| `dashboard/.superdesign/auris-dashboard.figcraft` | Native FigCraft document: variables (110, including the 15 stage colour variables; unchanged), text/effect styles, component library (23 sets, 125 components) and the `Screens` route frames with every desktop/mobile state for `/login`, `/`, `/pointer`, and `/headpiece` (including provisional casing/strap art). Visual design, components, variables and assets only; specs stay in these `.md` records. |
| `dashboard/.superdesign/handoff.md` | This implementation record. |

## 4. Screen and state inventory

The route frames live in `auris-dashboard.design.html` under the **Screens** heading. Each
frame has a state selector (a `role="group"` of toggle buttons) and a Desktop/Mobile
viewport selector. The frame starts in its default state; the tab labels mirror the state.
The route frames are `/login`, `/`, `/pointer`, and `/headpiece`.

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
attributes/classes for `[data-attr-when]` / `[data-class-when]`. Note: the pointer and
headpiece frames each use their own inline view-switch script to toggle view groups,
caption and description/summary text; the state-tab script still toggles their `[data-when]`
blocks. In the product, render only the current state's content; the shell is
`min-height: 100dvh` with `main` growing, and each state's content is auto-height, so a
shorter error or gate state moves the footer up rather than leaving blank space. The design
frames use a shorter minimum height to make that reflow visible. No hidden page-level
variant is needed because each state lives in the same auto-height column. Breakpoint
behaviour must still be checked per state: the design source provides Desktop and Mobile for
each state. The mobile home states were increased to 612px in the FigCraft file to absorb the
116px stacked header (three actions wrap to two rows); pointer/headpiece route frames grow
with their slots automatically.

### 4.3 `/pointer` — `#frame-pointer`

Default state: **Ready** (pointer model shown from the front). The route works without a
database read and without the admin session; it is a static, provisional model, not live
hardware data. The header carries quiet `Headpiece view` (headpiece icon, link to
`/headpiece`) and `Dashboard` (left-arrow icon, link to `/`) actions; the home header carries
matching `Pointer view` and `Headpiece view` quiet actions linking to the two model views.

| State (tab) | `data-state` | Trigger in the GUI | What is shown |
| --- | --- | --- | --- |
| Ready | `ready` | Three.js scene and geometry start and the stage reports ready (the initial state is Loading until then) | Shell with `Headpiece view` + `Dashboard` actions; page head ("Pointer view" + lede); dark stage with bar ("Pointer model", `Provisional` badge, four view presets `Front`, `Back`, `Top`, `Reset view`), viewport with the interactive Three.js model (camera fitted per view; Front default), and caption (`Front view · provisional handheld layout`); light `Model notes` card with eight rows, four swatches and note. |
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
column. With the extended header navigation the pointer mobile header is 72px tall at 390px
in the product/FigCraft; FigCraft mobile pointer route states are now 1584/1584/1847 high
and the route frame is 390×5207.

### 4.4 `/headpiece` — `#frame-headpiece`

Default state: **Ready** (headpiece model shown from the front). The route works without a
database read and without the admin session; it is a static, provisional model, not live
hardware data. The header carries quiet `Pointer view` (pointer icon, link to `/pointer`)
and `Dashboard` (left-arrow icon, link to `/`) actions, mirroring the pointer header and the
home header's `Pointer view` / `Headpiece view` links. The model includes the provisional
two-shell casing with strap keepers: camera mechanically mounted on the front but
electrically isolated with its own left-exit USB cable; ESP32 on the back with its own
right-exit USB cable; no hub.

| State (tab) | `data-state` | Trigger in the GUI | What is shown |
| --- | --- | --- | --- |
| Ready | `ready` | Three.js scene and geometry start and the stage reports ready (the initial state is Loading until then) | Shell with `Pointer view` + `Dashboard` actions; page head ("Headpiece view" + lede); dark stage with bar ("Headpiece model", `Provisional` badge, four view presets `Front`, `Back`, `Top`, `Reset view`), viewport with the interactive Three.js model (Front default; provisional two-shell casing/strap blockout, Ø26 camera aperture, left/right USB exits, strap keepers with 22 × 4 mm slots), caption `Front view · provisional headpiece layout`; light `Model notes` card with eight rows (Board, Camera, Camera mount, Controller, Sensors, Strap keepers, USB links, Passives), four swatches and note. |
| Loading | `loading` | Route has rendered and the Three.js scene/geometry is still starting (initial state) | Same shell, page head, stage bar and readout; presets disabled; stage `aria-busy="true"`; viewport `role="status"` with 20px amber spinner, "Preparing the headpiece model…", body copy and two static skeleton bars; caption `Starting the 3D view`. Readout stays fully available. Initial load does not move focus. |
| Unavailable | `unavailable` | WebGL/renderer cannot start, scene init fails, the WebGL context is lost, or a retry fails again | Same shell, page head, stage bar and disabled presets; viewport shows the fallback (`role="alert"`, labelled by heading): heading "3D view unavailable", body copy, five essentials (casing/strap/Ø26 aperture/two direct USB links/no strap included), secondary `Try again` button; caption `Static summary · provisional headpiece layout`. Readout stays fully available. `Try again` retries renderer init in place; success focuses the stage heading (`Headpiece model`, `tabindex="-1"`), repeated failure keeps Unavailable and focuses `Try again`. |

**Views and presets (Ready only).** `Front`, `Back`, `Top` are toggles (`aria-pressed`),
`Reset view` returns to Front (no `aria-pressed`). Selecting a view swaps the scene content,
caption label (`Front view` / `Back view` / `Top view`), accessible description and summary.
The HTML design source swaps static SVG groups (`data-view-group`: `front top`, `back`, with a
Top-only plan centreline): Front and Top draw the front/outward plan with Case_Front, the
Ø26 aperture over CAM1, the left camera cable solid, strap keepers with 22 × 4 mm slots, U2/U3
and passives solid, U1 dashed, the antenna keep-out and the right ESP32 cable dashed; Back
draws Case_Back around solid U1 with its right cable, front-side parts and Ø26 aperture
dashed, strap keepers visible in silhouette, hex bolt heads at H1–H4, and keep-out blue.
Desktop illustration labels name the casing (`Case_Front` / `Case_Back · 102 × 54 mm`,
`30.1 mm thick`), `96 × 48 mm`, `strap keeper`, `22 × 4 mm slot`, `Ø26 lens aperture`,
`CAM1 · OV9281`, `H5–H8 · M2 · 4 mm standoffs` (or `M2 screws` on Back), `U1`, `U2 MPU6050`,
`U3 HMC5883L`, `C1/C2/C3`, `R1 DNP` / `R2 DNP`, `antenna keep-out`, H1–H4, both USB labels
(`camera USB → host`, `ESP32 USB → host`) and the bottom note
`no electrical link (CAM1, U1) · two direct USB links, no hub · strap not included`. The
mobile breakpoint hides illustration labels; descriptions/summary and readout carry every
name.

**Casing/strap and provisional caveat.** The two-shell casing is a provisional blockout
(102 × 54 mm outer footprint, ~30.1 mm outer thickness front to back, 2 mm walls, split at
the PCB midplane; Case_Front with Ø26 aperture, left USB-C opening and integral left/right
strap keepers for a ~20 mm strap; Case_Back with right USB opening; four M2.5 hex bolts
through H1–H4; strap not included). It is not fabrication authority. The stage draws it as
a dark instrument cutaway (dashed muted outline + panel ghost fill, `--stage-front` for the
front aperture/left cable, `--stage-tof` for the back opening/right cable/keep-out); no new
tokens or variables are introduced.

**State switching and reflow.** The three states share the stage bar, figure and readout in
one auto-height column. Measured in the HTML design source: desktop stage 670×447
Ready/Loading and 670×552 Unavailable (viewport 442), readout 346×1215, viewport frame
1142×1607; the readout column keeps the page height constant (page 1200×1730 frame) while
the Unavailable stage grows. On mobile simulated 390 (308px content):
stage 308×366 Ready, 308×347 Loading, 308×838 Unavailable; readout 308×1339; frame heights
2250/2232/2723 so Unavailable pushes the readout and footer down. FigCraft: Desktop state
frames 1280×1614 (stage 670×446 or 670×557, readout 346×1225), route 1280×5034; Mobile state
frames 390×1978/1978/2421 (stage 350×346/346/789, readout 350×1225), route 390×6569. No
hidden page-level variant is needed.

## 5. Responsive behaviour

Named breakpoints are defined in `design-system.md` (§ Layout and breakpoints): base
(320–479px), `sm` 480px, `md` 720px, `lg` 1024px, `xl` 1280px.

- **Sign-in.** Below 1024px (`lg`) the identity column and the form stack: wordmark and
  "Test administration" at the top, headline and lede, then the card. The azimuth dial is
  hidden below `lg` so the form stays above the fold. The card loses its shadow and its
  padding drops to 24px below 720px (`md`). At 320px everything is one column with a 20px
  page gutter; headline drops to `--text-2xl`.
- **Home shell.** Desktop header shows wordmark, the quiet `Pointer view` and `Headpiece view`
  actions, then "Sign out" (or "Sign in" when expired); the "Test administration" descriptor
  is shown from 720px up. Below 720px the descriptor hides, the header stacks the brand above
  a right-aligned action row, and the three actions wrap: 116px header at 390px (two action
  rows) and ≈160px at 320px (three action rows). Footer stacks to two lines below 720px. The
  empty state stacks the dial mark above the copy below 720px. The gate card takes full width
  with 24px padding.
- **Model view headers (`/pointer`, `/headpiece`).** Below 720px the header stacks the brand
  row above a right-aligned action row. The two actions (`Headpiece view` + `Dashboard` on
  pointer; `Pointer view` + `Dashboard` on headpiece) are 72px tall at 390px; at 320px they
  wrap to two rows (≈116px). No horizontal scroll.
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
  FigCraft mobile pointer states are 1584/1584/1847 high (route 390×5207) after the 72px
  mobile header.
- **Headpiece view (`/headpiece`).** Same breakpoints and two-column → one-column switch as
  `/pointer`; stage 670px desktop / full column mobile, readout 346px desktop / full width
  mobile; desktop stage 447px (552px in HTML Unavailable) beside a 1225px FigCraft / 1215px
  HTML readout, so the readout column keeps the page height constant. Mobile simulated 390
  (308px content): stage 308×366 Ready, 308×347 Loading, 308×838 Unavailable, readout
  308×1339, frame 2250/2232/2723 high (Unavailable pushes readout and footer down). FigCraft
  mobile 390: stage 350×346/346/789, readout 350×1225, state frames 1978/1978/2421, route
  390×6569. At 320px one column, presets wrap, SVG scales to the column and labels hide;
  no horizontal overflow (checked).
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
| Header action | `Pointer view` (quiet link with pointer icon to `/pointer`), `Headpiece view` (quiet link with headpiece icon to `/headpiece`), then `Sign out` (header action in Session ended state: `Pointer view`, `Headpiece view` then `Sign in`) |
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
| Header action | `Headpiece view` (quiet link with headpiece icon to `/headpiece`) then `Dashboard` (quiet link with left-arrow icon, returns to `/`) |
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

### Headpiece view

| Element | Copy |
| --- | --- |
| Wordmark | `Auris` |
| Header descriptor | `Test administration` |
| Header action | `Pointer view` (quiet link with pointer icon to `/pointer`) then `Dashboard` (quiet link with left-arrow icon, returns to `/`) |
| Page title | `Headpiece view` |
| Page lede | `A provisional model of the headpiece carrier. Choose a view to inspect the camera, sensors and ESP32; the notes beside it name each part.` |
| Stage heading | `Headpiece model` |
| Stage badge | `Provisional` |
| Preset group accessible label | `View preset` |
| View presets | `Front` (default pressed), `Back`, `Top`, `Reset view` (action) |
| Ready caption | `Front view · provisional headpiece layout` (label changes to `Back view` / `Top view`) |
| Loading caption | `Starting the 3D view` |
| Unavailable caption | `Static summary · provisional headpiece layout` |
| Loading title | `Preparing the headpiece model…` |
| Loading body | `The 3D view is starting. The model notes stay available while it loads.` |
| Unavailable title | `3D view unavailable` |
| Unavailable body | `This browser couldn't start the interactive model. The essentials of the headpiece layout:` |
| Unavailable facts (five items, in order) | `Carrier 96 × 48 × 1.6 mm in a 102 × 54 × 30.1 mm two-shell casing (2 mm walls, provisional); 4× M2.5 hex bolts through H1–H4` · `Case_Front has a Ø26 mm lens aperture over CAM1, 4× 4.0 mm standoffs through H5–H8, and integral left/right strap keepers with 22 × 4 mm slots for a ~20 mm strap (strap not included)` · `CAM1 OV9281 camera is front-left and screwed only, with no electrical connection to the ESP32 or carrier; its own USB cable exits left through the Case_Front opening directly to the host` · `U1 30-pin ESP32 DevKit V1 on the back centre-right; its own USB cable exits right through the Case_Back opening directly to the host; two direct host USB links, no hub` · `U2 MPU6050 head IMU above U3 HMC5883L magnetometer on the front centre-right; antenna keep-out at U1's -x end; C1–C3, R1/R2 (DNP)` |
| Unavailable action | `Try again` |
| Readout heading | `Model notes` |
| Readout — Board | term `Board`; value `96 × 48 × 1.6 mm 2-layer carrier · 102 × 54 × 30.1 mm two-shell casing (provisional)` (board swatch) |
| Readout — Camera | term `Camera`; value `CAM1 · OV9281 USB UVC · front left, 25 × 25 mm · Ø10 mm lens behind Ø26 mm front aperture` (front swatch) |
| Readout — Camera mount | term `Camera mount`; value `4× 4.0 mm standoffs, 4× M2 through H5–H8 · screwed only; no electrical connection to ESP32 or carrier` |
| Readout — Controller | term `Controller`; value `U1 · 30-pin ESP32 DevKit V1 · back centre-right, antenna keep-out at −x` (tof swatch) |
| Readout — Sensors | term `Sensors`; value `U2 MPU6050 head IMU above U3 HMC5883L magnetometer · front centre-right` (front swatch) |
| Readout — Strap keepers | term `Strap keepers`; value `Case_Front integral left & right side loops · 22 × 4 mm slots for a ~20 mm strap · strap not included` |
| Readout — USB links | term `USB links`; value `Two direct host links, no hub: CAM1 exits left via Case_Front; U1 exits right via Case_Back` |
| Readout — Passives | term `Passives`; value `C1/C2 100 nF · C3 100 µF · R1/R2 4.7 kΩ pull-ups (DNP by default)` |
| Readout note | `Provisional layout, not live hardware data. The two-shell 102 × 54 × 30.1 mm casing (2 mm walls) and strap keepers are a provisional blockout, not fabrication authority; no head strap is included. Case_Front carries the Ø26 mm camera aperture and left USB-C opening; Case_Back carries the right USB opening. Four M2.5 hex bolts close the shells through H1–H4. CAM1 is screwed to the front on 4.0 mm standoffs and connects directly to the host by its own USB-C cable through the left opening, with no electrical connection to the ESP32 or carrier nets. The back-side ESP32 has its own direct USB cable through the right opening: two host USB links, no hub. Module sizes, heights and the camera connector edge are assumed. Positions can change.` |
| Stage SVG title / descriptions | title `Headpiece model`; descriptions per view (non-3D equivalent of the stage; the SVG `<desc>` and hidden summary update with the view): **Front** — `96 by 48 millimetre provisional headpiece carrier in a 102 by 54 by 30.1 millimetre two-shell casing with 2 millimetre walls, on a dark stage, shown from the front or outward face. Case_Front has a Ø26 millimetre aperture over the 25 by 25 millimetre OV9281 camera module CAM1, which sits front-left on 4.0 millimetre standoffs with its Ø10 millimetre lens pointing outward. Integral strap keepers sit on the left and right outer sides near the top, each with a 22 by 4 millimetre slot for a 20 millimetre strap; no strap is included. CAM1 is screwed only and has no electrical connection to the ESP32 or carrier; its own USB cable exits left through the Case_Front opening directly to the host. On the front centre-right, U2 GY-521 (MPU6050) head IMU sits above U3 GY-271 (HMC5883L) magnetometer, beside 100 nF caps C1 and C2, 100 µF cap C3, and 4.7 kΩ pull-ups R1 and R2 (DNP by default). The back-side ESP32 DevKit V1 U1 is dashed at the back centre-right with its antenna keep-out at its -x end; its own USB cable exits right through the Case_Back opening directly to the host. The casing is closed by four M2.5 hex bolts through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks; camera holes H5–H8 pass through under CAM1. Two direct USB links, no hub. The layout and casing are provisional, not live hardware data.`; **Back** — `The same 96 by 48 millimetre headpiece carrier in its 102 by 54 by 30.1 millimetre two-shell casing, shown from the back or head side. Case_Back wraps the 30-pin ESP32 DevKit V1 U1 at the back centre-right; its antenna sits at the -x end over the dashed antenna keep-out, and its own USB cable exits right through the Case_Back opening directly to the host. Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks. The front-side parts are dashed: the 25 by 25 millimetre OV9281 camera module CAM1 front-left on 4.0 millimetre standoffs inside the Case_Front Ø26 millimetre aperture; its own USB cable exits left through the front-shell opening directly to the host, and it has no electrical connection to U1 or the carrier nets. The front-shell strap keepers are visible at the left and right outer sides near the top, each with a 22 by 4 millimetre slot for a 20 millimetre strap; no strap is included. U2 GY-521 (MPU6050) head IMU, U3 GY-271 (HMC5883L) magnetometer, caps C1–C3 and DNP pull-ups R1/R2 are dashed; the M2 camera screws pass through H5–H8 from this side. Two direct USB links, no hub. The layout and casing are provisional, not live hardware data.`; **Top** — `The 96 by 48 millimetre headpiece carrier in its 102 by 54 by 30.1 millimetre two-shell casing seen in plan. Case_Front carries the Ø26 millimetre aperture over the front-left 25 by 25 millimetre OV9281 camera module CAM1, mounted on 4.0 millimetre standoffs with its Ø10 millimetre lens pointing outward; its own USB cable exits left through the front-shell opening directly to the host, and its screwed-only mount has no electrical connection to the ESP32 or carrier nets. Integral strap keepers on the left and right outer sides near the top each have a 22 by 4 millimetre slot for a 20 millimetre strap; no strap is included. Front centre-right, U2 GY-521 (MPU6050) head IMU sits above U3 GY-271 (HMC5883L) magnetometer, with C1/C2 100 nF, C3 100 µF, and DNP pull-ups R1/R2. The back-side ESP32 DevKit V1 U1 is dashed at the back centre-right with its antenna keep-out at its -x end; its own USB cable exits right through the Case_Back opening directly to the host. Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks; camera holes H5–H8 pass through under CAM1. Two direct USB links, no hub. The layout and casing are provisional, not live hardware data.` |
| Stage summaries (visually hidden `#hp-stage-summary`, updated per view) | **Front** — `Headpiece carrier model on a dark stage, shown from the front or outward face. A 96 by 48 millimetre board in a 102 by 54 by 30.1 millimetre two-shell casing with 2 millimetre walls. Case_Front has a Ø26 millimetre aperture over the 25 by 25 millimetre OV9281 camera CAM1, front-left on 4.0 millimetre standoffs; its own USB cable exits left through the front-shell opening directly to the host, it is screwed only, and it has no electrical connection to the ESP32 or carrier nets. Integral left and right strap keepers each have a 22 by 4 millimetre slot for a 20 millimetre strap; no strap is included. Front centre-right, U2 MPU6050 head IMU sits above U3 HMC5883L magnetometer, with caps C1–C3 and DNP pull-ups R1/R2. The back-side ESP32 DevKit V1 U1 is dashed at the back centre-right, antenna at the -x keep-out, its own USB cable exiting right through the back-shell opening to the host. Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks. Two direct USB links, no hub. This is a provisional layout, not live hardware data.`; **Back** — `Headpiece carrier model on a dark stage, shown from the back or head side. A 96 by 48 millimetre board in a 102 by 54 by 30.1 millimetre two-shell casing with 2 millimetre walls. Case_Back wraps the 30-pin ESP32 DevKit V1 U1 at the back centre-right, antenna at the -x keep-out, its own USB cable exiting right through the back-shell opening directly to the host. Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks. Front-side parts are dashed: the 25 by 25 millimetre OV9281 camera CAM1 front-left on 4.0 millimetre standoffs inside the Ø26 millimetre front-shell aperture, its own USB cable exiting left through the front-shell opening directly to the host with no electrical connection to U1 or carrier nets; U2 MPU6050 head IMU above U3 HMC5883L magnetometer; caps C1–C3; DNP pull-ups R1/R2. Front-shell strap keepers are visible at left and right, each with a 22 by 4 millimetre slot for a 20 millimetre strap; no strap is included. Camera screws pass through H5–H8 from this side. Two direct USB links, no hub. This is a provisional layout, not live hardware data.`; **Top** — `Headpiece carrier model on a dark stage, shown in plan. A 96 by 48 millimetre board in a 102 by 54 by 30.1 millimetre two-shell casing with 2 millimetre walls. Case_Front carries the Ø26 millimetre aperture over the front-left 25 by 25 millimetre OV9281 camera CAM1 on 4.0 millimetre standoffs, lens pointing outward; its own USB cable exits left through the front-shell opening directly to the host, it is screwed only, and it has no electrical connection to the ESP32 or carrier nets. Integral left and right strap keepers each have a 22 by 4 millimetre slot for a 20 millimetre strap; no strap is included. Front centre-right, U2 MPU6050 head IMU sits above U3 HMC5883L magnetometer, with caps C1–C3 and DNP pull-ups R1/R2. The back-side ESP32 DevKit V1 U1 is dashed at the back centre-right, antenna at the -x keep-out, its own USB cable exiting right through the back-shell opening to the host. Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks; H5–H8 pass through under CAM1. Two direct USB links, no hub. This is a provisional layout, not live hardware data.` |
| Illustration labels (desktop; hidden ≤720px) | `Case_Front · 102 × 54 mm` / `Case_Back · 102 × 54 mm`, `30.1 mm thick`, `96 × 48 mm`, `strap keeper`, `22 × 4 mm slot`, `front · camera mount`, `Ø26 lens aperture`, `CAM1 · OV9281` (Back: `CAM1 · front`), `H5–H8 · M2 · 4 mm standoffs` (Back: `H5–H8 · M2 screws`), `U1 ESP32 · back` (Back: `U1 ESP32 DevKit V1`, `back · 30-pin`), `U2 MPU6050`, `U3 HMC5883L`, `C1`, `C2`, `C3`, `R1 DNP`, `R2 DNP`, `antenna keep-out`, `H1`–`H4`, `camera USB → host`, `ESP32 USB → host`, `no electrical link (CAM1, U1) · two direct USB links, no hub · strap not included` |
| Footer left / right | `Auris dashboard` / `Local network only` |

Design-source-only labels (not product copy): state tab labels ("Default", "Validation",
"Signing in", "Wrong password", "Server unreachable", "Success", "Empty", "Loading",
"Can't load", "Session ended", "Ready", "Loading", "Unavailable"), "Desktop", "Mobile",
"Components", "Screens", "Route". Pointer and headpiece view copy is provisional/placeholder
model copy; the hardware names, layout statements and headpiece casing/strap dimensions
must be re-checked against the electronics records before being shown as verified data
(see §13/§16).

## 7. Component inventory

Component names map to implementation files as in the CSS Module contract
(`design-system.md`). "Route instances" counts instances across `/login`, `/`, `/pointer`
and `/headpiece`; the "Specimen" column counts the component library on the same page.
Counts for the shared components list route-rendered instances, not the hidden state copies.

| Component | Variants | Key properties | Route instances | Specimen |
| --- | --- | --- | --- | --- |
| `Wordmark` | — | size inherits; plain text | 4 (login masthead, home header, pointer header, headpiece header) | 1 |
| `Button` | `primary`, `secondary`, `quiet`; `block`; `loading` (`aria-busy`); native `disabled` | `type`, `disabled`, `loading`, `icon` slot | 12 (login submit; home `Try again`; home gate `Sign in`; home header `Pointer view`, `Headpiece view`, `Sign out`/`Sign in`; pointer header `Headpiece view`, `Dashboard`; pointer `Try again`; headpiece header `Pointer view`, `Dashboard`; headpiece `Try again`; plus quiet links rendered as `a.button` in the HTML) | 13 |
| `TextField` | default, focus, invalid, disabled, with hint, password with toggle | `id`, `name`, `type`, `label`, `value`, `autocomplete`, `hint`, `error`, `disabled`, `showPassword`, `onTogglePassword` | 2 (username, password) plus 2 toggle buttons inside password field | 6 |
| `Alert` | `danger`, `success`, `info`; `panel` (page-level) | `title?`, text, `role` (`alert`/`status`), optional children (action) | 4 (login auth, login server, login success, home error panel) | 3 |
| `EmptyState` | default; stacked on mobile | `title`, body, optional mark, optional action slot | 1 (home) | 1 |
| `SessionGate` | default | `title`, body, action label/target | 1 (home expired) | 0 |
| `LoginCard` | default | children; state comes from the form | 1 (login) + form | 0 |
| `AppHeader` | `home` / `pointer` / `headpiece`; home swaps `Sign out` / `Sign in` by `signedIn` | `variant?: "home" \| "pointer" \| "headpiece"`, `signedIn?: boolean`, `onSignOut?: () => void`; home renders quiet `Pointer view` + `Headpiece view` then the session action; pointer renders `Headpiece view` + `Dashboard`; headpiece renders `Pointer view` + `Dashboard` | 1 per home state, 1 per pointer state, 1 per headpiece state | 0 |
| `AppFooter` | default | — | 1 per home state, 1 per pointer state, 1 per headpiece state | 0 |
| `AppShell` | default | children | wraps home page | 0 |
| `PointerStage` | `ready`, `loading`, `unavailable` | `state`, `view` (`front`/`back`/`top`), `attempt`, `onView`, `onReset`, `onRetry`, `onReady`, `onUnavailable` | 1 per pointer state | 1 (hero specimen) |
| `HeadpieceStage` | `ready`, `loading`, `unavailable`; views `front`/`back`/`top` | same prop contract as `PointerStage`; reads headpiece layout + provisional casing/strap blockout | 1 per headpiece state | 1 (hero specimen) |
| `StagePreset` | default, hover, active (`aria-pressed="true"`), focus-visible, disabled, active+disabled | `pressed`, `disabled`, `children` (label) | 4 per pointer state and 4 per headpiece state (Front, Back, Top, Reset view) | 6 variants shown in the library |
| `ModelReadout` | desktop, mobile (layout) | none; fixed pointer eight-row content | 1 per pointer state | 1 |
| `HeadpieceReadout` | desktop, mobile (layout) | none; fixed headpiece eight-row content in a separate `HeadpieceReadout` component | 1 per headpiece state | 1 |
| `Spinner` | default | inherits `currentColor`, 1em | 1 (pending submit) + 1 per pointer/headpiece loading state (20px amber) | 1 |
| `Skeleton` | `line` (`short`/`medium`/`long`), `dot` | decorative (`aria-hidden`) | 9 (3 home rows × dot + 2 lines) + 2 pointer loading bars + 2 headpiece loading bars | 9 |
| `Icon` (`Icon.tsx`) | inline SVG marks | `name` (`alert`, `check`, `info`, `eye`, `eyeOff`, `signOut`, `clock`, `pointer`, `headpiece`, `arrowLeft`, `dial`, `dialEmpty`); `size` (`sm`, `md` default, `lg`, `xl`, `fill`); always `aria-hidden="true"` | inline icons on alert/field/header actions (including `pointer`, `headpiece` and `arrowLeft`) plus the dial marks | 6 |

`HeadpieceStageArt` is FigCraft/design-source vector artwork (six variants Front/Top/Back ×
Desktop/Mobile), equivalent to the `Draw/PointerStageArt` set; the implementation owns the
Three.js scene and produces the same geometry from the electronics record.

**Deliberate one-offs** (live in the page module, not a shared component):

- The sign-in identity column: display headline, lede, and the azimuth dial. They exist only
  on `/login`; extracting a component would add props with a single caller.
- The home page heading (`h1` "Test sessions" + lede) and the page shell's footer fact line.
- The password toggle is part of `TextField` anatomy rather than a standalone Button variant.
- The skeleton row geometry (dot + two lines) belongs to the home page; `Skeleton` is only
  the bar primitive.
- The pointer and headpiece page heads (`h1` "Pointer view"/"Headpiece view" + lede) and the
  stages are one-off artwork/behavior owned by `PointerStage`/`HeadpieceStage`, not a
  reusable stage component: in the HTML/FigCraft design source the stages are static SVG
  illustrations (`660×300`), while the product components own the Three.js scene, per-view
  camera fitting, canvas, decorative label overlay, casing/strap geometry and retry
  behavior. The overlay label spans are presentational items generated from the stage's
  label data, not a separate component.
- The `Provisional` badge is a styled span in the stage bar, not a general Badge component
  (single use).
- The header mobile wrap (brand row, then right-aligned wrapping action row) is a layout
  behaviour of `AppHeader`, not a separate component.

No repeated element is a flat copy in the design source: wordmark, button, field, alert,
empty state, gate, skeleton bar, spinner, stage preset, pointer/headpiece stage, model
readouts, and icons all use shared classes/symbols; the route frames share every
component's CSS. In the FigCraft file, the same holds via components and instances: route
frames compose `LoginShell`, `AppShell`, `PointerShell` and `HeadpieceShell` instances, and
both stages compose `StagePreset` and the `PointerStageArt` / `HeadpieceStageArt` instances
rather than pasted copies.

## 8. Token and CSS variable mapping

The exact custom properties to export are in `design-system.md` § Token export. Summary:

- **Colour**: `--bg`, `--surface`, `--surface-sunken`, `--text`, `--text-muted`,
  `--text-subtle`, `--border`, `--border-strong`, `--action`, `--action-hover`,
  `--action-active`, `--on-action`, `--accent`, `--accent-bright`, `--accent-tint`,
  `--danger*`, `--success*`, `--info*` (mark, text, tint, border), `--focus`; plus the 15
  dark-stage tokens scoped to `/pointer` and `/headpiece`: `--stage-bg`, `--stage-panel`,
  `--stage-border`, `--stage-line`, `--stage-grid`, `--stage-text`, `--stage-muted`,
  `--stage-board`, `--stage-board-edge`, `--stage-module`, `--stage-beam`, `--stage-tof`,
  `--stage-tof-zone`, `--stage-front`, `--stage-front-zone` (measured contrast and use rules
  in `design-system.md` § Dark stage sub-palette). No new tokens were added for the
  headpiece casing/strap; it reuses the stage tokens.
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
| `.page.page-headpiece` / `.headpiece-main` / `.headpiece-layout` | `div#headpiecePage` / `main#headpieceMain` / `div#headpieceLayout` in `headpiece.module.css` |
| `.headpiece-stage` / `.stage-*` | `section#headpieceStage` in `HeadpieceStage.module.css` (shared stage anatomy: bar, heading, presets, figure, viewport/fallback, caption, overlay labels) |
| `.headpiece-readout` / `.readout-*` | `aside#headpieceReadout` in `HeadpieceReadout.module.css` (`h2#readoutTitle`, `dl#readoutList`, `.readoutRow`, `.readoutTerm`, `.readoutValue`, `.readoutSwatch`, `.readoutNote`) |
| `.app-header` / `.header-actions` | `header#appHeader` / `div#appHeaderActions` in `AppHeader.module.css`; mobile container query stacks brand row above the right-aligned wrapping action row |

The design source uses a container query at 45rem only to let one browser window show both
viewports; the product uses media queries at the named breakpoints (720px, 1024px). Headpiece
style values remain existing tokens; casing/strap ghost uses `--stage-panel` fill,
`--stage-muted` dashed outlines, `--stage-front` (Case_Front aperture/left opening/camera),
`--stage-tof` (Case_Back opening/right ESP32 cable/keep-out), `--stage-board-edge`
(fasteners/connectors).

## 9. Accessibility notes

- **Focus order.** `/login`: masthead (non-interactive) → Username → password toggle (after
  the password input in DOM order, visually inside the field) → Password → Sign in. The
  error alert is not focusable; it is announced via `role="alert"`. `/`: header `Pointer view`
  → `Headpiece view` → `Sign out`/`Sign in` → (error state) `Try again`; (expired) gate
  `Sign in`. `/pointer`: header `Headpiece view` → `Dashboard` → `Front` → `Back` → `Top` →
  `Reset view` → (Unavailable only) `Try again`. `/headpiece`: header `Pointer view` →
  `Dashboard` → `Front` → `Back` → `Top` → `Reset view` → (Unavailable only) `Try again`.
  Initial load does not move focus. No focus traps; the growing header navigation keeps
  visible labels and wraps on mobile (a skip link is only needed if more controls are added).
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
- **Reflow.** Verified at 320px width for sign-in (default), home (error) and the pointer
  and headpiece routes; the pointer and headpiece stages/readouts were checked at 320px with
  no horizontal overflow. Mobile headers stack the brand above a right-aligned wrapping
  action row (two actions fit one 40px row at 390px; home's three actions wrap to two rows;
  at 320px model actions wrap to two rows and home actions to three). All other states share
  the same column rules. Spacing and type are rem-based for 200% zoom. The dial is decorative
  and `aria-hidden`, so hiding it on mobile loses no information.
- **Pointer view (`/pointer`).** Focus order: header `Headpiece view` → `Dashboard` → `Front`
  → `Back` → `Top` → `Reset view` → (Unavailable only) `Try again`. Initial load does not
  move focus (the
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
- **Headpiece view (`/headpiece`).** Same focus, loading, fallback and reduced-motion
  contract as `/pointer`: focus order header `Pointer view` → `Dashboard` → presets →
  (Unavailable only) `Try again`; presets disabled and skipped in Loading/Unavailable;
  `role="status"` + `aria-busy="true"` for Loading; `role="alert"` fallback labelled
  `3D view unavailable` with five casing/strap essentials `Try again` retries in place and
  focus moves to `Headpiece model` (`tabindex="-1"`) on success or back to `Try again` on
  repeated failure; initial load does not move focus; lost WebGL context enters Unavailable.
  In Ready the canvas/illustration is `role="img"` with per-view name (`Headpiece model,
  Front view` etc.) and `aria-describedby` the view description; the figure references the
  short summary. Descriptions, summaries and the always-visible readout name the carrier,
  CAM1 and its 4.0 mm standoffs/screwed-only mount/electrical isolation, the two-shell
  102 × 54 × 30.1 mm casing (2 mm walls, provisional, not fabrication authority), Ø26 mm
  camera aperture, left camera USB-C cable through Case_Front and right ESP32 USB cable
  through Case_Back (two direct host links, no hub), integral left/right strap keepers with
  22 × 4 mm slots (strap not included), U2/U3, passives including DNP R1/R2, H1–H4 hex
  bolts/nuts, H5–H8, and the antenna keep-out. Desktop illustration labels are decorative
  and hidden ≤720px (no fact locked in the illustration). The readout is an eight-row
  `dl`; zones/hardware meanings are in text, not colour alone; reducing motion stops the
  spinner and removes transitions.
- **Language.** `<html lang="en">`; copy uses plain words and contractions as written in §6.

## 10. Prototype and link map

| Element | Design source target | Product destination | Status |
| --- | --- | --- | --- |
| Home header "Sign out" | `#frame-login` | POST sign-out, redirect to `/login` | Route exists (login); server action to be implemented by backend |
| SessionGate "Sign in" | `#frame-login` | Link to `/login` | Route exists |
| Home header "Sign in" (expired) | `#frame-login` | Link to `/login` | Route exists |
| Home header "Pointer view" | `#frame-pointer` (Ready) | Link to `/pointer` | Implemented — home header renders `Pointer view`, then `Headpiece view`, then the session action |
| Home header "Headpiece view" | `#frame-headpiece` (Ready) | Link to `/headpiece` | Implemented — public route `/headpiece`, no auth/session or database read; covered by route tests and E2E |
| Pointer header "Headpiece view" | `#frame-headpiece` (Ready) | Link to `/headpiece` | Implemented — pointer header renders `Headpiece view` then `Dashboard` |
| Pointer header "Dashboard" | `#frame-home` | Link to `/` | Implemented — pointer header links to `/` after `Headpiece view` |
| Pointer presets `Front` / `Back` / `Top` / `Reset view` | `#frame-pointer` state change (view groups) | In-place view state on `/pointer`; no route change, no history entry | Implemented — Three.js scene view switching with camera fitting per view |
| Pointer `Try again` (Unavailable) | `#frame-pointer` (`unavailable` → `loading` → `ready`) | Retry renderer/scene initialisation in place (new attempt, no route reload); stay Unavailable if it fails again | Implemented — fallback is a `role="alert"` region; successful retry moves focus to the stage heading (`Pointer model`, `tabindex="-1"`), repeated failure keeps Unavailable and moves focus to `Try again`; initial load does not steal focus; a lost WebGL context also shows Unavailable |
| Headpiece header "Pointer view" | `#frame-pointer` (Ready) | Link to `/pointer` | Implemented — public; headpiece header shows `Pointer view` then `Dashboard` |
| Headpiece header "Dashboard" | `#frame-home` | Link to `/` | Implemented — headpiece header links to `/` after `Pointer view` |
| Headpiece presets `Front` / `Back` / `Top` / `Reset view` | `#frame-headpiece` state change (view groups) | In-place view state on `/headpiece`; no route change, no history entry | Implemented — live Three.js scene switches Front/Back/Top and resets to Front with per-view caption, description and camera fitting; headpiece layout + provisional casing/strap blockout |
| Headpiece `Try again` (Unavailable) | `#frame-headpiece` (`unavailable` → `loading` → `ready`) | Retry renderer/scene initialisation in place (new attempt, no route reload); stay Unavailable if it fails again | Implemented — `role="alert"` fallback with five facts; retry in place; successful retry focuses `Headpiece model` (`tabindex="-1"`), repeated failure focuses `Try again`; initial load does not move focus; lost WebGL context enters Unavailable |
| Sign-in success | (state change) | Client navigation to `/` after session cookie is set | Route exists |
| Sign-in form submit | (state change) | Server function; sets HTTP-only session cookie | Backend to implement |
| Sign-in "Try again" | not designed as a separate control | Resubmits the form | — |
| Header nav items | none | none | Intentionally absent; header model-view links are the navigation; no dead links |

Planned and **not** in the design or navigation yet: session detail, live hardware data,
device/hardware status, session history. The `/pointer` and `/headpiece` stages are
provisional models, not live hardware data. The headpiece casing/strap geometry is a
provisional blockout awaiting verification against the SolidCraft/electronics record.

## 11. Implementation acceptance criteria

**Status.** `/pointer` and `/headpiece` frontend, backend and automated tester items
(headpiece route, `HeadpieceStage`, `HeadpieceReadout`, `headpiece-model` lockstep, header
navigation, home/pointer header updates, unit tests and E2E) are checked from the delivered
implementation and final verification run. The `/headpiece` implementation is built and
tested; the headpiece casing/strap remains a provisional blockout from
`electronics/headpiece/layout/headpiece-layout.json` and the parallel SolidCraft record.
Manual screen-reader/axe, direct 200% browser zoom and physical hardware/casing/strap
validation remain open (unchecked). Automated verification: Vitest 253 passed across 29 files
(including `headpiece-model` 26, `HeadpieceStage` 31, `HeadpieceReadout`, route and
header/icon tests), Playwright E2E 28 passed (including `/headpiece` ready, loading, WebGL
unavailable, retry, context loss, keyboard, reduced motion and 640/390/320px reflow plus
header navigation), and typecheck, lint and build pass.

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
- [x] `/pointer` is reachable without a session or DB read.
- [x] **Header navigation update:** home header shows quiet `Pointer view` and
      `Headpiece view` links before `Sign out`/`Sign in`; pointer header shows `Headpiece
      view` then `Dashboard`; headpiece header shows `Pointer view` then `Dashboard`; below
      720px the header stacks the brand row above a right-aligned wrapping action row (home
      116px at 390 / ≈160px at 320; model headers 72px at 390 / ≈116px at 320), with no
      horizontal overflow. `Icon` adds `headpiece` and `arrowLeft`. Covered by
      `AppHeader`/`Icon` tests, route tests and E2E.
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
- [x] **`/headpiece` route:** public `/headpiece`, no session or DB read (route test
      asserts it reads neither session nor test-session list); `src/routes/headpiece.tsx` +
      `headpiece.module.css` mirror `/pointer`; light shell with `AppHeader
      variant="headpiece"` (`Pointer view`, `Dashboard`), page head `Headpiece view` + lede,
      `HeadpieceStage` + `HeadpieceReadout` grid, `AppFooter`. Route state `view` default
      `front`, `stageState` initial `loading`, `attempt` incremented by `Try again`; no dev
      toggle.
- [x] `HeadpieceStage` implements Ready, Loading and Unavailable as real conditions:
      Loading disables presets, sets `aria-busy="true"`, renders `role="status"` viewport with
      spinner, `Preparing the headpiece model…`, body copy, two skeleton bars and caption
      `Starting the 3D view`; Unavailable renders `role="alert"` fallback (`3D view
      unavailable`, body, five verbatim casing/strap facts, secondary `Try again`) with
      disabled presets and caption `Static summary · provisional headpiece layout`; `Try
      again` retries in place with the focus rules in §9/§16 (success → `Headpiece model`
      `tabindex="-1"`, repeated failure → `Try again`; initial load does not move focus; lost
      WebGL context → Unavailable). Copy matches §6/§16 verbatim.
- [x] Stage presets are the shared `StagePreset` component in a labelled `role="group"`
      (`Front` default pressed, `Back`, `Top`, `Reset view` without `aria-pressed`), with
      the 3px `--stage-beam` focus ring, disabled 0.55 opacity, immediate view replacement
      and reduced-motion behavior; `StagePreset` is not duplicated.
- [x] Headpiece Three.js scene reads the canonical provisional
      `electronics/headpiece/layout/headpiece-layout.json` and the provisional two-shell
      casing/strap blockout in lockstep with SolidCraft/KiCad (asserted by
      `src/lib/headpiece-model.test.ts`, 26 tests): 96 × 48 × 1.6 mm carrier,
      CAM1 front-left 25 × 25 mm on 4.0 mm standoffs through H5–H8 with Ø10 mm lens outward
      and own left-exit USB-C cable through the Case_Front opening (screwed only,
      electrically isolated from the ESP32/carrier), U2 MPU6050 above U3 HMC5883L and
      passives (R1/R2 DNP) front centre-right, U1 30-pin ESP32 DevKit V1 back centre-right
      with antenna keep-out and own right-exit USB cable through the Case_Back opening,
      H1–H4 M2.5 hex bolts/nuts, two-shell casing 102 × 54 mm footprint / ~30.1 mm outer
      thickness / 2 mm walls split at midplane with Ø26 camera aperture, and integral
      left/right strap keepers with 22 × 4 mm slots (strap not included). Show two direct
      host USB links, no hub; never imply a shared CAM1–U1 net. Casing/strap is provisional,
      not fabrication authority; update scene, design records and tests together when the
      electronics record changes.
- [x] Headpiece views Front (default), Back, Top and Reset view; each has static art in the
      design sources and a live Three.js equivalent; Back keeps +x screen-right, ghosts
      front-side parts/aperture dashed and solidly draws Case_Back/U1/right cable; Front/Top
      ghost U1/right cable and solidly draw Case_Front/camera/strap keepers; hidden-side
      casing features clearly indicated. Desktop labels are decorative (`aria-hidden`) and
      hidden ≤720px; per-view `title`/`desc`/summary and the always-visible readout carry
      every name and fact.
- [x] `HeadpieceReadout` implements the eight rows in order (Board, Camera, Camera mount,
      Controller, Sensors, Strap keepers, USB links, Passives) with four swatches (Board,
      Camera, Controller, Sensors) and the verbatim note; swatches are `aria-hidden` and
      every fact is in text. Light card stays `--surface`; only swatches sample stage tokens.
- [x] `/headpiece` reflows to one column at ≤720px, stacks the header on mobile, has no
      horizontal scroll at 320px, supports 200% text zoom (rem spacing; exercised through the
      640px viewport check rather than a direct browser zoom emulation), reduced motion, and
      keeps the provisional/not-live-hardware-data caveat visible in every state.
- [x] `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e`, `npm run build`
      pass with `HeadpieceStage`, `HeadpieceReadout`, route and geometry-lockstep tests and
      640/390/320px E2E coverage (Vitest 253 across 29 files; Playwright E2E 28).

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
- [x] `/headpiece` requires no session cookie and no database query (public route, same
      pattern as `/pointer`); no new backend data needed for this static model view. Route
      tests assert no session or test-session read.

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
- [x] `/headpiece` tests: `HeadpieceStage` 31 tests (three states, four preset states,
      view switching Front/Back/Top/Reset, loading skeleton/status, fallback five facts and
      `Try again`, camera fitting, geometry visibility, labels, focus, cleanup); route tests
      for `/headpiece` (ready, loading, unavailable; view switching; presets disabled outside
      ready; no session/list read); `HeadpieceReadout` 4 tests for all eight rows, four
      swatches and note; `headpiece-model` 26 geometry lockstep tests asserting the
      provisional headpiece layout + casing/strap blockout facts (casing 102 × 54 × 30.1 mm,
      Ø26 aperture, left/right USB openings, 22 × 4 mm strap slots, camera electrical
      isolation, two direct USB links, no hub).
- [x] Playwright E2E for `/headpiece` (`tests/e2e/headpiece.spec.ts`, 10 tests within the
      28-test suite): ready load without session, view switching and reset, loading with the
      Three.js chunk gated, WebGL unavailable fallback and retry recovery, lost WebGL context
      recovery, keyboard-only header/preset operation, reduced motion, 640px (200% zoom
      width)/390px/320px reflow without horizontal scroll, and home/pointer/headpiece header
      link navigation.
- [ ] Keyboard pass: Tab order, focus ring visible on every control, Enter submits, toggle
      operates with Space/Enter, presets operate with Enter/Space while ready, alerts and
      status announced in a screen reader (manual). Automated E2E covers header links and
      presets with the keyboard; screen-reader announcement remains manual/unverified.
- [ ] Reflow pass at 320px and 200% text zoom; no horizontal scroll; 40px controls at fine
      pointer and 44px controls at coarse pointer, including the password toggle and stage
      presets; stage presets wrap without overflow; mobile headers wrap without overflow.
      Automated E2E covers 640px/390px/320px reflow; direct 200% browser zoom and coarse
      pointer remain manual/unverified.
- [ ] Colour contrast spot-check against the pairs in `design-system.md` (light pairs and
      the `--stage-*` pairs); no axe violations in the implemented pages. Contrast pairs are
      measured in `design-system.md`; an automated axe audit has not been run.
- [ ] 3D geometry checks confirm the staging matches the electronics records: pointer ToF U3
      on the back far-left with the beam inside/out of the back face along its normal, SW1
      left of the ESP32 with clear board below, ESP32 front-right at the USB edge, passives
      top-right above the ESP32, sensors front-left; headpiece CAM1 front-left on 4.0 mm
      standoffs with own left-exit USB cable and no electrical link to the ESP32, U2 above
      U3 front centre-right, U1 back centre-right with own right-exit USB cable, antenna
      keep-out, two-shell casing with Ø26 aperture/left and right USB openings/left and right
      integral 22 × 4 mm strap keeper slots, H1–H4 hex bolts; physical hardware and casing
      remain unverified/provisional.

## 12. Evidence and verification

**Design source:** `dashboard/.superdesign/auris-dashboard.design.html` (self-contained;
shared SVG sprite, CSS tokens and component styles, component specimens, `#frame-login`,
`#frame-home`, `#frame-pointer` and `#frame-headpiece` route frames).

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
- `/headpiece` route and state machine: `src/routes/headpiece.tsx` (`headpiece.module.css`;
  `src/routes/headpiece.test.tsx`). The public route reads no session or DB; `view` defaults
  to `front`, `stageState` starts `loading`, and `Try again` increments the scene attempt.
- Headpiece stage, readout and geometry: `src/components/HeadpieceStage.tsx`
  (`HeadpieceStage.module.css`; `HeadpieceStage.test.tsx`), `HeadpieceReadout.tsx`
  (+ module/test), and `src/lib/headpiece-model.ts` (`headpiece-model.test.ts`), which
  reads the provisional `electronics/headpiece/layout/headpiece-layout.json` and casing/strap
  blockout. `AppHeader.tsx`/`Icon.tsx` gained the model-view variants/links and `headpiece`
  and `arrowLeft` icons, covered by updated header, icon, route and home/pointer tests.
- End-to-end: `tests/e2e/pointer.spec.ts` (public load/readout, loading with the Three.js
  chunk gated, WebGL failure fallback and retry recovery, 390px/320px no horizontal scroll)
  and `tests/e2e/headpiece.spec.ts` (ready/loading/WebGL unavailable/retry/context loss,
  view switching, keyboard, reduced motion, 640/390/320px reflow and header navigation),
  plus updated `tests/e2e/home.spec.ts`.

**Pages/layers:** the HTML design source is one self-contained document page with
"Components" specimens (Wordmark, Button, TextField, Alert, EmptyState, Skeleton, Spinner,
Pointer stage controls) and "Screens" (four route frames with state and viewport tabs;
headpiece uses `#frame-headpiece` and the shared `.stage-*` classes). Route layers and their
states are in §4. FigCraft (`auris-dashboard.figcraft`) holds two pages (`Design System`
3,076 layers; `Screens` 2,337 layers) with the same eight route frames (4 routes × 2
viewports) and component sets — see §14.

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
  The headpiece casing/strap reuses those same tokens, so no new colour pairs were added.
- **Headpiece design-source checks (this pass).** HTML parser check re-run after adding
  `#frame-headpiece` and header links: no duplicate `id`s, every `href="#…"` / `<use href>`
  resolves, every HTML class is defined in CSS, CSS braces balanced (222/222). Headless
  Chromium (Playwright core, Chromium 1260) load at 1280px and at 320px/390px: no page errors;
  headpiece Ready/Loading/Unavailable measured (HTML desktop frame 1200×1730 constant; stage
  670×447 / 670×447 / 670×552; readout 346×1215; simulated mobile 390 viewport 390×2127
  Ready with stage 308×366, readout 308×1339; Loading stage 308×347 and frame height 2232;
  Unavailable stage 308×838 and frame height 2723; Ready frame height 2250); loading sets
  `aria-busy="true"` and disables all four presets;
  unavailable renders `role="alert"` with the five new casing/strap facts; Back/Top/Reset
  presets swap caption, `aria-pressed` and `desc`/summary; illustration labels hidden on
  mobile; header link lists checked on home (`Pointer view`, `Headpiece view`, `Sign out`/
  `Sign in`) and pointer (`Headpiece view`, `Dashboard`); `document.scrollWidth ===
  clientWidth` at 320px and 390px (no horizontal overflow). Screenshots captured for
  desktop Ready/Unavailable, mobile-simulated Ready/Unavailable, 390px Ready/Unavailable,
  320px Ready and pointer Ready/Back. Heading and descriptions are role-rich and the static
  SVG carries `title`/`desc`. Header stacking verified at 320px: home ≈159px, pointer and
  headpiece ≈115px in the design-source viewport simulation; product widths documented in
  §5/§16.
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
  (heights 1595.4 / 1576.8 / 1871.8), page head 155.6. Those pointer measurements predate
  the extended header; with the 72px mobile header the FigCraft pointer states are now
  1584/1584/1847 (route 390×5207) and the desktop header still fits one 64px row.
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
  automated suites pass (Vitest 253 across 29 files, Playwright E2E 28; typecheck, lint
  and build pass). The delivered `HeadpieceStage`/`HeadpieceReadout`/`/headpiece` route and
  `headpiece-model` lockstep tests are recorded in §16.8; their PASS run is included in
  those totals (for example `headpiece-model` 26 tests and `HeadpieceStage` 31 tests).

**What was not verified.**

- Neither a real screen-reader run (NVDA/VoiceOver) nor an automated axe audit was run;
  accessibility is specified, statically checked and covered by DOM/unit/E2E assertions for
  both `/pointer` and `/headpiece`, not tool-audited.
- 200% browser zoom was not emulated directly; it is verified only through rem-based spacing
  and the 640px/320px width checks (including the pointer and headpiece stages/readouts).
- Dark mode is intentionally not designed; the `/pointer` and `/headpiece` stages are the
  only dark regions.
- The `/headpiece` implementation is delivered and verified by the automated suites
  (Vitest 253 across 29 files, Playwright E2E 28; typecheck, lint and build pass), including
  the route, `HeadpieceStage`, `HeadpieceReadout`, Three.js casing/strap scene and header
  navigation. Remaining unverified: real screen-reader/axe, direct 200% browser zoom,
  intermediate 480/720/1024 screenshots for every state, live WebGL in FigCraft (static art
  only), and physical hardware/casing/strap validation. The headpiece casing/strap geometry
  remains a provisional blockout and has not been measured or verified against a physical
  headpiece or the parallel SolidCraft deliverable; re-sync the design source and handoff if
  the casing record changes.
- Prototype links were not exercised end-to-end in the static design file (they are anchor
  targets inside the design file); production routing and state transitions are covered by
  unit/E2E tests for `/pointer` and `/headpiece`; server actions remain with the backend's
  tests.
- The design source's password toggle, form inputs, tab buttons and pointer/headpiece
  presets are visual/interaction demonstrations; production behaviour (focus management,
  cookie flow, server calls, WebGL scene, retry) is specified in §9–§11/§16 and implemented
  for pointer and headpiece, not runnable in the static design file.
- The HTML and FigCraft stages remain static: the HTML SVGs and FigCraft vector art do not
  run WebGL, camera fitting, label projection or retry. The pointer and headpiece live
  Three.js scenes are verified through the implementation's unit/E2E coverage. Casing/strap
  3D thickness (30.1 mm) is represented in copy/readout only — the Front/Back/Top plan art
  shows the casing footprint, openings, aperture and strap keepers, not a side elevation.
- Physical hardware/electronics were not measured or regenerated in this pass; the pointer
  stage follows the provisional `handheld-layout.json` and SolidCraft blockout; the headpiece
  stage and art follow the provisional `headpiece-layout.json` and the casing/strap blockout
  description (record remains `PROVISIONAL - not fabrication`).
- Design-source breakpoint checks were done at 320px, 390px, and 1280px (plus simulated
  390px inside the design source) only; 720px, 1024px, and 1280px breakpoints follow the
  documented rules but were not individually screenshot-checked for every state. The E2E
  suite covers the application at 640px, 390px and 320px.
- The FigCraft file's Back/Top stage art variants are built in `Draw/PointerStageArt` and
  `Draw/HeadpieceStageArt` but are not composed into the route frames (see §14.5, §15, §16);
  view switching is verified in the HTML design source and the live Three.js scenes for
  pointer and headpiece, not by extra FigCraft route frames.
- FigCraft was re-synced during the headpiece design pass for the header navigation,
  headpiece art (including casing/strap), readout and route frames; the saved file was
  reopened without repairs (see §14.6 and §16.8). It was not modified in the
  implementation-reconciliation pass because the design copy and structure already match the
  implementation. The fallback `role="alert"` is semantic markup, and runtime
  camera/label/retry behavior is not part of the static `.figcraft` model.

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
9. **New — headpiece casing/strap blockout and copy.** The two-shell casing dimensions
   (102 × 54 mm outer footprint, ~30.1 mm outer thickness, 2 mm walls), Ø26 mm camera
   aperture, left/right USB openings, integral strap keepers with 22 × 4 mm slots and the
   camera/ESP32 isolation wording are provisional and copied from the task brief +
   `headpiece-layout.json` assumptions; the SolidCraft casing deliverable is being modeled
   in parallel. Confirm the casing/strap geometry against that record (and the contracted
   "22 × 4 mm slot" orientation) before treating the copy or art as verified; confirm the
   headpiece copy table (§6 `### Headpiece view`) and that no strap illustration is expected
   (copy says strap not included).
10. **Resolved — headpiece implementation pass.** The route `/headpiece`, `HeadpieceStage`,
    `HeadpieceReadout`, header link update (`Headpiece view`), `Icon` `headpiece` glyph and
    `headpiece-model` lockstep are implemented in `dashboard/src` and verified by Vitest
    (253 tests across 29 files) and Playwright E2E (28 tests), with typecheck, lint and build
    passing; checklists and handoff details are in §11 and §16. Remaining open items are
    manual screen-reader/axe, direct 200% browser zoom, intermediate breakpoint screenshots,
    FigCraft live WebGL and physical casing/strap validation (§12, §16.8).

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
| `Design System` (page 1) | Root frame `Design System` (1280 wide, vertical auto layout, 20,573 tall): type specimens, colour specimens with bound swatches (43, including the 15 stage swatches), elevation, space/shape/motion specimens, the pointer and headpiece stage/readout/art/shell specimens, and the component gallery with live instances. | 3,076 layers: 645 frames, 296 instances, 796 text, 613 rectangles, 268 vectors, 310 ellipses, 23 sets, 125 components |
| `Screens` (page 2) | Eight route frames: `/login · Desktop 1280`, `/login · Mobile 390` (each 6 state frames), `/ · Desktop 1280`, `/ · Mobile 390` (each 4 state frames), `/pointer · Desktop 1280`, `/pointer · Mobile 390` (each 3 state frames), `/headpiece · Desktop 1280`, `/headpiece · Mobile 390` (each 3 state frames). Default state is first in every route frame; all states are nested inside their route frame. | 2,337 layers: 750 frames, 402 instances, 699 text, 172 vectors, 100 ellipses, 214 rectangles |

No orphaned instances, no hidden layers and no out-of-bounds instances remain (re-checked
after the headpiece pass; `node.find orphaned` returned none).

Model view route frames in detail:

| Frame | Size / position | State frames (top to bottom) |
| --- | --- | --- |
| `/pointer · Desktop 1280` (3509) | 1280×3852 at x3920, y0 | `Ready` 3510 (y0, h1220), `Loading` 3659 (y1316, h1220), `Unavailable` 3746 (y2632, h1220). Each composes `Layout/PointerShell` `Viewport=Desktop` with `Domain/PointerStage` + `Domain/PointerReadout` inserted into its `Content` slot (horizontal: stage 670×446, gap 24, readout 346×856). Desktop state heights match because the readout column (856px) is taller than the stage; the 670×446 Unavailable stage holds the longer facts with the narrower local fonts (HTML grows that stage to 454.3px). |
| `/pointer · Mobile 390` (3853) | 390×5207 at x5340, y0 | `Ready` 3854 (y0, h1584), `Loading` 3985 (y1680, h1584), `Unavailable` 4070 (y3360, h1847). Each composes `Layout/PointerShell` `Viewport=Mobile` with `PointerStage` + `PointerReadout` inserted vertically (gap 16, 350 wide): stage 350×346 Ready/Loading, 350×609 Unavailable; the 72px stacked header adds 8px to the prior heights. |
| `/headpiece · Desktop 1280` (5184) | 1280×5034 at x5890, y0 | `Ready` 5185 (y0, h1614), `Loading` 5323 (y1710, h1614), `Unavailable` 5414 (y3420, h1614). Each composes `Layout/HeadpieceShell` `Viewport=Desktop` with `Domain/HeadpieceStage` (670×446 Ready/Loading, 670×557 Unavailable) + `Domain/HeadpieceReadout` (346×1225) in its `Content` slot (gap 24). The readout dominates in all states, so state heights match at 1614. |
| `/headpiece · Mobile 390` (5525) | 390×6569 at x7330, y0 | `Ready` 5526 (y0, h1978), `Loading` 5642 (y2074, h1978), `Unavailable` 5731 (y4148, h2421). Each composes `Layout/HeadpieceShell` `Viewport=Mobile` with `Domain/HeadpieceStage` (350×346 Ready/Loading, 350×789 Unavailable) + `Domain/HeadpieceReadout` (350×1225) stacked vertically (gap 16); the taller Unavailable stage pushes the readout and footer down. |

### 14.2 Variables and styles

- **Variables:** 110 in collection `Auris`, single mode `Light` (28 light semantic colours
  plus 15 `color/stage-*` = 43 colour; 19 type; 12 space; 10 size; 4 radius; 5 duration;
  3 easing; 4 layout; 5 breakpoint; 3 font; 2 elevation). Colour variables are bound to the
  palette swatches (47 palette children: 43 swatches including the 15 stage swatches) and
  to the pointer and headpiece sets and route frames (including the pointer casing ghost
  bindings and the headpiece casing/strap/aperture/openings/fasteners/USB-link bindings);
  stage preset/preset-group/illustration literals use resolved values. Component layers
  otherwise carry the resolved values from §8. There is no dark mode or second collection.
  No variable was added or renamed in the headpiece pass.
- **Text styles:** 13 (`Type/Display`, `Type/Page title`, `Type/Card title`,
  `Type/Empty title`, `Type/Gate title`, `Type/Wordmark`, `Type/Lede`, `Type/Body`,
  `Type/Body small`, `Type/Label`, `Type/Alert title`, `Type/Button`, `Type/Meta`).
  Pointer and headpiece stage, art, readout and shell layers carry per-layer font properties
  matching the CSS rules (e.g. Georgia 22/28.6 title, 14/21.7 values, 12/18.6 terms, 9px
  illustration labels, 11px badge) rather than new shared text styles.
- **Effect styles:** 2 (`Elevation/Card`, `Elevation/Raised`), mirrored as effects on the
  desktop `LoginCard` variants, both `SessionGate` variants (`Elevation/Card` only), the
  desktop `PointerReadout`, and the desktop `HeadpieceReadout` (mobile readouts have no
  shadow).

### 14.3 Component sets (23 sets, 123 variants/mains plus 2 standalone components, 125 components, 148 `component.list` entries)

| Set | Variants | Notes |
| --- | --- | --- |
| `Draw/Icon` | `Icon=Alert, Check, Info, Eye, EyeOff, SignOut, Clock, Pointer, Headpiece, ArrowLeft` | 20px vectors from the HTML sprite; stroke colour overridden per instance. `Headpiece` (headband/ear-cup with camera mark) and the reordered `ArrowLeft` added for header navigation. |
| `Draw/Dial` | `Dial=Full, Empty` | Full 320×320 art; Empty drawn for the empty state. |
| `Wordmark`, `Spinner` | single components | Plain text wordmark; open spinner arc. |
| `Primitive/Skeleton` | `Shape=Dot, Short, Medium, Long` | Bars fill instance width; base `#E7EBE6`. |
| `Core/Button` | `Variant=Primary, Secondary, Quiet` × `State=Default, Hover, Focus, Active, Disabled, Loading` (Primary adds `State=Success`) | Loading carries the spinner; Quiet instances carry the leading sign-out icon and per-state icon colour. Used for pointer `Try again` (Secondary Default) and header links. |
| `Core/TextField` | `Kind=Text, Password` × `Default, Focus, Invalid, Disabled, Filled` | Hint, error row with icon, reveal/reveal-off toggle, disabled styling. |
| `Core/Alert` | `Tone=Danger, Success, Info` × `Size=Inline, Panel` | Icon, body, optional title (panel), wrapping text; button slot in Danger Panel for "Try again". |
| `Domain/EmptyState` | `Layout=Row, Stacked` | 64px dial beside 28px serif title and body; stacked variant 48px dial on mobile. |
| `Domain/SessionGate` | `Viewport=Desktop, Mobile` | Desktop 416 wide / pad 32, Mobile 350 wide / pad 24; clock mark, title, body, primary action. |
| `Domain/SkeletonList` | `Viewport=Desktop, Mobile` | Three skeleton rows (dot + medium/short, long/short, medium/short). |
| `Layout/AppHeader` | `Action=Sign out, Sign in, Pointer, Headpiece` × `Descriptor=Shown, Hidden` (8 variants) | Wordmark; descriptor hidden on mobile, where the brand row sits above a right-aligned wrapping action row (home 390×116 hidden; model headers 390×72 hidden). Home actions: `Pointer view`, `Headpiece view`, session action; Pointer: `Headpiece view` + `Dashboard`; Headpiece: `Pointer view` + `Dashboard`. Shown home variants widened to 760px. |
| `Layout/AppFooter` | `Viewport=Desktop, Mobile` | Mono meta line; stacked on mobile. |
| `Layout/AppShell` | `Viewport=Desktop, Mobile` × `Auth=Active, Expired` | Header slot, main (title "Test sessions", lede, 1120px desktop / fill mobile, min-height 560 so shorter states pull the footer up), footer slot; named `Content` slot exposed for state content. |
| `Core/LoginCard` | `Viewport=Desktop, Mobile` × `State=Default, Validation, Pending, AuthError, ServerError, Success` | Header, fields, alert, submit; desktop 400 wide / pad 32 / shadow, mobile 350 wide / pad 24 / no shadow. |
| `Domain/LoginShell` | `Viewport=Desktop, Mobile` | `/login` page frame: masthead, display headline, lede, dial (desktop only), named `Panel` slot receiving the matching `LoginCard` state. |
| `Draw/PointerStageArt` | `View=Front, Top, Back` × `Viewport=Desktop, Mobile` | 660×300 desktop and 330×150 mobile vector compositions. All views draw the dashed ghost outline of the 166 × 61 mm two-shell casing (`--stage-panel` fill behind the board face, dashed `--stage-muted` outline above the board periphery), four mounting holes (Ø2.8 mm) with hex fasteners (4 mm across flats): hex nuts on the front face in Front/Top, hex bolt heads on the back face in Back. Front and Top ghost the back-side ToF zone (`--stage-tof`, dashed), carry the front-zone fill/outline, the Ø7 mm button hole with amber-muted Ø5.5 mm case button cap/plunger at SW1 (protruding 2.0 mm above the front shell outer face, z 8.1..17.6 mm, top level with hex-nut tops; plan art shows no height), and the USB opening in the +x wall, and draw no beam; Back tilts the board (-8°), adds a dashed casing-ring halo (20 px Ø) around the Ø5 mm (15 px) ToF hole and draws the amber beam cone along the back-face aperture normal. Mobile variants omit illustration labels. |
| `Core/StagePreset` | `State=Default, Hover, Active, Focus, Disabled, ActiveDisabled` | 40px high, 4px radius, stage tokens bound to fills, strokes and label; Focus is the 3px `--stage-beam` ring (drawn as an outline/ring), Disabled 0.55 opacity. |
| `Domain/PointerStage` | `State=Ready, Loading, Unavailable` × `Viewport=Desktop, Mobile` | Desktop 670×446; Mobile 350×346 (Ready, Loading) and 350×609 (Unavailable). Ready composes a `Draw/PointerStageArt` instance and four `Core/StagePreset` instances (Front Active, Back/Top/Reset Default). Loading composes spinner, two skeleton bars, status copy and four disabled presets. Unavailable composes the heading, body, five facts and a `Core/Button` Secondary "Try again" instance with disabled presets. Stage bars bound to `--stage-panel`. |
| `Domain/PointerReadout` | `Viewport=Desktop, Mobile` | 346×856 desktop (with card shadow) and 350×856 mobile (no shadow); eight rows, four swatches (Board, Beam emitter, Beam, Sensors) and the provisional note. |
| `Layout/PointerShell` | `Viewport=Desktop, Mobile` | Light shell for `/pointer`: `Layout/AppHeader` `Action=Pointer` instance (desktop 64px, mobile 72px hidden variant), main with page head ("Pointer view" + lede) and named `Content` slot, `Layout/AppFooter` instance. Slot children are `Domain/PointerStage` and `Domain/PointerReadout`. |
| `Draw/HeadpieceStageArt` | `View=Front, Top, Back` × `Viewport=Desktop, Mobile` (6) | 660×300 desktop and 330×150 mobile; Front 81 / Top 82 / Back 101 desktop layers, mobile 54/55/78; labels omitted on mobile. Each view shows casing ghost fill + wall line + dashed outline, strap keeper tabs and 22 × 4 mm slots, four Ø4.4 mm bosses (17.6 px desktop / 8.8 px mobile) and Ø2.5 mm bolt shanks (10 px desktop / 5 px mobile) at H1–H4, hex nuts/bolt heads at H1–H4, Ø26 aperture (solid/dashed), left camera opening/cable, right ESP32 opening/cable, H5–H8, keep-out, sensors/passives (DNP labels). U1 body rect uses the 52 × 29 mm body (280, 80, 208 × 116 desktop; 140, 40, 104 × 58 mobile), flush with the U1 USB shell at x 488..504 / 244..252. No new variables. |
| `Domain/HeadpieceStage` | `State=Ready, Loading, Unavailable` × `Viewport=Desktop, Mobile` (6) | Desktop 670×446 Ready/Loading, 670×557 Unavailable; Mobile 350×346 Ready/Loading, 350×789 Unavailable. Ready composes `Draw/HeadpieceStageArt` Front + four `Core/StagePreset`; Loading spinner/skeleton/disabled presets; Unavailable five casing/strap facts + `Core/Button` Secondary `Try again` with disabled presets. |
| `Domain/HeadpieceReadout` | `Viewport=Desktop, Mobile` (2) | 346×1225 desktop (card shadow) and 350×1225 mobile (no shadow); eight rows (Board, Camera, Camera mount, Controller, Sensors, Strap keepers, USB links, Passives), four swatches (Board, Camera, Controller, Sensors) and the casing/strap provisional note. |
| `Layout/HeadpieceShell` | `Viewport=Desktop, Mobile` (2) | Light shell for `/headpiece`: `Layout/AppHeader` `Action=Headpiece` instance, main with page head (`Headpiece view` + lede) and named `Content` slot, `Layout/AppFooter`. Slot children are `Domain/HeadpieceStage` and `Domain/HeadpieceReadout` (6 route instances each state). |

Named slots: `Layout/AppShell` `Content`, `Domain/LoginShell` `Panel`, `Layout/PointerShell`
`Content`, `Layout/HeadpieceShell` `Content`. Variant property names mirror the CSS variants
and viewports: `Variant` (Primary, Secondary, Quiet), `State`, `Kind`, `Tone`, `Size`
(Inline, Panel), `Layout` (Row, Stacked), `Viewport` (Desktop, Mobile), `Action` (Sign out,
Sign in, Pointer, Headpiece), `Descriptor` (Shown, Hidden), `Auth` (Active, Expired), `Icon`,
`Dial`, `Shape`, `View` (Front, Top, Back).

### 14.4 Screen state mapping

| Screen frame (`Screens` page) | FigCraft composition | HTML `#frame-login` / `#frame-home` / `#frame-pointer` / `#frame-headpiece` state |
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
| `/headpiece` state `State=Ready` | `HeadpieceShell` + `HeadpieceStage` `State=Ready` (Front casing/strap art + Front preset Active) + `HeadpieceReadout` | `ready` |
| `State=Loading` | `HeadpieceShell` + `HeadpieceStage` `State=Loading` (spinner, skeleton, disabled presets) + `HeadpieceReadout` | `loading` |
| `State=Unavailable` | `HeadpieceShell` + `HeadpieceStage` `State=Unavailable` (five casing/strap facts + `Try again`, disabled presets) + `HeadpieceReadout` | `unavailable` |

The visually hidden "Loading test sessions" status is specified in §9 and the HTML; the
`.figcraft` skeleton is decorative (`aria-hidden` in the HTML). Heading/ARIA semantics stay
in the HTML and implementation; FigCraft layers name the region and carry the copy.
For `/pointer`, all 225 text layers across the desktop and mobile route frames (60 unique
strings) were checked against the §6 copy table. For `/headpiece`, all new route-frame,
component-set and specimen text layers (readout rows/note, fallback facts, captions, page
head/lede, header labels, stage/art labels) were checked against §6/§16 and inspected in
rendered screenshots; casing/strap copy matches the design-source HTML exactly (with the
Back label shortened to `CAM1 · front` in both).

### 14.5 Deviations and limitations in the FigCraft file

1. **Fonts.** Local Georgia (serif), Noto Sans (sans) and Liberation Mono (mono) stand in
   for the CSS system stacks, since the file uses local fonts only. Text metrics can differ
   slightly from a given OS; the CSS token stacks in `design-system.md` remain authoritative.
   The pointer readout height differs from the HTML measurement (856px FigCraft vs 847.8px
   HTML) from local font metrics and wrapping, and the pointer desktop Unavailable stage
   stays 670×446 in FigCraft while the HTML stage grows to 454.3px. The headpiece readout is
   1225px in FigCraft versus 1215px in HTML; the headpiece desktop stage is 670×446
   Ready/Loading and 670×557 Unavailable in FigCraft versus 670×447 and 670×552 in HTML;
   mobile FigCraft stages are 350×346/346/789 versus HTML simulated 308×366/347/838.
2. **Static interaction states.** Hover, focus, active, disabled, loading and success are
   drawn as variants (component sets) or state frames, not live pseudo-classes. Durations
   and easings exist as variables/variables specimens only; the file has no animation,
   prototype links or flow starting points. The link map in §10 and the HTML anchors remain
   the prototype specification.
3. **Viewport coverage.** The file stores fixed geometry, so Desktop 1280 and Mobile 390 are
   separate variants/frames. The 320px, `sm` (480), `md` (720) and `lg` (1024) breakpoints
   are documented in `design-system.md` only. Mobile variants apply the container-query
   rules and breakpoints, header descriptor hidden on mobile where the header stacks brand
   above a right-aligned wrapping action row; footer stacked, dial hidden, stacked empty
   state, gate 350px with 24px padding, login card 350px with 24px padding and no shadow,
   pointer/headpiece readouts 350px with no shadow, stages 350px with 12px viewport padding
   and no illustration labels; mobile stage viewport floor 13rem (346px card height).
   FigCraft mobile home states are 612px high because of the stacked 116px header; mobile
   pointer states are 1584/1584/1847 and headpiece states 1978/1978/2421.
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
   not credentials and no real account data appears in the file. Pointer and headpiece copy
   is marked provisional and is not live hardware data. Headpiece casing/strap copy is a
   provisional blockout (102 × 54 × 30.1 mm, 2 mm walls, Ø26 aperture, 22 × 4 mm slots,
   strap not included) and must be updated with the electronics/SolidCraft casing record if
   dimensions change.
8. **Opening page.** The file opens on `Design System`; `Screens` is the second page. Both
   pages are required for lockstep edits.
9. **Pointer and headpiece stage art are static.** In FigCraft the Ready stages show
   static SVG-derived vector art (`Draw/PointerStageArt`, `Draw/HeadpieceStageArt`), not
   Three.js canvases. Six art variants (Front, Top, Back × Desktop, Mobile) exist in each
   set; the route frames compose the default Front art only, with Back and Top art variants
   prepared for view-switch compositions. View switching, focus pseudo-classes and the live
   scenes are demonstrated in the HTML design source and specified for implementation.
10. **Model view-switch composition coverage.** The `/pointer` and `/headpiece` route frames
    each cover Ready (Front), Loading and Unavailable. Back and Top views are represented by
    the `Draw/PointerStageArt` / `Draw/HeadpieceStageArt` variants and the per-view
    caption/description copy in §6/§15/§16, not by additional route frames. This is
    deliberate (view switching is a state of one stage, not a route); if screenshots of
    Back/Top composed in context are required, compose the Back/Top art instances into
    copies of the Ready state.
11. **Runtime stage behaviors are not FigCraft geometry.** The live Three.js per-view camera
    fitting (including pointer beam bounds for Back), projected decorative label overlay and
    hidden out-of-bounds labels, front-zone fills, USB connector labels, headpiece
    casing/strap Three.js geometry (solid/cutaway shell surfaces, Ø26 aperture, real strap
    slots, USB exits and bolt hardware), and the alert/retry focus behavior are runtime
    details recorded in §4.3, §4.4, §9, §16 and `design-system.md`; the FigCraft stages stay
    static vector art showing the Front default plus Back/Top art variants. The pointer
    antenna keep-out is not drawn in FigCraft; pointer DNP R1/R2 have no special visual style.
12. **Mobile pointer/headpiece shell width and art labels.** FigCraft mobile route frames use
    the existing 350px content width (20px gutter) and the scaffold mobile shell convention;
    the HTML design source simulated at 390px inside a wider browser window derives the
    gutter from `vw` (308px content) and shows a larger title. The product at a real 390px
    viewport resolves a 16px gutter and 32px title. Headpiece mobile art (330×150) is drawn
    at half the desktop scale (660×300) with labels omitted; the 4 px/mm desktop board scale
    is a design illustration scale, not the live scene scale.
13. **Miscellaneous literal colours.** Remaining non-token literals are intentional:
    `#000000` stage floor shadows (black opacity in the HTML), light footer meta `#667169`
    (bound to `color/text-subtle` on the pointer shell and `/pointer` route frames), and
    `#9747FF` component-set outlines (FigCraft editor UI, not rendered content).
14. **Static stage art boxes are illustrative approximations.** The HTML SVG and
    `Draw/PointerStageArt` / `Draw/HeadpieceStageArt` plan rectangles (including the casing
    ghosts, mounting holes, hex nuts/bolt heads, button hole/plunger, USB openings, ToF hole
    ring, headpiece Ø26 camera aperture, left/right USB openings and strap keeper tabs/slots)
    are hand-placed stage-scale drawings (pointer 3 px/mm; headpiece board 4 px/mm, 96 mm
    board = 384 px, casing 102 × 54 mm = 408 × 216 px, strap slots 22 × 4 mm = 88 × 16 px;
    FigCraft/HTML matches within local font metrics) to keep centres, sides and relative
    positions in lockstep with the provisional layout records; they are not mechanically
    derived from `handheld-layout.json`, `headpiece-layout.json`, or the SolidCraft casing
    model. Exact geometry, wiring-driven placement, casing surfaces and thickness live in
    the electronics records and the live Three.js scenes. The headpiece Back view keeps +x
    screen-right for legibility like the pointer, with front-side parts dashed.

### 14.6 Verification of the FigCraft file

- Inspected page trees and layer counts with FigCraft before and after saving; file saved
  clean (`dirty: false`; 420,919 bytes after the U1/boss/shank geometry pass, previous
  headpiece save 416,343 bytes; 110 variables, 23 sets, 125 components) at the path above and reopened without repairs.
- Rendered and inspected screenshots of the `/pointer` and `/headpiece` desktop and mobile
  states, the headpiece Front/Top/Back art variants (desktop), the AppHeader home and model
  variants, and component specimens (including the rebuilt headpiece stage/readout/shell
  and the casing/strap art). For `/headpiece`, desktop Ready/Unavailable, mobile Ready and
  the art variants were inspected, as were `/pointer` desktop Ready and mobile Ready, home
  mobile and the header variants.
- Checked all `/pointer` and `/headpiece` route state frames structurally: `Content` slot
  layouts, stage/readout geometry, disabled presets in Loading/Unavailable, caption text,
  fallback facts, readout rows/swatches, updated header labels and links. Headpiece art
  layers were checked for casing ghost, wall line, strap keepers/slots, Ø26 aperture, left/
  right USB openings and cables, hex fasteners and keep-out; Back label shortened to
  `CAM1 · front` in place.
- Checked for orphaned instances (`node.find orphaned` → none on either page), hidden layers
  (none) and nested instances outside their parent frames (none).
- Not verified in FigCraft: live accessibility tree/roles, text resize/200% zoom,
  intermediate breakpoints (320/480/720/1024), animations or prototype navigation, and
  font fallback on a machine without Georgia/Noto Sans/Liberation Mono. These remain
  specified in §5, §9 and `design-system.md` and are verified in the HTML design source /
  implementation checklist. The live Three.js scenes (pointer and headpiece) are not
  rendered in FigCraft (static art only); their runtime behavior is verified in the
  application's unit/E2E suites, not in FigCraft. The FigCraft file was re-synced for the
  header navigation, headpiece casing/strap art, facts, readouts and routes during the
  headpiece design pass and reopened clean (see §16.8); it was not modified in the
  implementation-reconciliation pass.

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
  Header actions: `Pointer view` and `Headpiece view` on `/`, and `Headpiece view` then
  `Dashboard` on `/pointer` (visible text labels, `--control-height`; the header stacks the
  brand above a right-aligned wrapping action row below 720px).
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
   renderer starts). Direct URL works without a session; the `Headpiece view` link in the
   `/pointer` header opens `/headpiece`.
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
6. **Leave:** `Dashboard` (header) → `/`; `Headpiece view` (header) → `/headpiece`.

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
gutter with no horizontal scroll; the two-action mobile header wraps to two rows (≈116px at
320px, 72px at 390px). Measured HTML: desktop layout 1040px (stage 670.1×446.6
Ready/Loading, 454.3 Unavailable, readout 345.9×847.8); mobile simulated 390 readout
308×954.1 with stage 308×365.7 Ready / 347.1 Loading / 642.2 Unavailable. FigCraft mobile
350px wide: stage 350×346 Ready/Loading, 350×609 Unavailable; readout 350×856; desktop
readout 346×856; desktop Unavailable stage 670×446; mobile route states are 1584/1584/1847
high with the 72px stacked header, route frame 390×5207.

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
| `Layout/AppHeader` | existing set extended | `Action=Pointer` (renamed from `Dashboard`) × `Descriptor`; `Action=Pointer` carries `Headpiece view` + `Dashboard`; home variants gained quiet `Headpiece view`; mobile Hidden variants stack brand over wrapping actions (home 390×116, Pointer 390×72) | 1 per route state; `Pointer view` on home frames; `Headpiece view` on home and pointer frames |
| `Draw/Icon` | existing set extended | `Icon=Pointer`, `Icon=Headpiece`, `Icon=ArrowLeft` | header actions |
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
  reflow) pass: Vitest 253 passed across 29 files, Playwright E2E 28 passed, and
  typecheck, lint and build pass. The full suite (typecheck, lint, tests, E2E and browser
  checks, including the `/headpiece` pass) was re-run after the final source change and
  passes.
- **FigCraft verified (header/headpiece pass):** saved clean and reopened without repairs;
  file 420,919 bytes after the U1/boss/shank geometry pass (416,343 bytes at the earlier
  saved checkpoint after label refinement), 110 variables, 23 sets / 125 components / 148
  `component.list` entries; 3,076 Design System layers and 2,337 Screens layers; no orphaned instances, hidden layers or
  out-of-parent instances. All eight route frames present: `/pointer` desktop 1280×3852
  (states h1220 each) and mobile 390×5207 (h1584/1584/1847), `/headpiece` desktop 1280×5034
  (h1614 each) and mobile 390×6569 (h1978/1978/2421), home mobile 390×2736 (h612 ×4), home
  desktop 1280×2528, plus the two login frames. Headpiece slot content children and stage
  art were inspected; screenshots of pointer desktop/mobile Ready and headpiece
  desktop/mobile states and art variants were checked; casing/strap/Ø26/left-right cables,
  Back `CAM1 · front` label refinement, updated readout and facts copy verified. Header
  variants (home Shown 760×64, home Hidden 390×116, Pointer/Headpiece Hidden 390×72) were
  screenshot-checked. FigCraft remains static vector art; runtime camera/label/retry
  behaviors are outside the file.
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
  The automated counts are no longer pending: Vitest 253 passed across 29 files,
  Playwright E2E 28 passed, and typecheck, lint and build pass (re-run after the final
  source change; includes the headpiece pass recorded in §16.8).

## 16. `/headpiece` — headpiece view handoff (casing and strap keepers included)

### 16.1 Goal, audience, constraints

**Goal.** Give the researcher the same contained 3D-capable stage as `/pointer` to inspect
the provisional headpiece carrier from the front (outward/camera side), back (head side)
and top, with a plain-language `Model notes` readout beside it and a clearly provisional
two-shell casing that shows the worn-headpiece strap attachment features. It must be
reachable from `/` and from `/pointer`, and must return to `/` and `/pointer`.

**Audience.** A researcher or lab assistant briefing or checking the headpiece on the
local network. They need to see, without mistaking the blockout for measured hardware:
the camera (front-left, 25 × 25 mm, on 4.0 mm standoffs, Ø10 mm lens outward) is
mechanically mounted but electrically isolated, with its own USB-C cable exiting left
through the Case_Front opening directly to the host; the ESP32 (back centre-right) has its
own separate USB cable exiting right through the Case_Back opening directly to the host;
two direct host links, no hub; the Ø26 mm aperture, integral left/right strap keepers with
22 × 4 mm slots for a ~20 mm strap (strap not included), four M2.5 hex bolts through
H1–H4, antenna keep-out, sensors and passives (R1/R2 DNP).

**Constraints.**

- Route `/headpiece` is public on the local network, needs no session or database read,
  and mirrors `/pointer`'s light shell, layout, grid and state machine. Header actions:
  home shows `Pointer view` and `Headpiece view`; `/pointer` shows `Headpiece view` then
  `Dashboard`; `/headpiece` shows `Pointer view` then `Dashboard`. No other navigation and
  no dead links.
- Geometry is provisional and must stay in lockstep with the electronics records:
  `electronics/headpiece/layout/headpiece-layout.json` (96 × 48 × 1.6 mm carrier; CAM1
  front-left; U2 MPU6050 above U3 HMC5883L front centre-right; U1 30-pin ESP32 DevKit V1
  back centre-right; H1–H4 M2.5 holes; H5–H8 camera holes; antenna keep-out; nets and
  camera isolation) and the provisional two-shell casing/strap blockout being modeled in
  SolidCraft in parallel: outer 102 × 54 mm footprint, ~30.1 mm outer thickness front to
  back, 2 mm walls, split at the PCB midplane; Case_Front has Ø26 mm camera aperture,
  left USB-C cable opening, and integral left/right strap keepers each with a 22 × 4 mm
  slot (~20 mm strap, strap not included); Case_Back has right USB opening; four M2.5 hex
  bolts/nuts through H1–H4 (standard hardware, not printed). Casing/strap is a provisional
  blockout, not fabrication authority. Any electronics/casing change updates the layout
  record, scene data, art, readouts, descriptions, design records and tests together.
- Three.js is the runtime; the HTML/FigCraft design source shows a static SVG/vector
  illustration in the same views and states. Non-3D equivalents are mandatory: the
  always-visible `Model notes` card, the per-view `desc`/summary, and the Unavailable
  fallback facts.
- Reuse the existing 15 `--stage-*` tokens; no new tokens or variables are needed (the
  casing reuses `--stage-panel`, `--stage-muted`, `--stage-front`, `--stage-tof`,
  `--stage-board-edge`, `--stage-bg`). Light shell, readout card, header and footer stay on
  light tokens. Solid 2.0, CSS Modules, no external assets.

### 16.2 Direction, rationale, alternatives

`/headpiece` uses the same **calm measuring-instrument stage** as `/pointer`: a rounded
dark stage (`--stage-bg`, 1px `--stage-line`, radius `--radius-card`) on the left with a
`--stage-panel` bar, `Headpiece model` heading, `Provisional` mono badge, four text
preset buttons, a viewport and a mono caption; a light `Model notes` card on the right
with eight rows, four colour-coded swatches and a provisional note. The novel visual is
the casing: drawn as a **cutaway ghost** so the electronics stay legible — a
`--stage-panel` fill at low opacity behind the board, an inner wall line (2 mm walls) and
a dashed `--stage-muted` outer outline (102 × 54 mm footprint), with integral strap
keeper tabs at the left and right upper sides and a 22 × 4 mm slot in each, drawn as
openings (`--stage-bg` fill, muted stroke). Case_Front features use `--stage-front` (the
Ø26 mm aperture ring centred on the camera lens, the left USB-C opening and the camera's
own solid cable); Case_Back features use `--stage-tof` (the right USB opening, the ESP32's
own solid cable on Back, and the antenna keep-out; the hidden-side cable and opening are
dashed). Fasteners and connectors use `--stage-board-edge`; the Ø10 mm lens remains
visible through the Ø26 mm aperture (lens ring `--stage-front`, aperture inner
`--stage-front-zone`/`--stage-tof`). No hub or shared trunk is drawn: the two cables exit
opposite sides through separate shells and directly reach host plugs.

Rationale: making the casing a dashed ghost keeps the board and modules legible (the
pointer already establishes dashed casing ghost as the idiom), while the larger solid
ring/cables for the far-side features are reserved for aperture, side exits, keep-out and
the amber focus/fallback accent. A 4 px/mm plan scale (board 384 px, casing 408 × 216 px)
keeps the headpiece distinguishable from the pointer at the same 660 × 300 stage size and
leaves room for the left/right cables and strap keeper labels. Alternatives rejected:
opaque casing walls (hide the electronics and conflict with the cutaway requirement);
drawing a single shared USB trunk (wrong — there are two independent direct host links
and no hub); placing the camera on the back to share a side with the ESP32 (physically
wrong and conflicts with the layout record); omitting strap keepers (misses the
worn-headpiece attachment requirement); using a new colour for casing/strap (unnecessary
— existing stage tokens carry the ghost/side meanings and keep contrast measured). The
strap itself is not drawn because it is not included in the model; copy says so.

### 16.3 Flows and screens

1. **Enter:** from `/` header, activate `Headpiece view` → `/headpiece`; from `/pointer`
   header, activate `Headpiece view` → `/headpiece`. Direct URL works without a session.
2. **Ready (default):** stage bar `Headpiece model` + `Provisional` + presets `Front`
   (pressed), `Back`, `Top`, `Reset view`; viewport shows the Front plan/cutaway (Case_Front
   aperture ring, camera and lens, strap keepers left/right, both cables: left camera solid
   front, right ESP32 dashed deck; U1 dashed, sensors/passives solid, keep-out blue);
   caption `Front view · provisional headpiece layout`; `Model notes` eight rows
   (Board, Camera, Camera mount, Controller, Sensors, Strap keepers, USB links, Passives)
   with four swatches (Board, Camera, Controller, Sensors) and the provisional casing note.
3. **Inspect views:** `Back` → `Case_Back` with solid U1 and solid right ESP32 cable,
   front-side camera/module/zone and left camera cable dashed, Ø26 aperture ghosted
   dashed, strap keepers visible in silhouette, hex bolt heads at H1–H4, keep-out blue;
   caption `Back view · provisional headpiece layout`. `Top` → front plan with plan
   centreline and the same front plan as Front; caption `Top view · provisional headpiece
   layout`. `Reset view` → Front. Presets keep focus; only pressed views have
   `aria-pressed="true"`; Reset never has it.
4. **Loading:** stage bar with all four presets disabled; stage `aria-busy="true"`;
   viewport `role="status"` with 20px amber spinner, `Preparing the headpiece model…`,
   body copy and two skeleton bars; caption `Starting the 3D view`. Readout stays fully
   available; initial load does not move focus.
5. **Unavailable:** WebGL/renderer cannot start, scene init fails, context lost, or retry
   fails: disabled presets; `role="alert"` region labelled `3D view unavailable` with body
   copy, five casing/strap essentials in order (see §6/§16.4), secondary `Try again`;
   caption `Static summary · provisional headpiece layout`. Readout remains available.
   `Try again` retries renderer init in place; success focuses the stage heading
   (`Headpiece model`, `tabindex="-1"`), repeated failure stays Unavailable and moves focus
   to `Try again`.
6. **Leave:** header `Pointer view` → `/pointer`; `Dashboard` → `/`.

Focus order in each state is listed in §9; presets are skipped while disabled in Loading
and Unavailable because they are native `disabled`.

### 16.4 Copy and tokens (verbatim source)

Exact strings are in §6 (`### Headpiece view`) and in `auris-dashboard.design.html`
`#frame-headpiece`; the shell copy (wordmark, descriptor, footer) is shared. The stage and
readout use the 15 `--stage-*` tokens only:
`--stage-bg` (canvas, slots), `--stage-panel` (bar, casing ghost fill, strap keeper fill,
pressed preset, skeleton bars), `--stage-border` (module outlines, pressed preset ring),
`--stage-line` (dividers, hairlines, passive outlines), `--stage-grid` (dot grid),
`--stage-text` (titles/badges), `--stage-muted` (labels, casing/strap outlines, hidden-side
ghosts, body copy), `--stage-board`/`--stage-board-edge` (carrier face/edge, fasteners,
connectors), `--stage-module` (camera/sensor/ESP32 bodies), `--stage-beam` (spinner, focus
ring, fallback markers), `--stage-front`/`--stage-front-zone` (Case_Front aperture, camera
mount zone/cable/left opening, sensor lens inner), `--stage-tof`/`--stage-tof-zone`
(Case_Back right opening/ESP32 cable/outline, antenna keep-out). No new tokens/styles were
added; readout swatches reuse board/front/tof classes. See §9/§16.6 for accessibility and
§16.6 for the isolation/no-hub/strap-not-included caveats repeated in every state.

### 16.5 Responsive behaviour

Named breakpoints: base 320–479, `sm` 480, `md` 720, `lg` 1024, `xl` 1280 (§5).
`/headpiece` uses the same two-column grid as `/pointer` above 720px container width
(`minmax(0, 1.55fr) minmax(17rem, 0.8fr)`, 24px gap, `align-items: start`) and one column
at or below 720px (stage then readout, 16px gap). Below 720px the header stacks the brand
row above a right-aligned wrapping action row: headpiece's `Pointer view` + `Dashboard`
fits one 40px action row at 390px (header 72px) and wraps to two action rows at 320px
(≈116px); home's three actions wrap to two rows at 390px (116px) and three rows at 320px
(≈160px). The mobile stage keeps its 101px bar (heading + wrapping presets), a 208px
viewport floor with 12px padding and hidden illustration labels; fallback padding drops
to 16px; the readout keeps 24px padding and loses its shadow. At 320px both columns fill
the 16px gutter; presets wrap in the bar; the SVG scales to 100% of the viewport without
horizontal scroll. Measured: HTML desktop frame 1200×1730 constant, viewport frame
1142×1607, stage 670×447 Ready/Loading and 670×552 Unavailable, readout 346×1215; HTML
simulated 390 (308px content) stage 308×366/347/838, readout 308×1339, `.viewport`
390×2127 in Ready, frame heights 2250/2232/2723. FigCraft:
Desktop states 1280×1614 (stage 670×446 Ready/Loading, 670×557 Unavailable, readout
346×1225), route 1280×5034; Mobile states 390×1978/1978/2421 (stage 350×346/346/789,
readout 350×1225), route 390×6569. A side elevation is not one of the three plan views;
the 30.1 mm thickness is stated in the casing label (`30.1 mm thick`), readout and
descriptions.

### 16.6 Accessibility and copy notes

Summarised from §9: 3px `--stage-beam` focus ring offset 1px on presets; 40/44px
`--stage-control-height` targets; semantic `button`s in `role="group"` `View preset`;
`aria-pressed` only on Front/Back/Top; Reset never pressed; Loading `role="status"` +
stage `aria-busy="true"`, disabled presets skipped; Unavailable `role="alert"` labelled by
`3D view unavailable`; `Try again` retry focus rules; canvas/illustration `role="img"` with
per-view name and `aria-describedby` pointing to the view description; figure described by
the hidden summary. The per-view descriptions and summaries explicitly state the carrier
96 × 48 × 1.6 mm, two-shell casing 102 × 54 × 30.1 mm with 2 mm walls (provisional, not
fabrication authority), Ø26 mm camera aperture, CAM1 OV9281 front-left 25 × 25 mm on
4.0 mm standoffs with Ø10 mm lens outward, screwed-only/electrically isolated with its own
USB cable exiting left through Case_Front directly to the host, integral left/right strap
keepers with 22 × 4 mm slots for a ~20 mm strap and no strap included, U1 30-pin ESP32
back centre-right with its own USB cable exiting right through Case_Back directly to the
host, two direct host USB links/no hub, H1–H4 hex bolts, H5–H8, U2 MPU6050 above U3
HMC5883L, C1/C2/C3, R1/R2 (DNP), and antenna keep-out. The illustration labels are
decorative `aria-hidden` (desktop only; hidden at ≤720px), and the always-visible readout
is the non-3D equivalent: eight `dt`/`dd` pairs with safe margins (`dt`/`dd` reset), four
`aria-hidden` 10px swatches (Board, Camera, Controller, Sensors), and every value in text;
the USB links row states `Two direct host links, no hub: CAM1 exits left via Case_Front;
U1 exits right via Case_Back`. Reduced motion removes stage
transitions, spinner rotation and beam loops (no beam here); there is no drag/zoom trap;
the stage is not a keyboard 3D camera beyond presets + reset. The provisional/no-live-data
statement is visible in the badge, readout note and Unavailable fallback in every state.

### 16.7 FigCraft mapping and component inventory

| FigCraft element | Kind | Variants / props | Where used |
| --- | --- | --- | --- |
| `Layout/HeadpieceShell` | component set (`5183`) | `Viewport=Desktop, Mobile`; AppHeader `Action=Headpiece` (desktop Shown 64px, mobile Hidden 72px), main with page head and named `Content` slot, AppFooter | 1 instance per `/headpiece` state frame (6 route instances) |
| `Domain/HeadpieceStage` | component set (`5051`) | `State=Ready, Loading, Unavailable` × `Viewport=Desktop, Mobile`; 670×446 Ready/Loading, 670×557 Unavailable desktop; 350×346 Ready/Loading, 350×789 Unavailable mobile | composed in 6 route state frames and 6 specimens; composes `Core/StagePreset` and `Draw/HeadpieceStageArt` |
| `Domain/HeadpieceReadout` | component set (`5133`) | `Viewport=Desktop, Mobile`; 346×1225 / 350×1225; 8 rows (Board, Camera, Camera mount, Controller, Sensors, Strap keepers, USB links, Passives), 4 swatches, provisional casing note; desktop shadow only | 1 per route state + 2 library variants |
| `Draw/HeadpieceStageArt` | component set (`6257`) | `View=Front, Top, Back` × `Viewport=Desktop, Mobile`; 660×300 / 330×150; Front 81/Top 82/Back 101 layers desktop, 54/55/78 mobile; casing ghost/wall line, strap keepers/slots, Ø4.4 bosses (`Boss H1–H4`) and Ø2.5 shanks (`Shank H1–H4`; Back `Bolt shank H1–H4`), hex nuts/bolt heads, Ø26 aperture, left/right USB openings/cables, H5–H8, keep-out, sensors/passives; U1 body rect 52 × 29 mm flush with U1 USB shell; labels omitted mobile | Front Desktop/Mobile composed in Ready variants and specimens; Top/Back variants built (0 instances) for view-switch composition |
| `Core/StagePreset` | existing set reused | 4 per HeadpieceStage variant (Front Active; Back/Top/Reset Default; ActiveDisabled/Disabled in Loading/Unavailable) | 24 route instances in headpiece states + library instances |
| `Layout/AppHeader` | existing set extended | `Action=Headpiece` × `Descriptor=Shown/Hidden` added; `Action=Pointer` renamed from `Dashboard` and gained `Headpiece view`; all home variants gained `Headpiece view`; Hidden variants stack brand over wrapping actions | 6 route headpiece header instances; 6 pointer; 8 home |
| `Draw/Icon` | existing set extended | `Icon=Headpiece` added (headband/ear-cup + camera mark) | header actions (26 instances across design system/screens) |
| `Core/Button` | existing set reused | Secondary Default `Try again` in Unavailable; Quiet for header links (`Pointer view`, `Headpiece view`, `Dashboard`, session actions) | 1 header instance per state; 2 in each Unavailable state (header + Try again) |

Named slots: `Layout/HeadpieceShell` `Content` (stage + readout inserted at indices 0/1).
Token bindings: component layers bind `--stage-*`/light variables; no new variables (110,
palette 47 children, 15 stage swatches). No flat repeated elements: stage presets, art,
readout rows/swatches and shell all compose components/instances; the only intent-specific
art is the static vector `Draw/HeadpieceStageArt` and its per-view labels (presentational
layers).

### 16.8 Evidence, verification and deviations

- **HTML design-source verified:** Python HTML parser check after adding `#frame-headpiece`:
  no duplicate ids, every `href="#…"`/`<use href>` resolves, every class defined, CSS braces
  balanced (222/222); headpiece view groups, preset attributes and captions checked.
  Headless Chromium at 1280px: Ready frame 1200×1730, stage 670×447, readout 346×1215,
  caption `Front view · provisional headpiece layout`; Loading stage 670×447, `aria-busy`
  true, four presets disabled, caption `Starting the 3D view`; Unavailable stage 670×552,
  viewport 668×442, `role="alert"`, five facts, `Try again`, caption `Static summary ·
  provisional headpiece layout`; Back/Top/Reset switch caption, pressed state, `desc` and
  summary; screen-reader-less static SVG has `title`/`desc`. Mobile simulated 390:
  stage 308×366 Ready / 308×347 Loading / 308×838 Unavailable, readout 308×1339, frame
  2250/2232/2723, labels hidden (`display:none`), no horizontal scroll; 320px window: home
  header ≈159px, pointer/headpiece headers ≈115px, stages 228px wide (design-source device
  padding reduces content to 262px), no overflow (`scrollWidth === clientWidth`),
  `document.scrollWidth === clientWidth` at 320 and 390. Header links: home shows
  `Pointer view`, `Headpiece view`, `Sign out`; pointer shows `Headpiece view`, `Dashboard`;
  headpiece shows `Pointer view`, `Dashboard`. No JS errors.
- **FigCraft verified:** saved clean and reopened without repairs; file 420,919 bytes after the U1/boss/shank geometry pass (416,343 bytes at the prior
  headpiece save), 110
  variables, 23 component sets (123 variants + Wordmark/Spinner = 125 components, 148
  component.list entries), 3,076 Design System layers / 2,337 Screens layers; no orphaned
  instances (`node.find orphaned` → none), no hidden layers or out-of-parent instances.
  Headpiece route frames 1280×5034 and 390×6569; state frames 1280×1614 ×3 and
  390×1978/1978/2421; slot content children attached; headpiece art rendered in
  screenshots (Front/Back/Top desktop), header variants, `Headpiece readout` and mobile
  Ready inspected. Screenshot review noted and fixed the Back `CAM1 · front` label overlap
  and confirmed the casing/strap/Ø26 ring are visible at 390 mobile and 1280 desktop.
- **Implementation verified (delivered pass):** `/headpiece` is implemented in
  `dashboard/src` — `src/routes/headpiece.tsx` + `headpiece.module.css`,
  `src/components/HeadpieceStage.tsx` + module, `src/components/HeadpieceReadout.tsx` +
  module, `src/lib/headpiece-model.ts` + test, plus `AppHeader` home/pointer/headpiece
  variants and `Icon` additions (`headpiece`, `arrowLeft`). The route is public and its
  tests assert no session or test-session list read; `HeadpieceStage` implements Ready,
  Loading (spinner, copy, two skeleton bars, disabled presets) and Unavailable
  (`role="alert"` with the five casing/strap facts, disabled presets and `Try again` retry
  with the documented focus moves); view presets Front/Back/Top/Reset switch the live
  Three.js scene with camera fitting; labels are hidden at ≤720px; reduced motion stops
  the spinner and view transitions; the canvas carries `role="img"` and per-view
  `aria-describedby`. Final verification: `npm run typecheck`, `npm run lint` and
  `npm run build` pass; Vitest 253 passed across 29 files (including `headpiece-model` 26,
  `HeadpieceStage` 31, `HeadpieceReadout` 4, `/headpiece` route tests and updated
  header/icon/pointer/home tests); Playwright E2E 28 passed including `/headpiece` ready,
  loading, WebGL unavailable/retry, context-loss recovery, keyboard, reduced motion,
  640/390/320px reflow and header navigation.
- **Still not verified / open:** real screen-reader run (NVDA/VoiceOver) and automated axe
  audit; direct 200% browser zoom (covered indirectly by the 640px rem contract and 320px
  reflow check); intermediate 480/720/1024px screenshots for every state; live WebGL in
  FigCraft (the `.figcraft` file is static vector art; it was not modified in that
  implementation-reconciliation pass and was synced for geometry in §16.9); physical headpiece/casing/strap validation and hardware measurements.
  Casing/strap geometry remains a provisional blockout per
  `electronics/headpiece/layout/headpiece-layout.json` and the parallel SolidCraft record
  (`PROVISIONAL - not fabrication`); confirm slot orientation (22 × 4 mm) and outer
  thickness (~30.1 mm), and re-sync art/readouts/descriptions/scene/tests if dimensions
  change. The 3D casing thickness is not drawn as a side view in the plan illustrations
  (only the 2D footprint/features and `30.1 mm thick` label/readout). Font fallback on a
  machine without the local fonts remains specified-only. Actual Three.js scenes (pointer
  and headpiece) are not rendered in FigCraft; both implementations are verified from the
  automated suites.

### 16.9 Geometry-lockstep pass — U1 body rect and casing bosses/shanks (design source)

**Trigger.** Independent review found two `/headpiece` geometry-lockstep drifts against the
authoritative electronics records: (1) the static U1 rectangle used the ESP32 footprint
courtyard (52.55 × 29.55 mm, layout x 39.725..92.275, y 9.225..38.775) instead of the 3D
body rect, and (2) the casing art drew hex nuts/bolt heads but omitted the four integral
Ø4.4 mm bosses and Ø2.5 mm bolt shanks present in `headpiece-layout.json` / SolidCraft.
This pass updates the design source only; no dashboard TSX, tests, tokens, routes or
electronics records were edited.

**Authoritative geometry applied (from `electronics/headpiece/layout/headpiece-layout.json`).**
- U1 `body_rect` 52 × 29 mm at layout x 40..92, y 9.5..38.5 (note in the record: use this
  body, not the 52.55 × 29.55 mm courtyard; the body ends at x=92 and does not overlap the
  U1 USB footprint feature x 92..94, y 20..28). At 4 px/mm (board x=120, y=42): SVG and
  desktop FigCraft rect becomes x=280, y=80, width=208, height=116 (Front/Top ghost stroke
  `--stage-muted` dashed opacity 0.6; Back solid `--stage-module` fill, `--stage-tof`
  stroke 1.5, rx 4). At 2 px/mm mobile FigCraft: x=140, y=40, width=104, height=58. Pin
  rows (15 top/15 bottom pads, 11 px pitch desktop / 5.5 px mobile), antenna zigzag,
  keep-out, labels and stacked parts are unchanged; U1 labels stay centred/clear. The U1
  USB shell remains x=488..504 desktop / x=244..252 mobile, now flush with the body's
  right edge (no overlap).
- Casing bosses: four integral Ø4.4 mm bosses per shell at H1 (5,5), H2 (91,5), H3 (5,43),
  H4 (91,43); Case_Front z 1.6..14.1, Case_Back z -12..0. Plan view draws the near-side
  boss at each H1–H4 centre as a circle r=8.8 px desktop / 4.4 px mobile (diameter 17.6 /
  8.8 px): `--stage-panel` fill, 1 px `--stage-muted` stroke, opacity 0.6, placed beneath
  the hex nut/bolt head. Because front and back bosses share the same layout footprint,
  a single coincident boss circle per hole is drawn per view (Front/Top as Case_Front
  bosses; Back as Case_Back bosses); the far-side coincident boss is not separately drawn.
- Fasteners: M2.5 hex bolts; head z -15.6..-14, shank Ø2.5 mm z -14..18.1, nut face
  z 16.1..18.1. The Ø2.5 shanks are drawn at each H1–H4 centre as r=5 px desktop / 2.5 px
  mobile (diameter 10 / 5 px): `--stage-line` fill with 0.8 px `--stage-muted` stroke,
  centered after the Ø2.8 mm mounting hole in Front/Top (`#stage-bg` circle r=5.6 px
  desktop / 2.8 px mobile, leaving the 0.6 / 0.3 px hole clearance rim) and after the hex
  bolt head in Back (existing `Bolt centre H1–H4` ellipses resized 5→10 px desktop and
  2.5→5 px mobile and renamed `Bolt shank H1–H4`). The existing hex nut/bolt-head polygon
  outlines, mounting holes and H1–H4 labels are otherwise unchanged.
- Static-illustration simplification recorded for the 2D plan art: boss and shank z-extents
  cannot be shown in a plan projection, so the art shows their diameters only (the 30.1 mm
  casing thickness remains stated in labels/readout/descriptions; no side elevation is
  added). Sub-pixel distinctions between the Ø2.5 shank, Ø2.6 nut bore, Ø2.8 PCB/boss hole
  are represented by the nested Ø2.8 hole and Ø2.5 shank circles; they collapse at mobile
  half-scale and rely on the readout/descriptions for the numeric sizes.

**Files changed.** `dashboard/.superdesign/auris-dashboard.design.html`: U1 rect (Front/Top
ghost and Back solid) and boss+shank circles added to the shared Front/Top group and the
Back group; Front/Back/Top `<desc>`, hidden summary, and the JS description/summary arrays
add the sentence that the four M2.5 hex bolts pass through H1–H4 on integral Ø4.4 mm bosses
in both shells with Ø2.5 mm shanks (readout note and Unavailable facts unchanged).
`dashboard/.superdesign/auris-dashboard.figcraft`: U1 rects updated in all six
`Draw/HeadpieceStageArt` variants; 24 `Boss H1–H4` ellipses created (4 per variant); 16
`Shank H1–H4` ellipses created (Front/Top desktop/mobile) and 8 existing Back centre
ellipses resized/renamed `Bolt shank H1–H4`; all bound to existing variables
(`color/stage-panel` 97, `color/stage-line` 99, `color/stage-muted` 102). Layer counts:
Front/Top/Back desktop 81/82/101 (mobile 54/55/78). `design-system.md`: §HeadpieceStage
Three.js geometry + static art notes and FigCraft layer/component counts updated.

**Verification this pass (design source only).** HTML parsed and rendered in headless
Chromium (Playwright, file URL): no JS errors, no duplicate ids, no horizontal scroll at
1280; `#frame-headpiece` SVG exposes U1 rect 280,80,208,116, 8 boss circles r=8.8 and the
shank circles on all views; Front↔Back↔Top switching works and descriptions include the
Ø4.4 boss/Ø2.5 shank sentence. FigCraft saved clean and reopened via MCP (`save_file`
420,919 bytes; pages 3,076 + 2,337 layers, 310 + 100 ellipses; 110 variables, 23 sets,
125 components unchanged); structural check confirmed all six headpiece art variants carry
the four bosses and shanks, U1 rect 280/80/208/116 (140/40/104/58 mobile), and mirror
instances in route frames picked up the added layers; screenshots inspected for desktop
Front/Back art, `/headpiece · Desktop / Mobile` Ready states. No runtime dashboard tests
(`npm run typecheck/lint/test/build/e2e`) were rerun for this design-only pass.

**Frontend follow-up (not edited here).** Mirror the same geometry in the `/headpiece`
implementation and tests: (1) `src/lib/headpiece-model.ts` (and its layout lockstep test)
must build U1 from `body_rect` 52 × 29 mm (x 40..92, y 9.5..38.5; z -11..0) rather than
the courtyard, flush with the USB shell; (2) add the four Ø4.4 mm casing bosses per shell
(Case_Front z 1.6..14.1 and Case_Back z -12..0 at H1–H4) and the Ø2.5 mm bolt shanks
(z -14..18.1) alongside the existing M2.5 hex/nut hardware in the Three.js scene, keeping
them visible in Front/Top/Back as designed; (3) update `/headpiece` per-view descriptions
and hidden summaries to match the design-source strings (four M2.5 hex bolts through
H1–H4 on integral Ø4.4 mm bosses in both shells, with Ø2.5 mm shanks); (4) re-run
typecheck/lint/unit/E2E and capture desktop/mobile screenshots. `Readout note`, fallback
facts and all copy otherwise remain verbatim unchanged.

**Residual drift noted (not changed in this pass).** The pre-existing hex nut/bolt-head
polygon art in the headpiece variants measures 12.82 × 14.8 px (about 3.2 mm across flats)
rather than the canonical 4.0 mm across flats; it was left as drawn because this pass
covered the U1 body rect and the omitted bosses/shanks. The live Three.js scene and a
follow-up art pass should use canonical 4.0 mm AF heads/nuts; the new boss Ø4.4 mm and
shank Ø2.5 mm diameters already follow the record. No other `/headpiece` design-source
drift was found against `headpiece-layout.json` for U1 (`body_rect`) or the casing
boss/fastener geometry.
