import type { JSX } from "@solidjs/web";
import { For, Show, createEffect, createMemo } from "solid-js";
import type {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DirectionalLight,
  EdgesGeometry,
  GridHelper,
  Group,
  HemisphereLight,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  LineSegments,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene as ThreeScene,
  Vector3,
  WebGLRenderer,
} from "three";
import { Button } from "./Button";
import { Spinner } from "./Spinner";
import { StagePreset } from "./StagePreset";
import type {
  CasingBox,
  CasingStageBounds,
  CasingStrapKeeper,
  CasingUsbOpening,
  HeadpieceCableTail,
  HeadpieceComponent,
  HeadpieceSide,
  HeadpieceView,
  HeadpieceZone,
  HeightRange,
  Point2,
  Rect,
  StageDirection,
  StagePoint,
} from "../lib/headpiece-model";
import {
  HEADPIECE_BOARD,
  HEADPIECE_BOARD_CENTER,
  HEADPIECE_CAMERA,
  HEADPIECE_CAMERA_CABLE,
  HEADPIECE_CASING,
  HEADPIECE_CASING_STAGE_BOUNDS,
  HEADPIECE_COMPONENTS,
  HEADPIECE_COMPONENTS_BY_REF,
  HEADPIECE_ESP32_CABLE,
  HEADPIECE_MOUNTING_HOLES,
  HEADPIECE_U1_USB,
  HEADPIECE_ZONES,
  casingStageBounds,
  headpieceShellStageBounds,
  toStagePoint,
} from "../lib/headpiece-model";
import style from "../styles/components/HeadpieceStage.module.css";

export type HeadpieceStageState = "loading" | "ready" | "unavailable";

export interface HeadpieceStageProps {
  state: HeadpieceStageState;
  view: HeadpieceView;
  /** Incremented by Try again; re-arms renderer setup. */
  attempt: number;
  onView: (view: HeadpieceView) => void;
  onReset: () => void;
  onRetry: () => void;
  onReady: () => void;
  onUnavailable: () => void;
}

const VIEW_LABEL: Record<HeadpieceView, string> = {
  front: "Front view",
  back: "Back view",
  top: "Top view",
};

/** The stage's accessible description per view, equivalent to the design SVG desc. */
const VIEW_DESCRIPTION: Record<HeadpieceView, string> = {
  front:
    "96 by 48 millimetre provisional headpiece carrier in a 102 by 54 by 30.1 millimetre two-shell casing with 2 millimetre walls, on a dark stage, shown from the front or outward face. Case_Front has a Ø26 millimetre aperture over the 25 by 25 millimetre OV9281 camera module CAM1, which sits front-left on 4.0 millimetre standoffs with its Ø10 millimetre lens pointing outward. Integral strap keepers sit on the left and right outer sides near the top, each with a 22 by 4 millimetre slot for a 20 millimetre strap; no strap is included. CAM1 is screwed only and has no electrical connection to the ESP32 or carrier; its own USB cable exits left through the Case_Front opening directly to the host. On the front centre-right, U2 GY-521 (MPU6050) head IMU sits above U3 GY-271 (HMC5883L) magnetometer, beside 100 nF caps C1 and C2, 100 µF cap C3, and 4.7 kΩ pull-ups R1 and R2 (DNP by default). The back-side ESP32 DevKit V1 U1 is dashed at the back centre-right with its antenna keep-out at its -x end; its own USB cable exits right through the Case_Back opening directly to the host. The casing is closed by four M2.5 hex bolts through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks; camera holes H5–H8 pass through under CAM1. Two direct USB links, no hub. The layout and casing are provisional, not live hardware data.",
  back:
    "The same 96 by 48 millimetre headpiece carrier in its 102 by 54 by 30.1 millimetre two-shell casing, shown from the back or head side. Case_Back wraps the 30-pin ESP32 DevKit V1 U1 at the back centre-right; its antenna sits at the -x end over the dashed antenna keep-out, and its own USB cable exits right through the Case_Back opening directly to the host. Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks. The front-side parts are dashed: the 25 by 25 millimetre OV9281 camera module CAM1 front-left on 4.0 millimetre standoffs inside the Case_Front Ø26 millimetre aperture; its own USB cable exits left through the front-shell opening directly to the host, and it has no electrical connection to U1 or the carrier nets. The front-shell strap keepers are visible at the left and right outer sides near the top, each with a 22 by 4 millimetre slot for a 20 millimetre strap; no strap is included. U2 GY-521 (MPU6050) head IMU, U3 GY-271 (HMC5883L) magnetometer, caps C1–C3 and DNP pull-ups R1/R2 are dashed; the M2 camera screws pass through H5–H8 from this side. Two direct USB links, no hub. The layout and casing are provisional, not live hardware data.",
  top:
    "The 96 by 48 millimetre headpiece carrier in its 102 by 54 by 30.1 millimetre two-shell casing seen in plan. Case_Front carries the Ø26 millimetre aperture over the front-left 25 by 25 millimetre OV9281 camera module CAM1, mounted on 4.0 millimetre standoffs with its Ø10 millimetre lens pointing outward; its own USB cable exits left through the front-shell opening directly to the host, and its screwed-only mount has no electrical connection to the ESP32 or carrier nets. Integral strap keepers on the left and right outer sides near the top each have a 22 by 4 millimetre slot for a 20 millimetre strap; no strap is included. Front centre-right, U2 GY-521 (MPU6050) head IMU sits above U3 GY-271 (HMC5883L) magnetometer, with C1/C2 100 nF, C3 100 µF, and DNP pull-ups R1/R2. The back-side ESP32 DevKit V1 U1 is dashed at the back centre-right with its antenna keep-out at its -x end; its own USB cable exits right through the Case_Back opening directly to the host. Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks; camera holes H5–H8 pass through under CAM1. Two direct USB links, no hub. The layout and casing are provisional, not live hardware data.",
};

/** Short figure summary, kept beside the readout as the non-3D equivalent. */
const VIEW_SUMMARY: Record<HeadpieceView, string> = {
  front:
    "Headpiece carrier model on a dark stage, shown from the front or outward face. A 96 by 48 millimetre board in a 102 by 54 by 30.1 millimetre two-shell casing with 2 millimetre walls. Case_Front has a Ø26 millimetre aperture over the 25 by 25 millimetre OV9281 camera CAM1, front-left on 4.0 millimetre standoffs; its own USB cable exits left through the front-shell opening directly to the host, it is screwed only, and it has no electrical connection to the ESP32 or carrier nets. Integral left and right strap keepers each have a 22 by 4 millimetre slot for a 20 millimetre strap; no strap is included. Front centre-right, U2 MPU6050 head IMU sits above U3 HMC5883L magnetometer, with caps C1–C3 and DNP pull-ups R1/R2. The back-side ESP32 DevKit V1 U1 is dashed at the back centre-right, antenna at the -x keep-out, its own USB cable exiting right through the back-shell opening to the host. Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks. Two direct USB links, no hub. This is a provisional layout, not live hardware data.",
  back:
    "Headpiece carrier model on a dark stage, shown from the back or head side. A 96 by 48 millimetre board in a 102 by 54 by 30.1 millimetre two-shell casing with 2 millimetre walls. Case_Back wraps the 30-pin ESP32 DevKit V1 U1 at the back centre-right, antenna at the -x keep-out, its own USB cable exiting right through the back-shell opening directly to the host. Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks. Front-side parts are dashed: the 25 by 25 millimetre OV9281 camera CAM1 front-left on 4.0 millimetre standoffs inside the Ø26 millimetre front-shell aperture, its own USB cable exiting left through the front-shell opening directly to the host with no electrical connection to U1 or carrier nets; U2 MPU6050 head IMU above U3 HMC5883L magnetometer; caps C1–C3; DNP pull-ups R1/R2. Front-shell strap keepers are visible at left and right, each with a 22 by 4 millimetre slot for a 20 millimetre strap; no strap is included. Camera screws pass through H5–H8 from this side. Two direct USB links, no hub. This is a provisional layout, not live hardware data.",
  top:
    "Headpiece carrier model on a dark stage, shown in plan. A 96 by 48 millimetre board in a 102 by 54 by 30.1 millimetre two-shell casing with 2 millimetre walls. Case_Front carries the Ø26 millimetre aperture over the front-left 25 by 25 millimetre OV9281 camera CAM1 on 4.0 millimetre standoffs, lens pointing outward; its own USB cable exits left through the front-shell opening directly to the host, it is screwed only, and it has no electrical connection to the ESP32 or carrier nets. Integral left and right strap keepers each have a 22 by 4 millimetre slot for a 20 millimetre strap; no strap is included. Front centre-right, U2 MPU6050 head IMU sits above U3 HMC5883L magnetometer, with caps C1–C3 and DNP pull-ups R1/R2. The back-side ESP32 DevKit V1 U1 is dashed at the back centre-right, antenna at the -x keep-out, its own USB cable exiting right through the back-shell opening to the host. Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks; H5–H8 pass through under CAM1. Two direct USB links, no hub. This is a provisional layout, not live hardware data.",
};

type LabelTone = "default" | "tof" | "front";

interface StageLabelSpec {
  readonly key: string;
  readonly text: string;
  readonly anchor: StagePoint;
  readonly dx: number;
  readonly dy: number;
  readonly tone: LabelTone;
}

interface LabelSeed {
  readonly key: string;
  readonly text: string;
  readonly views: readonly HeadpieceView[];
  readonly anchor: StagePoint;
  readonly dx: number;
  readonly dy: number;
  readonly tone: LabelTone;
}

interface ProjectedPoint {
  readonly xPercent: number;
  readonly yPercent: number;
  readonly visible: boolean;
}

interface LabelRect {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

interface HeadpieceScene {
  setView(view: HeadpieceView): void;
  setVisible(visible: boolean): void;
  project(point: StagePoint): ProjectedPoint;
  dispose(): void;
}

interface SideRegistration {
  readonly side: HeadpieceSide;
  readonly solid: Mesh;
  readonly solidEdges: readonly LineSegments[];
  readonly ghostEdges: readonly LineSegments[];
}

interface ViewOrientation {
  /** Direction from the fitted target toward the camera, before normalizing. */
  readonly direction: StageDirection;
  readonly up: StageDirection;
}

interface StagePalette {
  readonly board: string;
  readonly boardEdge: string;
  readonly background: string;
  readonly panel: string;
  readonly module: string;
  readonly border: string;
  readonly line: string;
  readonly grid: string;
  readonly tof: string;
  readonly tofZone: string;
  readonly front: string;
  readonly frontZone: string;
  readonly muted: string;
  readonly text: string;
}

type ThreeModule = typeof import("three");

const ALL_VIEWS: readonly HeadpieceView[] = ["front", "back", "top"];
const FRONT_VIEWS: readonly HeadpieceView[] = ["front", "top"];

/**
 * Camera orientations per view. Target and distance are fitted to the board,
 * casing, keepers and both cable tails, so the model fits every viewport
 * aspect with a clear margin.
 */
const VIEW_ORIENTATIONS: Record<HeadpieceView, ViewOrientation> = {
  // Front: raised from +Z, looking at the outward face (+Y) with page top at -Z.
  front: { direction: { x: 0, y: 0.91, z: 0.416 }, up: { x: 0, y: 1, z: 0 } },
  // Back: off-axis back-face view from below, keeping +X screen-right so the
  // camera stays left and U1 stays right; front-side parts are ghosted.
  back: { direction: { x: 0.06, y: -0.88, z: -0.47 }, up: { x: 0, y: 0, z: 1 } },
  // Top: plan view looking straight down; -Z is page top.
  top: { direction: { x: 0, y: 1, z: 0 }, up: { x: 0, y: 0, z: -1 } },
};

const CAMERA_FOV: number = 38;
/** Maximum NDC extent of the fitted bounds on either axis; leaves a margin. */
const VIEW_FIT_MARGIN: number = 0.8;

function normalizeDirection(direction: StageDirection): StageDirection {
  const length: number = Math.hypot(direction.x, direction.y, direction.z) || 1;
  return { x: direction.x / length, y: direction.y / length, z: direction.z / length };
}

function crossDirection(a: StageDirection, b: StageDirection): StageDirection {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dotPointDirection(point: StagePoint, direction: StageDirection): number {
  return point.x * direction.x + point.y * direction.y + point.z * direction.z;
}

function pushBoxPoints(points: StagePoint[], rect: Rect, height: HeightRange): void {
  for (const layoutX of [rect.x1, rect.x2]) {
    for (const layoutY of [rect.y1, rect.y2]) {
      for (const solidZ of [height.min, height.max]) {
        points.push(toStagePoint(layoutX, layoutY, solidZ));
      }
    }
  }
}

function pushStageBoundsPoints(points: StagePoint[], bounds: CasingStageBounds): void {
  for (const x of [bounds.x.min, bounds.x.max]) {
    for (const y of [bounds.y.min, bounds.y.max]) {
      for (const z of [bounds.z.min, bounds.z.max]) {
        points.push({ x, y, z });
      }
    }
  }
}

function pushCylinderPoints(
  points: StagePoint[],
  center: Point2,
  radius: number,
  height: HeightRange,
): void {
  for (let step: number = 0; step < 8; step += 1) {
    const angle: number = (step / 8) * Math.PI * 2;
    const layoutX: number = center.x + Math.cos(angle) * radius;
    const layoutY: number = center.y + Math.sin(angle) * radius;
    for (const solidZ of [height.min, height.max]) {
      points.push(toStagePoint(layoutX, layoutY, solidZ));
    }
  }
}

function pushCablePoints(points: StagePoint[], cable: HeadpieceCableTail): void {
  const plugCenter: Point2 = {
    x: cable.plug.rect.x1 + (cable.plug.rect.x2 - cable.plug.rect.x1) / 2,
    y: cable.plug.rect.y1 + (cable.plug.rect.y2 - cable.plug.rect.y1) / 2,
  };
  pushBoxPoints(points, cable.plug.rect, cable.plug.height);
  const radius: number = cable.diameter / 2;
  for (const cableX of [cable.x.min, cable.x.max]) {
    for (const cableY of [plugCenter.y - radius, plugCenter.y + radius]) {
      for (const solidZ of [cable.cableHeight.min, cable.cableHeight.max]) {
        points.push(toStagePoint(cableX, cableY, solidZ));
      }
    }
  }
}

/** World-space bounds used to fit each camera view with a clear margin. */
function modelBoundsPoints(): readonly StagePoint[] {
  const points: StagePoint[] = [];
  pushBoxPoints(points, HEADPIECE_BOARD.outline, { min: 0, max: HEADPIECE_BOARD.thickness });
  pushStageBoundsPoints(points, HEADPIECE_CASING_STAGE_BOUNDS);
  for (const component of HEADPIECE_COMPONENTS) {
    // U1 uses its 52 x 29 mm body rect; every other body equals its courtyard.
    pushBoxPoints(points, component.body, component.height);
  }
  pushBoxPoints(points, HEADPIECE_CAMERA.board.rect, HEADPIECE_CAMERA.board.height);
  pushBoxPoints(points, HEADPIECE_CAMERA.usbConnector.rect, HEADPIECE_CAMERA.usbConnector.height);
  pushCylinderPoints(
    points,
    HEADPIECE_CAMERA.lens.center,
    HEADPIECE_CAMERA.lens.diameter / 2,
    HEADPIECE_CAMERA.lens.height,
  );
  pushBoxPoints(points, HEADPIECE_U1_USB.rect, HEADPIECE_U1_USB.height);
  pushCablePoints(points, HEADPIECE_CAMERA_CABLE);
  pushCablePoints(points, HEADPIECE_ESP32_CABLE);
  return points;
}

const MODEL_BOUNDS: readonly StagePoint[] = modelBoundsPoints();
const VIEW_BOUNDS: Readonly<Record<HeadpieceView, readonly StagePoint[]>> = {
  front: MODEL_BOUNDS,
  back: MODEL_BOUNDS,
  top: MODEL_BOUNDS,
};

function rectCenter(rect: Rect): Point2 {
  return { x: (rect.x1 + rect.x2) / 2, y: (rect.y1 + rect.y2) / 2 };
}

function componentSeed(
  ref: string,
  text: string,
  views: readonly HeadpieceView[],
  dx: number,
  dy: number,
  tone: LabelTone = "default",
): LabelSeed | undefined {
  const component: HeadpieceComponent | undefined = HEADPIECE_COMPONENTS_BY_REF.get(ref);
  if (component === undefined) {
    return undefined;
  }
  const solidZ: number = (component.height.min + component.height.max) / 2;
  return {
    key: `${ref}:${text}`,
    text,
    views,
    anchor: toStagePoint(component.origin.x, component.origin.y, solidZ),
    dx,
    dy,
    tone,
  };
}

function pointSeed(
  key: string,
  text: string,
  views: readonly HeadpieceView[],
  layoutX: number,
  layoutY: number,
  solidZ: number,
  dx: number,
  dy: number,
  tone: LabelTone = "default",
): LabelSeed {
  return { key, text, views, anchor: toStagePoint(layoutX, layoutY, solidZ), dx, dy, tone };
}

function stageSeed(
  key: string,
  text: string,
  views: readonly HeadpieceView[],
  anchor: StagePoint,
  dx: number,
  dy: number,
  tone: LabelTone = "default",
): LabelSeed {
  return { key, text, views, anchor, dx, dy, tone };
}

function definedSeeds(seeds: readonly (LabelSeed | undefined)[]): readonly LabelSeed[] {
  return seeds.filter((seed: LabelSeed | undefined): seed is LabelSeed => seed !== undefined);
}

const KEEPOUT_ZONE: HeadpieceZone | undefined = HEADPIECE_ZONES.find(
  (zone: HeadpieceZone): boolean => zone.id === "antenna_keepout",
);
const CAMERA_MOUNT_ZONE: HeadpieceZone | undefined = HEADPIECE_ZONES.find(
  (zone: HeadpieceZone): boolean => zone.id === "camera_mount",
);
const KEEPOUT_CENTER: Point2 =
  KEEPOUT_ZONE === undefined ? { x: 41.75, y: 24 } : rectCenter(KEEPOUT_ZONE.rect);
const CAMERA_MOUNT_CENTER: Point2 =
  CAMERA_MOUNT_ZONE === undefined ? { x: 20, y: 24 } : rectCenter(CAMERA_MOUNT_ZONE.rect);

const CAMERA_APERTURE: { readonly center: Point2; readonly diameter: number } = {
  center: HEADPIECE_CASING.cameraAperture.center,
  diameter: HEADPIECE_CASING.cameraAperture.diameter,
};

/** Desktop-only labels, tied to the same layout geometry as the model. */
const LABEL_SEEDS: readonly LabelSeed[] = definedSeeds([
  pointSeed(
    "shell-front",
    "Case_Front · 102 × 54 mm",
    FRONT_VIEWS,
    18,
    -3,
    16.1,
    0,
    -10,
  ),
  stageSeed(
    "shell-back",
    "Case_Back · 102 × 54 mm",
    ["back"],
    toStagePoint(18, 51, 0),
    0,
    -10,
  ),
  pointSeed("thickness-front", "30.1 mm thick", FRONT_VIEWS, 92, -3, 16.1, 0, -10),
  stageSeed("thickness-back", "30.1 mm thick", ["back"], toStagePoint(92, 51, 0), 0, -10),
  pointSeed("board-size-front", "96 × 48 mm", FRONT_VIEWS, 48, 0, 1.7, 0, 10),
  pointSeed("board-size-back", "96 × 48 mm", ["back"], 48, 48, 1.7, 0, 10),
  pointSeed("keeper", "strap keeper", ALL_VIEWS, -8, 7, 4, 0, 0),
  pointSeed("slot", "22 × 4 mm slot", ALL_VIEWS, 101, 7, 4, 0, 0),
  pointSeed(
    "camera-mount",
    "front · camera mount",
    ALL_VIEWS,
    CAMERA_MOUNT_CENTER.x,
    CAMERA_MOUNT_CENTER.y,
    1.65,
    0,
    -14,
    "front",
  ),
  pointSeed(
    "aperture",
    "Ø26 lens aperture",
    ALL_VIEWS,
    CAMERA_APERTURE.center.x,
    CAMERA_APERTURE.center.y,
    HEADPIECE_CASING.cameraAperture.z.max,
    0,
    -18,
    "front",
  ),
  pointSeed(
    "cam1",
    "CAM1 · OV9281",
    FRONT_VIEWS,
    HEADPIECE_CAMERA.origin.x,
    HEADPIECE_CAMERA.origin.y,
    6.4,
    0,
    16,
  ),
  pointSeed(
    "cam1-back",
    "CAM1 · front",
    ["back"],
    HEADPIECE_CAMERA.origin.x,
    HEADPIECE_CAMERA.origin.y,
    6.4,
    0,
    16,
  ),
  pointSeed(
    "cam-holes",
    "H5–H8 · M2 · 4 mm standoffs",
    FRONT_VIEWS,
    HEADPIECE_CAMERA.origin.x,
    HEADPIECE_CAMERA.outline.y2,
    5.6,
    0,
    14,
  ),
  pointSeed(
    "cam-holes-back",
    "H5–H8 · M2 screws",
    ["back"],
    HEADPIECE_CAMERA.origin.x,
    HEADPIECE_CAMERA.outline.y2,
    5.6,
    0,
    14,
  ),
  pointSeed("u1-front", "U1 ESP32 · back", FRONT_VIEWS, 66, 24, -5.5, 0, -16),
  pointSeed("u1-back", "U1 ESP32 DevKit V1", ["back"], 66, 24, -5.5, 0, -6),
  pointSeed("u1-back-pin", "back · 30-pin", ["back"], 66, 24, -5.5, 0, 8),
  componentSeed("U2", "U2 MPU6050", ALL_VIEWS, 0, -2),
  componentSeed("U3", "U3 HMC5883L", ALL_VIEWS, 0, 2),
  componentSeed("C1", "C1", FRONT_VIEWS, -12, 0),
  componentSeed("C2", "C2", FRONT_VIEWS, -10, 0),
  componentSeed("C3", "C3", FRONT_VIEWS, -10, 0),
  componentSeed("R1", "R1 DNP", FRONT_VIEWS, 18, -6),
  componentSeed("R2", "R2 DNP", FRONT_VIEWS, 18, 6),
  pointSeed(
    "keepout",
    "antenna keep-out",
    ALL_VIEWS,
    KEEPOUT_CENTER.x,
    KEEPOUT_CENTER.y,
    1.63,
    -12,
    26,
    "tof",
  ),
  ...HEADPIECE_MOUNTING_HOLES.flatMap((hole, index: number): LabelSeed[] => {
    const offsets: readonly (readonly [number, number])[] = [
      [8, 8],
      [-8, 8],
      [8, -8],
      [-8, -8],
    ];
    const offset: readonly [number, number] = offsets[index % offsets.length] ?? [0, 0];
    return [
      pointSeed(
        `mount-${hole.ref}`,
        hole.ref,
        ALL_VIEWS,
        hole.origin.x,
        hole.origin.y,
        1.7,
        offset[0],
        offset[1],
      ),
    ];
  }),
  pointSeed(
    "cam-usb",
    "camera USB → host",
    ALL_VIEWS,
    -10,
    24,
    HEADPIECE_CAMERA_CABLE.centerZ,
    -24,
    0,
    "front",
  ),
  pointSeed(
    "esp-usb",
    "ESP32 USB → host",
    ALL_VIEWS,
    104,
    24,
    HEADPIECE_ESP32_CABLE.centerZ,
    24,
    0,
    "tof",
  ),
  stageSeed(
    "note-front",
    "no electrical link (CAM1, U1) · two direct USB links, no hub · strap not included",
    FRONT_VIEWS,
    toStagePoint(48, 51, 0),
    0,
    26,
  ),
  stageSeed(
    "note-back",
    "no electrical link (CAM1, U1) · two direct USB links, no hub · strap not included",
    ["back"],
    toStagePoint(48, -3, 0),
    0,
    -26,
  ),
]);

function labelsForView(view: HeadpieceView): readonly StageLabelSpec[] {
  const labels: StageLabelSpec[] = [];
  for (const seed of LABEL_SEEDS) {
    if (seed.views.includes(view)) {
      labels.push({
        key: `${view}:${seed.key}`,
        text: seed.text,
        anchor: seed.anchor,
        dx: seed.dx,
        dy: seed.dy,
        tone: seed.tone,
      });
    }
  }
  return labels;
}

function toneClass(tone: LabelTone): string | undefined {
  switch (tone) {
    case "tof":
      return style.tof;
    case "front":
      return style.front;
    case "default":
      return undefined;
  }
}

/** Candidate pixel nudges tried in order when a label would collide or leave the safe area. */
const LABEL_NUDGES: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, -14],
  [0, 14],
  [0, -28],
  [0, 28],
  [16, 0],
  [-16, 0],
  [16, -14],
  [-16, -14],
  [16, 14],
  [-16, 14],
];

function rectsOverlap(a: LabelRect, b: LabelRect, gap: number): boolean {
  return (
    a.left < b.right + gap &&
    a.right + gap > b.left &&
    a.top < b.bottom + gap &&
    a.bottom + gap > b.top
  );
}

function readPalette(): StagePalette {
  const root: CSSStyleDeclaration = getComputedStyle(document.documentElement);
  const token = (name: string): string => root.getPropertyValue(name).trim();
  return {
    board: token("--stage-board"),
    boardEdge: token("--stage-board-edge"),
    background: token("--stage-bg"),
    panel: token("--stage-panel"),
    module: token("--stage-module"),
    border: token("--stage-border"),
    line: token("--stage-line"),
    grid: token("--stage-grid"),
    tof: token("--stage-tof"),
    tofZone: token("--stage-tof-zone"),
    front: token("--stage-front"),
    frontZone: token("--stage-front-zone"),
    muted: token("--stage-muted"),
    text: token("--stage-text"),
  };
}

function toVector(three: ThreeModule, point: StagePoint): Vector3 {
  return new three.Vector3(point.x, point.y, point.z);
}

function fitCameraView(
  camera: PerspectiveCamera,
  view: HeadpieceView,
  aspect: number,
): void {
  const orientation: ViewOrientation = VIEW_ORIENTATIONS[view];
  const direction: StageDirection = normalizeDirection(orientation.direction);
  const right: StageDirection = normalizeDirection(crossDirection(orientation.up, direction));
  const up: StageDirection = crossDirection(direction, right);
  const points: readonly StagePoint[] = VIEW_BOUNDS[view];

  let minR: number = Infinity;
  let maxR: number = -Infinity;
  let minU: number = Infinity;
  let maxU: number = -Infinity;
  let minD: number = Infinity;
  let maxD: number = -Infinity;
  for (const point of points) {
    const r: number = dotPointDirection(point, right);
    const u: number = dotPointDirection(point, up);
    const d: number = dotPointDirection(point, direction);
    minR = Math.min(minR, r);
    maxR = Math.max(maxR, r);
    minU = Math.min(minU, u);
    maxU = Math.max(maxU, u);
    minD = Math.min(minD, d);
    maxD = Math.max(maxD, d);
  }
  const midR: number = (minR + maxR) / 2;
  const midU: number = (minU + maxU) / 2;
  const midD: number = (minD + maxD) / 2;
  const target: StagePoint = {
    x: right.x * midR + up.x * midU + direction.x * midD,
    y: right.y * midR + up.y * midU + direction.y * midD,
    z: right.z * midR + up.z * midU + direction.z * midD,
  };

  const tanHalfFov: number = Math.tan((CAMERA_FOV * Math.PI) / 360);
  const limitX: number = VIEW_FIT_MARGIN * tanHalfFov * aspect;
  const limitY: number = VIEW_FIT_MARGIN * tanHalfFov;
  let distance: number = 0;
  for (const point of points) {
    const r: number = Math.abs(dotPointDirection(point, right) - midR);
    const u: number = Math.abs(dotPointDirection(point, up) - midU);
    const d: number = dotPointDirection(point, direction) - midD;
    distance = Math.max(distance, d + r / limitX, d + u / limitY);
  }
  distance = Math.max(distance * 1.02, 10);

  camera.fov = CAMERA_FOV;
  camera.aspect = aspect;
  camera.near = 0.1;
  camera.far = distance * 4 + 200;
  camera.up.set(up.x, up.y, up.z);
  camera.position.set(
    target.x + direction.x * distance,
    target.y + direction.y * distance,
    target.z + direction.z * distance,
  );
  camera.lookAt(target.x, target.y, target.z);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

/**
 * Builds the headpiece scene on its own canvas from the canonical layout and
 * provisional casing record. Every geometry and material is tracked for
 * disposal (including partial construction failures); the canvas is appended
 * to the viewport host and removed again on dispose, so a retry gets a fresh
 * WebGL context.
 */
function createHeadpieceScene(
  three: ThreeModule,
  host: HTMLElement,
  summaryId: string,
  onResize: () => void,
  onContextLost: () => void,
): HeadpieceScene {
  const renderer: WebGLRenderer = new three.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  const canvas: HTMLCanvasElement = renderer.domElement;
  const palette: StagePalette = readPalette();
  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  let observer: ResizeObserver | undefined;
  let contextLostHandler: ((event: Event) => void) | undefined;
  let disposed: boolean = false;
  let contextLost: boolean = false;

  const cleanup = (): void => {
    if (disposed) {
      return;
    }
    disposed = true;
    observer?.disconnect();
    observer = undefined;
    if (contextLostHandler !== undefined) {
      canvas.removeEventListener("webglcontextlost", contextLostHandler, false);
      contextLostHandler = undefined;
    }
    for (const geometry of geometries) {
      geometry.dispose();
    }
    for (const material of materials) {
      material.dispose();
    }
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };

  try {
    showSceneCanvas(canvas, host, summaryId);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = three.SRGBColorSpace;

    contextLostHandler = (event: Event): void => {
      event.preventDefault();
      if (disposed || contextLost) {
        return;
      }
      contextLost = true;
      onContextLost();
    };
    canvas.addEventListener("webglcontextlost", contextLostHandler, false);

    const scene: ThreeScene = new three.Scene();
    const camera: PerspectiveCamera = new three.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 2000);
    const sideRegistrations: SideRegistration[] = [];

    const hemisphere: HemisphereLight = new three.HemisphereLight(
      new three.Color(palette.text),
      new three.Color(palette.module),
      1.5,
    );
    const keyLight: DirectionalLight = new three.DirectionalLight(
      new three.Color(palette.text),
      2.1,
    );
    keyLight.position.set(80, 130, 90);
    const fillLight: DirectionalLight = new three.DirectionalLight(
      new three.Color(palette.muted),
      1.1,
    );
    fillLight.position.set(-90, -80, -70);
    scene.add(hemisphere, keyLight, fillLight);

    // Shared materials. Each instance is tracked once for disposal.
    const boardMaterial: MeshStandardMaterial = new three.MeshStandardMaterial({
      color: new three.Color(palette.board),
      roughness: 0.82,
      metalness: 0.08,
    });
    materials.push(boardMaterial);
    const boardEdgeMaterial: LineBasicMaterial = new three.LineBasicMaterial({
      color: new three.Color(palette.boardEdge),
      transparent: true,
      opacity: 0.9,
    });
    materials.push(boardEdgeMaterial);
    const moduleMaterial: MeshStandardMaterial = new three.MeshStandardMaterial({
      color: new three.Color(palette.module),
      roughness: 0.7,
      metalness: 0.12,
    });
    materials.push(moduleMaterial);
    const moduleEdgeMaterial: LineBasicMaterial = new three.LineBasicMaterial({
      color: new three.Color(palette.border),
      transparent: true,
      opacity: 0.9,
    });
    materials.push(moduleEdgeMaterial);
    const passiveMaterial: MeshStandardMaterial = new three.MeshStandardMaterial({
      color: new three.Color(palette.boardEdge),
      roughness: 0.6,
      metalness: 0.25,
    });
    materials.push(passiveMaterial);
    const passiveEdgeMaterial: LineBasicMaterial = new three.LineBasicMaterial({
      color: new three.Color(palette.border),
      transparent: true,
      opacity: 0.85,
    });
    materials.push(passiveEdgeMaterial);
    const tofMaterial: MeshStandardMaterial = new three.MeshStandardMaterial({
      color: new three.Color(palette.tof),
      roughness: 0.45,
      metalness: 0.25,
    });
    materials.push(tofMaterial);
    const tofEdgeMaterial: LineBasicMaterial = new three.LineBasicMaterial({
      color: new three.Color(palette.tof),
      transparent: true,
      opacity: 0.9,
    });
    materials.push(tofEdgeMaterial);
    const frontMaterial: MeshStandardMaterial = new three.MeshStandardMaterial({
      color: new three.Color(palette.front),
      roughness: 0.4,
      metalness: 0.22,
    });
    materials.push(frontMaterial);
    const frontEdgeMaterial: LineBasicMaterial = new three.LineBasicMaterial({
      color: new three.Color(palette.front),
      transparent: true,
      opacity: 0.95,
    });
    materials.push(frontEdgeMaterial);
    const fastenerMaterial: MeshStandardMaterial = new three.MeshStandardMaterial({
      color: new three.Color(palette.boardEdge),
      roughness: 0.45,
      metalness: 0.6,
    });
    materials.push(fastenerMaterial);
    const ghostEdgeMaterial: LineDashedMaterial = new three.LineDashedMaterial({
      color: new three.Color(palette.muted),
      dashSize: 2.4,
      gapSize: 1.8,
      transparent: true,
      opacity: 0.7,
      depthTest: false,
      depthWrite: false,
    });
    materials.push(ghostEdgeMaterial);

    /** Adds a box for a layout rectangle and height range, plus its outline. */
    function addBox(
      rect: Rect,
      height: HeightRange,
      material: Material,
      edgeMaterial: Material,
      parent: Group,
    ): { readonly mesh: Mesh; readonly edges: LineSegments } {
      const center: StagePoint = toStagePoint(
        rectCenter(rect).x,
        rectCenter(rect).y,
        (height.min + height.max) / 2,
      );
      const geometry: BoxGeometry = new three.BoxGeometry(
        rect.x2 - rect.x1,
        height.max - height.min,
        rect.y2 - rect.y1,
      );
      geometries.push(geometry);
      const mesh: Mesh = new three.Mesh(geometry, material);
      mesh.position.set(center.x, center.y, center.z);
      const edgeGeometry: EdgesGeometry = new three.EdgesGeometry(geometry);
      geometries.push(edgeGeometry);
      const edges: LineSegments = new three.LineSegments(edgeGeometry, edgeMaterial);
      mesh.add(edges);
      parent.add(mesh);
      return { mesh, edges };
    }

    /** Adds a box from a casing volume in the stage frame. */
    function addCasingBox(
      box: CasingBox,
      material: Material,
      edgeMaterial: Material,
      parent: Group,
      dashedEdges: boolean,
    ): { readonly mesh: Mesh; readonly edges: LineSegments } {
      const bounds: CasingStageBounds = casingStageBounds(box);
      const geometry: BoxGeometry = new three.BoxGeometry(
        bounds.x.max - bounds.x.min,
        bounds.y.max - bounds.y.min,
        bounds.z.max - bounds.z.min,
      );
      geometries.push(geometry);
      const mesh: Mesh = new three.Mesh(geometry, material);
      mesh.position.set(
        (bounds.x.min + bounds.x.max) / 2,
        (bounds.y.min + bounds.y.max) / 2,
        (bounds.z.min + bounds.z.max) / 2,
      );
      const edgeGeometry: EdgesGeometry = new three.EdgesGeometry(geometry);
      geometries.push(edgeGeometry);
      const edges: LineSegments = new three.LineSegments(edgeGeometry, edgeMaterial);
      if (dashedEdges) {
        edges.computeLineDistances();
      }
      mesh.add(edges);
      parent.add(mesh);
      return { mesh, edges };
    }

    /** Adds only the outline of a casing volume in the stage frame. */
    function addCasingEdges(
      bounds: CasingStageBounds,
      material: Material,
      parent: Group,
      dashed: boolean,
    ): LineSegments {
      const geometry: BoxGeometry = new three.BoxGeometry(
        bounds.x.max - bounds.x.min,
        bounds.y.max - bounds.y.min,
        bounds.z.max - bounds.z.min,
      );
      geometries.push(geometry);
      const edgeGeometry: EdgesGeometry = new three.EdgesGeometry(geometry);
      geometries.push(edgeGeometry);
      const edges: LineSegments = new three.LineSegments(edgeGeometry, material);
      edges.position.set(
        (bounds.x.min + bounds.x.max) / 2,
        (bounds.y.min + bounds.y.max) / 2,
        (bounds.z.min + bounds.z.max) / 2,
      );
      if (dashed) {
        edges.computeLineDistances();
      }
      parent.add(edges);
      return edges;
    }

    /** A vertical Y-axis cylinder at a layout point, spanning a stage Y range. */
    function addVerticalCylinder(
      layoutX: number,
      layoutY: number,
      yMin: number,
      yMax: number,
      radius: number,
      radialSegments: number,
      material: Material,
      parent: Group,
      openEnded: boolean = false,
    ): { readonly mesh: Mesh; readonly geometry: CylinderGeometry } {
      const geometry: CylinderGeometry = new three.CylinderGeometry(
        radius,
        radius,
        yMax - yMin,
        radialSegments,
        1,
        openEnded,
      );
      geometries.push(geometry);
      const mesh: Mesh = new three.Mesh(geometry, material);
      const center: StagePoint = toStagePoint(layoutX, layoutY, (yMin + yMax) / 2);
      mesh.position.set(center.x, center.y, center.z);
      parent.add(mesh);
      return { mesh, geometry };
    }

    /** A dashed rectangle on the board plane, used for zones and ghosts. */
    function addDashedRect(
      rect: Rect,
      solidZ: number,
      color: string,
      opacity: number,
      parent: Group,
    ): Line {
      const corners: readonly StagePoint[] = [
        toStagePoint(rect.x1, rect.y1, solidZ),
        toStagePoint(rect.x2, rect.y1, solidZ),
        toStagePoint(rect.x2, rect.y2, solidZ),
        toStagePoint(rect.x1, rect.y2, solidZ),
        toStagePoint(rect.x1, rect.y1, solidZ),
      ];
      const points: Vector3[] = corners.map((corner: StagePoint): Vector3 =>
        toVector(three, corner),
      );
      const geometry: BufferGeometry = new three.BufferGeometry().setFromPoints(points);
      geometries.push(geometry);
      const material: LineDashedMaterial = new three.LineDashedMaterial({
        color: new three.Color(color),
        dashSize: 3,
        gapSize: 2.4,
        transparent: true,
        opacity,
      });
      materials.push(material);
      const line: Line = new three.Line(geometry, material);
      line.computeLineDistances();
      parent.add(line);
      return line;
    }

    /** A flat filled rectangle on the board plane, facing `up` (+Y when true). */
    function addZoneFill(
      rect: Rect,
      solidZ: number,
      color: string,
      opacity: number,
      up: boolean,
      parent: Group,
    ): Mesh {
      const geometry: PlaneGeometry = new three.PlaneGeometry(rect.x2 - rect.x1, rect.y2 - rect.y1);
      geometries.push(geometry);
      const material: MeshBasicMaterial = new three.MeshBasicMaterial({
        color: new three.Color(color),
        transparent: true,
        opacity,
        side: three.DoubleSide,
        depthWrite: false,
      });
      materials.push(material);
      const mesh: Mesh = new three.Mesh(geometry, material);
      const center: StagePoint = toStagePoint(rectCenter(rect).x, rectCenter(rect).y, solidZ);
      mesh.position.set(center.x, center.y, center.z);
      mesh.rotation.x = up ? -Math.PI / 2 : Math.PI / 2;
      parent.add(mesh);
      return mesh;
    }

    /** Registers a side-specific part so its hidden-side ghost edges toggle with the view. */
    function registerSideMesh(
      mesh: Mesh,
      solidEdges: readonly LineSegments[],
      side: HeadpieceSide,
      parent: Group,
    ): void {
      const ghostGeometry: EdgesGeometry = new three.EdgesGeometry(mesh.geometry);
      geometries.push(ghostGeometry);
      const ghost: LineSegments = new three.LineSegments(ghostGeometry, ghostEdgeMaterial);
      ghost.position.copy(mesh.position);
      ghost.quaternion.copy(mesh.quaternion);
      ghost.scale.copy(mesh.scale);
      ghost.computeLineDistances();
      ghost.renderOrder = 10;
      ghost.visible = false;
      parent.add(ghost);
      sideRegistrations.push({
        side,
        solid: mesh,
        solidEdges,
        ghostEdges: [ghost],
      });
    }

    const modelGroup: Group = new three.Group();
    scene.add(modelGroup);

    // Carrier board: 96 x 48 x 1.6 mm, front face at +Y, stage Z = layout y - 24.
    const boardGeometry: BoxGeometry = new three.BoxGeometry(
      HEADPIECE_BOARD.width,
      HEADPIECE_BOARD.thickness,
      HEADPIECE_BOARD.height,
    );
    geometries.push(boardGeometry);
    const board: Mesh = new three.Mesh(boardGeometry, boardMaterial);
    board.position.y = HEADPIECE_BOARD.thickness / 2;
    const boardEdgeGeometry: EdgesGeometry = new three.EdgesGeometry(boardGeometry);
    geometries.push(boardEdgeGeometry);
    board.add(new three.LineSegments(boardEdgeGeometry, boardEdgeMaterial));
    scene.add(board);

    // Fitted layout components. R1/R2 are present as model parts with their
    // DNP flag kept in the data, readout and labels (R1 DNP / R2 DNP).
    for (const component of HEADPIECE_COMPONENTS) {
      const isPassive: boolean = component.ref.startsWith("C") || component.ref.startsWith("R");
      const material: Material = isPassive ? passiveMaterial : moduleMaterial;
      const edgeMaterial: Material =
        component.side === "back"
          ? tofEdgeMaterial
          : isPassive
            ? passiveEdgeMaterial
            : moduleEdgeMaterial;
      const box: { readonly mesh: Mesh; readonly edges: LineSegments } = addBox(
        component.body,
        component.height,
        material,
        edgeMaterial,
        modelGroup,
      );
      registerSideMesh(box.mesh, [box.edges], component.side, modelGroup);
    }

    // U1's USB connector shell on the back-side +x board edge.
    const u1Usb: { readonly mesh: Mesh; readonly edges: LineSegments } = addBox(
      HEADPIECE_U1_USB.rect,
      HEADPIECE_U1_USB.height,
      fastenerMaterial,
      tofEdgeMaterial,
      modelGroup,
    );
    registerSideMesh(u1Usb.mesh, [u1Usb.edges], "back", modelGroup);

    // CAM1: 25 x 25 mm OV9281 board, Ø10 lens, USB-C connector and 4.0 mm
    // standoffs on the front face (front-left, mechanically mounted only).
    const cameraBoard: { readonly mesh: Mesh; readonly edges: LineSegments } = addBox(
      HEADPIECE_CAMERA.board.rect,
      HEADPIECE_CAMERA.board.height,
      moduleMaterial,
      frontEdgeMaterial,
      modelGroup,
    );
    registerSideMesh(cameraBoard.mesh, [cameraBoard.edges], "front", modelGroup);

    const lens: { readonly mesh: Mesh; readonly geometry: CylinderGeometry } = addVerticalCylinder(
      HEADPIECE_CAMERA.lens.center.x,
      HEADPIECE_CAMERA.lens.center.y,
      HEADPIECE_CAMERA.lens.height.min,
      HEADPIECE_CAMERA.lens.height.max,
      HEADPIECE_CAMERA.lens.diameter / 2,
      28,
      tofMaterial,
      modelGroup,
    );
    registerSideMesh(lens.mesh, [], "front", modelGroup);

    const cameraUsb: { readonly mesh: Mesh; readonly edges: LineSegments } = addBox(
      HEADPIECE_CAMERA.usbConnector.rect,
      HEADPIECE_CAMERA.usbConnector.height,
      fastenerMaterial,
      frontEdgeMaterial,
      modelGroup,
    );
    registerSideMesh(cameraUsb.mesh, [cameraUsb.edges], "front", modelGroup);

    for (const standoff of HEADPIECE_CAMERA.standoffs) {
      const mesh: { readonly mesh: Mesh; readonly geometry: CylinderGeometry } = addVerticalCylinder(
        standoff.origin.x,
        standoff.origin.y,
        standoff.height.min,
        standoff.height.max,
        standoff.diameter / 2,
        20,
        fastenerMaterial,
        modelGroup,
      );
      registerSideMesh(mesh.mesh, [], "front", modelGroup);
    }

    // Camera screw heads (and their shanks through the board) seen from the back.
    const screwGroup: Group = new three.Group();
    modelGroup.add(screwGroup);
    for (const screw of HEADPIECE_CAMERA.screws) {
      addVerticalCylinder(
        screw.origin.x,
        screw.origin.y,
        screw.headZ.min,
        screw.headZ.max,
        screw.headDiameter / 2,
        20,
        fastenerMaterial,
        screwGroup,
      );
      addVerticalCylinder(
        screw.origin.x,
        screw.origin.y,
        screw.shankZ.min,
        screw.shankZ.max,
        screw.shankDiameter / 2,
        16,
        fastenerMaterial,
        screwGroup,
      );
    }

    // Two direct host cables, drawn separately and never joined: CAM1's own
    // cable exits left through Case_Front; U1's own cable exits right through Case_Back.
    function addCable(cable: HeadpieceCableTail, side: HeadpieceSide, edgeMaterial: Material): void {
      const plug: { readonly mesh: Mesh; readonly edges: LineSegments } = addBox(
        cable.plug.rect,
        cable.plug.height,
        fastenerMaterial,
        edgeMaterial,
        modelGroup,
      );
      registerSideMesh(plug.mesh, [plug.edges], side, modelGroup);

      const plugLayoutY: number = (cable.plug.rect.y1 + cable.plug.rect.y2) / 2;
      const stageXMin: number = cable.x.min - HEADPIECE_BOARD_CENTER.x;
      const stageXMax: number = cable.x.max - HEADPIECE_BOARD_CENTER.x;
      const length: number = stageXMax - stageXMin;
      const geometry: CylinderGeometry = new three.CylinderGeometry(
        cable.diameter / 2,
        cable.diameter / 2,
        length,
        16,
        1,
        false,
      );
      geometries.push(geometry);
      const material: Material = side === "front" ? frontMaterial : tofMaterial;
      const mesh: Mesh = new three.Mesh(geometry, material);
      mesh.rotation.z = -Math.PI / 2;
      mesh.position.set(
        (stageXMin + stageXMax) / 2,
        cable.centerZ,
        plugLayoutY - HEADPIECE_BOARD_CENTER.y,
      );
      modelGroup.add(mesh);
      registerSideMesh(mesh, [], side, modelGroup);
    }
    addCable(HEADPIECE_CAMERA_CABLE, "front", frontEdgeMaterial);
    addCable(HEADPIECE_ESP32_CABLE, "back", tofEdgeMaterial);

    // Zones on the board faces: the camera mechanical mount (front) and the
    // antenna keep-out (both layers, visible in every view).
    const frontZoneGroup: Group = new three.Group();
    const keepoutFrontGroup: Group = new three.Group();
    const keepoutBackGroup: Group = new three.Group();
    scene.add(frontZoneGroup, keepoutFrontGroup, keepoutBackGroup);

    if (CAMERA_MOUNT_ZONE !== undefined) {
      addZoneFill(CAMERA_MOUNT_ZONE.rect, 1.605, palette.frontZone, 0.9, true, frontZoneGroup);
      addDashedRect(CAMERA_MOUNT_ZONE.rect, 1.62, palette.front, 0.6, frontZoneGroup);
    }
    if (KEEPOUT_ZONE !== undefined) {
      addZoneFill(KEEPOUT_ZONE.rect, 1.605, palette.tofZone, 0.85, true, keepoutFrontGroup);
      addDashedRect(KEEPOUT_ZONE.rect, 1.63, palette.tof, 0.65, keepoutFrontGroup);
      addZoneFill(KEEPOUT_ZONE.rect, -0.02, palette.tofZone, 0.85, false, keepoutBackGroup);
      addDashedRect(KEEPOUT_ZONE.rect, -0.04, palette.tof, 0.65, keepoutBackGroup);
    }

    // Casing: the canonical provisional two-shell blockout in ghost fill and
    // dashed outlines at the outer footprint and its inner cavity wall.
    const casingGroup: Group = new three.Group();
    scene.add(casingGroup);
    const casingFillMaterial: MeshBasicMaterial = new three.MeshBasicMaterial({
      color: new three.Color(palette.panel),
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: three.DoubleSide,
    });
    materials.push(casingFillMaterial);
    const casingEdgeMaterial: LineDashedMaterial = new three.LineDashedMaterial({
      color: new three.Color(palette.muted),
      dashSize: 3,
      gapSize: 2.4,
      transparent: true,
      opacity: 0.45,
    });
    materials.push(casingEdgeMaterial);
    const casingInnerMaterial: LineDashedMaterial = new three.LineDashedMaterial({
      color: new three.Color(palette.muted),
      dashSize: 2,
      gapSize: 2.4,
      transparent: true,
      opacity: 0.28,
    });
    materials.push(casingInnerMaterial);
    const casingOutlineMaterial: LineBasicMaterial = new three.LineBasicMaterial({
      color: new three.Color(palette.muted),
      transparent: true,
      opacity: 0.8,
    });
    materials.push(casingOutlineMaterial);

    function addStageBox(bounds: CasingStageBounds): Mesh {
      const geometry: BoxGeometry = new three.BoxGeometry(
        bounds.x.max - bounds.x.min,
        bounds.y.max - bounds.y.min,
        bounds.z.max - bounds.z.min,
      );
      geometries.push(geometry);
      const mesh: Mesh = new three.Mesh(geometry, casingFillMaterial);
      mesh.position.set(
        (bounds.x.min + bounds.x.max) / 2,
        (bounds.y.min + bounds.y.max) / 2,
        (bounds.z.min + bounds.z.max) / 2,
      );
      const edgeGeometry: EdgesGeometry = new three.EdgesGeometry(geometry);
      geometries.push(edgeGeometry);
      const edges: LineSegments = new three.LineSegments(edgeGeometry, casingEdgeMaterial);
      edges.computeLineDistances();
      mesh.add(edges);
      casingGroup.add(mesh);
      return mesh;
    }

    addStageBox(headpieceShellStageBounds("front"));
    addStageBox(headpieceShellStageBounds("back"));
    addCasingEdges(casingStageBounds(HEADPIECE_CASING.innerCavity), casingInnerMaterial, casingGroup, true);

    // Flat ring outline in the stage X-Z plane at the ring's own Y.
    function addRing(
      center: StagePoint,
      radius: number,
      material: Material,
      segments: number,
      parent: Group,
      dashed: boolean = false,
    ): Line {
      const ringPoints: Vector3[] = [];
      for (let step: number = 0; step <= segments; step += 1) {
        const angle: number = (step / segments) * Math.PI * 2;
        ringPoints.push(
          new three.Vector3(
            center.x + Math.cos(angle) * radius,
            center.y,
            center.z + Math.sin(angle) * radius,
          ),
        );
      }
      const geometry: BufferGeometry = new three.BufferGeometry().setFromPoints(ringPoints);
      geometries.push(geometry);
      const ring: Line = new three.Line(geometry, material);
      if (dashed) {
        ring.computeLineDistances();
      }
      parent.add(ring);
      return ring;
    }

    // Front-shell hardware (solid in Front/Top; dashed ghost in Back).
    const frontHardwareGroup: Group = new three.Group();
    const frontHardwareGhostGroup: Group = new three.Group();
    casingGroup.add(frontHardwareGroup, frontHardwareGhostGroup);

    const aperture = HEADPIECE_CASING.cameraAperture;
    const apertureRadius: number = aperture.diameter / 2;
    const apertureCenter: Point2 = aperture.center;
    const apertureMaterial: MeshBasicMaterial = new three.MeshBasicMaterial({
      color: new three.Color(palette.front),
      transparent: true,
      opacity: 0.4,
      side: three.DoubleSide,
      depthWrite: false,
    });
    materials.push(apertureMaterial);
    const apertureGeometry: CylinderGeometry = new three.CylinderGeometry(
      apertureRadius,
      apertureRadius,
      aperture.z.max - aperture.z.min,
      32,
      1,
      true,
    );
    geometries.push(apertureGeometry);
    const apertureTube: Mesh = new three.Mesh(apertureGeometry, apertureMaterial);
    const apertureCenterPoint: StagePoint = toStagePoint(
      apertureCenter.x,
      apertureCenter.y,
      (aperture.z.min + aperture.z.max) / 2,
    );
    apertureTube.position.set(
      apertureCenterPoint.x,
      apertureCenterPoint.y,
      apertureCenterPoint.z,
    );
    frontHardwareGroup.add(apertureTube);
    addRing(
      toStagePoint(apertureCenter.x, apertureCenter.y, aperture.z.min),
      apertureRadius,
      frontEdgeMaterial,
      48,
      frontHardwareGroup,
    );
    addRing(
      toStagePoint(apertureCenter.x, apertureCenter.y, aperture.z.max),
      apertureRadius,
      frontEdgeMaterial,
      48,
      frontHardwareGroup,
    );
    const apertureGhostMaterial: LineDashedMaterial = new three.LineDashedMaterial({
      color: new three.Color(palette.muted),
      dashSize: 2.4,
      gapSize: 2.4,
      transparent: true,
      opacity: 0.5,
    });
    materials.push(apertureGhostMaterial);
    addRing(
      toStagePoint(apertureCenter.x, apertureCenter.y, aperture.z.max),
      apertureRadius,
      apertureGhostMaterial,
      48,
      frontHardwareGhostGroup,
      true,
    );

    /** Rectangular opening outline on one outer casing wall. */
    function addUsbOpeningOutline(
      opening: CasingUsbOpening,
      xFaceLayout: number,
      material: Material,
      parent: Group,
      dashed: boolean,
    ): Line {
      const corners: readonly StagePoint[] = [
        toStagePoint(xFaceLayout, opening.y.min, opening.z.min),
        toStagePoint(xFaceLayout, opening.y.max, opening.z.min),
        toStagePoint(xFaceLayout, opening.y.max, opening.z.max),
        toStagePoint(xFaceLayout, opening.y.min, opening.z.max),
        toStagePoint(xFaceLayout, opening.y.min, opening.z.min),
      ];
      const geometry: BufferGeometry = new three.BufferGeometry().setFromPoints(
        corners.map((corner: StagePoint): Vector3 => toVector(three, corner)),
      );
      geometries.push(geometry);
      const line: Line = new three.Line(geometry, material);
      if (dashed) {
        line.computeLineDistances();
      }
      parent.add(line);
      return line;
    }

    const frontOpeningGhostMaterial: LineDashedMaterial = new three.LineDashedMaterial({
      color: new three.Color(palette.muted),
      dashSize: 2.4,
      gapSize: 2.4,
      transparent: true,
      opacity: 0.5,
    });
    materials.push(frontOpeningGhostMaterial);
    addUsbOpeningOutline(
      HEADPIECE_CASING.cameraUsbOpening,
      HEADPIECE_CASING.cameraUsbOpening.x.min,
      frontEdgeMaterial,
      frontHardwareGroup,
      false,
    );
    addUsbOpeningOutline(
      HEADPIECE_CASING.cameraUsbOpening,
      HEADPIECE_CASING.cameraUsbOpening.x.min,
      frontOpeningGhostMaterial,
      frontHardwareGhostGroup,
      true,
    );

    // Back-shell hardware: ESP32 right USB opening (solid in Back, dashed ghost in Front/Top).
    const backHardwareGroup: Group = new three.Group();
    const backHardwareGhostGroup: Group = new three.Group();
    casingGroup.add(backHardwareGroup, backHardwareGhostGroup);
    const backOpeningGhostMaterial: LineDashedMaterial = new three.LineDashedMaterial({
      color: new three.Color(palette.tof),
      dashSize: 2.4,
      gapSize: 2.4,
      transparent: true,
      opacity: 0.55,
    });
    materials.push(backOpeningGhostMaterial);
    addUsbOpeningOutline(
      HEADPIECE_CASING.esp32UsbOpening,
      HEADPIECE_CASING.esp32UsbOpening.x.max,
      tofEdgeMaterial,
      backHardwareGroup,
      false,
    );
    addUsbOpeningOutline(
      HEADPIECE_CASING.esp32UsbOpening,
      HEADPIECE_CASING.esp32UsbOpening.x.max,
      backOpeningGhostMaterial,
      backHardwareGhostGroup,
      true,
    );

    // Integral Case_Front strap keepers with 22 x 4 mm slots (strap not included).
    const keeperFillMaterial: MeshBasicMaterial = new three.MeshBasicMaterial({
      color: new three.Color(palette.panel),
      transparent: true,
      opacity: 0.85,
    });
    materials.push(keeperFillMaterial);
    const keeperSlotMaterial: MeshBasicMaterial = new three.MeshBasicMaterial({
      color: new three.Color(palette.background),
    });
    materials.push(keeperSlotMaterial);
    const keeperEdgeMaterial: LineDashedMaterial = new three.LineDashedMaterial({
      color: new three.Color(palette.muted),
      dashSize: 2.4,
      gapSize: 1.8,
      transparent: true,
      opacity: 0.9,
    });
    materials.push(keeperEdgeMaterial);
    const keeperGhostMaterial: LineDashedMaterial = new three.LineDashedMaterial({
      color: new three.Color(palette.muted),
      dashSize: 2.4,
      gapSize: 1.8,
      transparent: true,
      opacity: 0.55,
    });
    materials.push(keeperGhostMaterial);
    const keeperSolidGroup: Group = new three.Group();
    const keeperGhostGroup: Group = new three.Group();
    casingGroup.add(keeperSolidGroup, keeperGhostGroup);

    const keeperSides: readonly ("left" | "right")[] = ["left", "right"];
    for (const side of keeperSides) {
      const keeper: CasingStrapKeeper =
        side === "left"
          ? HEADPIECE_CASING.strapKeepers.left
          : HEADPIECE_CASING.strapKeepers.right;
      const boxes: readonly CasingBox[] = [keeper.bar, keeper.topStrut, keeper.bottomStrut];
      for (const box of boxes) {
        addCasingBox(box, keeperFillMaterial, keeperEdgeMaterial, keeperSolidGroup, true);
        addCasingEdges(casingStageBounds(box), keeperGhostMaterial, keeperGhostGroup, true);
      }
      addCasingBox(keeper.opening, keeperSlotMaterial, casingOutlineMaterial, keeperSolidGroup, false);
      addCasingEdges(casingStageBounds(keeper.opening), keeperGhostMaterial, keeperGhostGroup, true);
    }

    // H1-H4 casing bosses, hex bolts/nuts, bolt shanks and board hole plugs.
    const holeMaterial: MeshBasicMaterial = new three.MeshBasicMaterial({
      color: new three.Color(palette.background),
    });
    materials.push(holeMaterial);
    const hexCircumradius: number = HEADPIECE_CASING.fasteners.bolt.acrossFlats / Math.sqrt(3);
    const nutBoreRadius: number = HEADPIECE_CASING.fasteners.nut.boreDiameter / 2 + 0.05;
    const holeGeometry: CylinderGeometry = new three.CylinderGeometry(
      HEADPIECE_CASING.bosses.throughHole / 2,
      HEADPIECE_CASING.bosses.throughHole / 2,
      HEADPIECE_BOARD.thickness + 0.04,
      24,
    );
    geometries.push(holeGeometry);
    const boltHeadGeometry: CylinderGeometry = new three.CylinderGeometry(
      hexCircumradius,
      hexCircumradius,
      HEADPIECE_CASING.fasteners.bolt.headHeight,
      6,
    );
    geometries.push(boltHeadGeometry);
    const nutGeometry: CylinderGeometry = new three.CylinderGeometry(
      hexCircumradius,
      hexCircumradius,
      HEADPIECE_CASING.fasteners.nut.height,
      6,
    );
    geometries.push(nutGeometry);
    const nutBoreGeometry: CylinderGeometry = new three.CylinderGeometry(
      nutBoreRadius,
      nutBoreRadius,
      HEADPIECE_CASING.fasteners.nut.height + 0.08,
      20,
    );
    geometries.push(nutBoreGeometry);

    const boltHeadY: number =
      (HEADPIECE_CASING.fasteners.bolt.headFaceZ.min +
        HEADPIECE_CASING.fasteners.bolt.headFaceZ.max) /
      2;
    const nutY: number =
      (HEADPIECE_CASING.fasteners.nut.faceZ.min + HEADPIECE_CASING.fasteners.nut.faceZ.max) / 2;

    // Integral Ø4.4 mm bosses in both shells (Case_Front z 1.6..14.1,
    // Case_Back z -12..0) and Ø2.5 mm M2.5 bolt shanks across z -14..18.1 at
    // H1-H4. The shanks pass through the hole plugs and nut bores with a
    // smaller radius and sit across views like the hex heads.
    const bossRadius: number = HEADPIECE_CASING.bosses.diameter / 2;
    const frontBossZ: HeightRange = HEADPIECE_CASING.bosses.frontZ;
    const backBossZ: HeightRange = HEADPIECE_CASING.bosses.backZ;
    const bossMaterial: MeshStandardMaterial = new three.MeshStandardMaterial({
      color: new three.Color(palette.panel),
      roughness: 0.78,
      metalness: 0.08,
    });
    materials.push(bossMaterial);
    const bossGhostMaterial: LineDashedMaterial = new three.LineDashedMaterial({
      color: new three.Color(palette.muted),
      dashSize: 2.4,
      gapSize: 1.8,
      transparent: true,
      opacity: 0.55,
    });
    materials.push(bossGhostMaterial);
    const frontBossGeometry: CylinderGeometry = new three.CylinderGeometry(
      bossRadius,
      bossRadius,
      frontBossZ.max - frontBossZ.min,
      24,
    );
    geometries.push(frontBossGeometry);
    const backBossGeometry: CylinderGeometry = new three.CylinderGeometry(
      bossRadius,
      bossRadius,
      backBossZ.max - backBossZ.min,
      24,
    );
    geometries.push(backBossGeometry);
    const frontBossEdgeGeometry: EdgesGeometry = new three.EdgesGeometry(frontBossGeometry, 60);
    geometries.push(frontBossEdgeGeometry);
    const backBossEdgeGeometry: EdgesGeometry = new three.EdgesGeometry(backBossGeometry, 60);
    geometries.push(backBossEdgeGeometry);
    const frontBossY: number = (frontBossZ.min + frontBossZ.max) / 2;
    const backBossY: number = (backBossZ.min + backBossZ.max) / 2;

    const shankRadius: number = HEADPIECE_CASING.fasteners.bolt.shankDiameter / 2;
    const shankZ: HeightRange = HEADPIECE_CASING.fasteners.bolt.shankZ;
    const shankY: number = (shankZ.min + shankZ.max) / 2;
    const shankMaterial: MeshStandardMaterial = new three.MeshStandardMaterial({
      color: new three.Color(palette.line),
      roughness: 0.5,
      metalness: 0.35,
    });
    materials.push(shankMaterial);
    const shankGeometry: CylinderGeometry = new three.CylinderGeometry(
      shankRadius,
      shankRadius,
      shankZ.max - shankZ.min,
      20,
    );
    geometries.push(shankGeometry);
    const shankEdgeGeometry: EdgesGeometry = new three.EdgesGeometry(shankGeometry, 60);
    geometries.push(shankEdgeGeometry);

    for (const hole of HEADPIECE_MOUNTING_HOLES) {
      const center: StagePoint = toStagePoint(hole.origin.x, hole.origin.y, 0);

      // Case_Front bosses are solid in Front/Top and ghosted in Back.
      const frontBoss: Mesh = new three.Mesh(frontBossGeometry, bossMaterial);
      frontBoss.position.set(center.x, frontBossY, center.z);
      frontBoss.add(new three.LineSegments(frontBossEdgeGeometry, casingOutlineMaterial));
      frontHardwareGroup.add(frontBoss);

      const frontBossGhost: LineSegments = new three.LineSegments(
        frontBossEdgeGeometry,
        bossGhostMaterial,
      );
      frontBossGhost.position.set(center.x, frontBossY, center.z);
      frontBossGhost.computeLineDistances();
      frontHardwareGhostGroup.add(frontBossGhost);

      // Case_Back bosses are solid in Back and ghosted in Front/Top.
      const backBoss: Mesh = new three.Mesh(backBossGeometry, bossMaterial);
      backBoss.position.set(center.x, backBossY, center.z);
      backBoss.add(new three.LineSegments(backBossEdgeGeometry, casingOutlineMaterial));
      backHardwareGroup.add(backBoss);

      const backBossGhost: LineSegments = new three.LineSegments(
        backBossEdgeGeometry,
        bossGhostMaterial,
      );
      backBossGhost.position.set(center.x, backBossY, center.z);
      backBossGhost.computeLineDistances();
      backHardwareGhostGroup.add(backBossGhost);

      const holeMesh: Mesh = new three.Mesh(holeGeometry, holeMaterial);
      holeMesh.position.set(center.x, HEADPIECE_BOARD.thickness / 2, center.z);
      casingGroup.add(holeMesh);

      const boltHead: Mesh = new three.Mesh(boltHeadGeometry, fastenerMaterial);
      boltHead.position.set(center.x, boltHeadY, center.z);
      casingGroup.add(boltHead);

      const nut: Mesh = new three.Mesh(nutGeometry, fastenerMaterial);
      nut.position.set(center.x, nutY, center.z);
      frontHardwareGroup.add(nut);

      const nutBore: Mesh = new three.Mesh(nutBoreGeometry, holeMaterial);
      nutBore.position.set(center.x, nutY, center.z);
      frontHardwareGroup.add(nutBore);

      const shank: Mesh = new three.Mesh(shankGeometry, shankMaterial);
      shank.position.set(center.x, shankY, center.z);
      shank.add(new three.LineSegments(shankEdgeGeometry, casingOutlineMaterial));
      casingGroup.add(shank);
    }

    // Camera holes H5-H8 exist on the board/standoff pattern; the standoffs and
    // screw heads are already built above. No extra geometry is invented here.

    const grid: GridHelper = new three.GridHelper(
      280,
      28,
      new three.Color(palette.grid),
      new three.Color(palette.grid),
    );
    grid.position.y = -30;
    grid.material.transparent = true;
    grid.material.opacity = 0.55;
    geometries.push(grid.geometry);
    materials.push(grid.material);
    scene.add(grid);

    let currentView: HeadpieceView = "front";

    const resize = (): void => {
      const width: number = Math.max(host.clientWidth, 1);
      const height: number = Math.max(host.clientHeight, 1);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      fitCameraView(camera, currentView, width / height);
      renderer.render(scene, camera);
      onResize();
    };

    const applyView = (view: HeadpieceView): void => {
      currentView = view;
      const isBack: boolean = view === "back";
      for (const registration of sideRegistrations) {
        const solidVisible: boolean =
          registration.side === "back" ? isBack : !isBack;
        registration.solid.visible = solidVisible;
        for (const edge of registration.solidEdges) {
          edge.visible = solidVisible;
        }
        for (const ghost of registration.ghostEdges) {
          ghost.visible = !solidVisible;
        }
      }
      frontHardwareGroup.visible = !isBack;
      frontHardwareGhostGroup.visible = isBack;
      backHardwareGroup.visible = isBack;
      backHardwareGhostGroup.visible = !isBack;
      keeperSolidGroup.visible = !isBack;
      keeperGhostGroup.visible = isBack;
      frontZoneGroup.visible = !isBack;
      keepoutFrontGroup.visible = !isBack;
      keepoutBackGroup.visible = isBack;
      screwGroup.visible = isBack;
      grid.visible = !isBack;
      canvas.setAttribute("aria-label", `Headpiece model, ${VIEW_LABEL[view]}`);
      resize();
    };

    observer = new ResizeObserver(() => resize());
    observer.observe(host);
    resize();

    return {
      setView(view: HeadpieceView): void {
        if (!disposed) {
          applyView(view);
        }
      },
      setVisible(visible: boolean): void {
        canvas.hidden = !visible;
        if (visible && !disposed) {
          resize();
        }
      },
      project(point: StagePoint): ProjectedPoint {
        if (disposed) {
          return { xPercent: 50, yPercent: 50, visible: false };
        }
        const projected: Vector3 = toVector(three, point).project(camera);
        return {
          xPercent: (projected.x * 0.5 + 0.5) * 100,
          yPercent: (-projected.y * 0.5 + 0.5) * 100,
          visible: projected.z > -1 && projected.z < 1,
        };
      },
      dispose(): void {
        cleanup();
      },
    };
  } catch (error: unknown) {
    cleanup();
    throw error;
  }
}

function showSceneCanvas(canvas: HTMLCanvasElement, host: HTMLElement, descriptionId: string): void {
  const canvasId: string | undefined = style.stageCanvas;
  if (canvasId !== undefined) {
    canvas.id = canvasId;
  }
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-describedby", descriptionId);
  canvas.hidden = true;
  host.prepend(canvas);
}

/** Headpiece stage: dark instrument window with Ready, Loading and Unavailable states. */
export function HeadpieceStage(props: HeadpieceStageProps): JSX.Element {
  let viewport: HTMLDivElement | undefined;
  let stageHeading: HTMLHeadingElement | undefined;
  let retryButton: HTMLButtonElement | undefined;
  let scene: HeadpieceScene | undefined;
  let sceneGeneration: number = 0;
  let lastAttempt: number | undefined;
  let pendingRetryFocus: boolean = false;

  const labels: () => readonly StageLabelSpec[] = createMemo<readonly StageLabelSpec[]>(() =>
    labelsForView(props.view),
  );
  // Latest resolved label list for the current view. The view effect below
  // keeps it current from a tracked read, so imperative callers (resize,
  // state transitions) never read the memo outside a tracking scope.
  let currentLabels: readonly StageLabelSpec[] = [];

  function placeLabels(): void {
    if (scene === undefined || viewport === undefined) {
      return;
    }
    const width: number = viewport.clientWidth;
    const height: number = viewport.clientHeight;
    if (width < 1 || height < 1) {
      return;
    }
    const padX: number = Math.max(8, width * 0.02);
    const padY: number = Math.max(6, height * 0.025);
    const placed: LabelRect[] = [];
    for (const spec of currentLabels) {
      const element: HTMLElement | null =
        viewport.querySelector<HTMLElement>(`[data-label="${spec.key}"]`) ?? null;
      if (element === null) {
        continue;
      }
      const projected: ProjectedPoint = scene.project(spec.anchor);
      if (
        !projected.visible ||
        projected.xPercent < 0 ||
        projected.xPercent > 100 ||
        projected.yPercent < 0 ||
        projected.yPercent > 100
      ) {
        element.hidden = true;
        continue;
      }
      element.hidden = false;
      const labelWidth: number = element.offsetWidth;
      const labelHeight: number = element.offsetHeight;
      if (labelWidth < 1 || labelHeight < 1) {
        element.hidden = true;
        continue;
      }
      const anchorX: number = (projected.xPercent / 100) * width;
      const anchorY: number = (projected.yPercent / 100) * height;
      let chosenDx: number | undefined;
      let chosenDy: number | undefined;
      let chosenRect: LabelRect | undefined;
      for (const nudge of LABEL_NUDGES) {
        const dx: number = spec.dx + nudge[0];
        const dy: number = spec.dy + nudge[1];
        const centerX: number = anchorX + dx;
        const centerY: number = anchorY + dy;
        const rect: LabelRect = {
          left: centerX - labelWidth / 2,
          right: centerX + labelWidth / 2,
          top: centerY - labelHeight / 2,
          bottom: centerY + labelHeight / 2,
        };
        if (
          rect.left < padX ||
          rect.right > width - padX ||
          rect.top < padY ||
          rect.bottom > height - padY
        ) {
          continue;
        }
        if (placed.some((other: LabelRect): boolean => rectsOverlap(rect, other, 4))) {
          continue;
        }
        chosenDx = dx;
        chosenDy = dy;
        chosenRect = rect;
        break;
      }
      if (chosenDx === undefined || chosenDy === undefined || chosenRect === undefined) {
        element.hidden = true;
        continue;
      }
      element.style.setProperty("--label-x", `${projected.xPercent}%`);
      element.style.setProperty("--label-y", `${projected.yPercent}%`);
      element.style.setProperty("--label-dx", `${chosenDx}px`);
      element.style.setProperty("--label-dy", `${chosenDy}px`);
      placed.push(chosenRect);
    }
  }

  function disposeScene(): void {
    sceneGeneration += 1;
    scene?.dispose();
    scene = undefined;
  }

  function startScene(): void {
    const generation: number = ++sceneGeneration;
    const host: HTMLDivElement | undefined = viewport;
    if (host === undefined) {
      props.onUnavailable();
      return;
    }
    const handleContextLost = (): void => {
      if (scene !== undefined && generation === sceneGeneration) {
        scene.setVisible(false);
        props.onUnavailable();
      }
    };
    void import("three")
      .then((three: ThreeModule) => {
        if (generation !== sceneGeneration) {
          return;
        }
        try {
          const created: HeadpieceScene = createHeadpieceScene(
            three,
            host,
            "headpiece-stage-description",
            placeLabels,
            handleContextLost,
          );
          scene = created;
          created.setView(props.view);
          props.onReady();
        } catch {
          props.onUnavailable();
        }
      })
      .catch(() => {
        if (generation === sceneGeneration) {
          props.onUnavailable();
        }
      });
  }

  createEffect(
    () => props.attempt,
    (attempt: number) => {
      if (lastAttempt !== undefined && attempt !== lastAttempt) {
        pendingRetryFocus = true;
      }
      lastAttempt = attempt;
      startScene();
      return () => disposeScene();
    },
  );

  createEffect(
    () => ({ view: props.view, specs: labels() }),
    (current: {
      readonly view: HeadpieceView;
      readonly specs: readonly StageLabelSpec[];
    }): void => {
      currentLabels = current.specs;
      scene?.setView(current.view);
      placeLabels();
    },
  );

  createEffect(
    () => props.state,
    (state: HeadpieceStageState) => {
      scene?.setVisible(state === "ready");
      placeLabels();
      if (pendingRetryFocus && state === "ready") {
        pendingRetryFocus = false;
        queueMicrotask(() => {
          if (props.state === "ready") {
            stageHeading?.focus();
          }
        });
      } else if (pendingRetryFocus && state === "unavailable") {
        pendingRetryFocus = false;
        queueMicrotask(() => {
          if (props.state === "unavailable") {
            retryButton?.focus();
          }
        });
      }
    },
  );

  const caption = (): string => {
    switch (props.state) {
      case "loading":
        return "Starting the 3D view";
      case "unavailable":
        return "Static summary · provisional headpiece layout";
      case "ready":
        return `${VIEW_LABEL[props.view]} · provisional headpiece layout`;
    }
  };

  return (
    <section
      id={style.headpieceStage}
      aria-labelledby={style.stageTitle}
      aria-busy={props.state === "loading" ? "true" : undefined}
    >
      <div id={style.stageBar}>
        <div id={style.stageHeading}>
          <h2
            id={style.stageTitle}
            tabindex={-1}
            ref={(element: HTMLHeadingElement) => {
              stageHeading = element;
            }}
          >
            Headpiece model
          </h2>
          <span id={style.stageBadge}>Provisional</span>
        </div>
        <div id={style.stagePresets} role="group" aria-label="View preset">
          <StagePreset
            pressed={props.view === "front"}
            disabled={props.state !== "ready"}
            onClick={() => props.onView("front")}
          >
            Front
          </StagePreset>
          <StagePreset
            pressed={props.view === "back"}
            disabled={props.state !== "ready"}
            onClick={() => props.onView("back")}
          >
            Back
          </StagePreset>
          <StagePreset
            pressed={props.view === "top"}
            disabled={props.state !== "ready"}
            onClick={() => props.onView("top")}
          >
            Top
          </StagePreset>
          <StagePreset disabled={props.state !== "ready"} onClick={() => props.onReset()}>
            Reset view
          </StagePreset>
        </div>
      </div>
      <figure id={style.stageFigure} aria-describedby="headpiece-stage-summary">
        <div
          ref={(element: HTMLDivElement) => {
            viewport = element;
          }}
          id={style.stageViewport}
          class={props.state === "unavailable" ? style.fallback : undefined}
        >
          <Show when={props.state === "loading"}>
            <div id={style.stageStatus} role="status">
              <div id={style.stageSpinner}>
                <Spinner />
              </div>
              <p id={style.stageStateTitle}>Preparing the headpiece model…</p>
              <p id={style.stageStateBody}>
                The 3D view is starting. The model notes stay available while it loads.
              </p>
              <div id={style.stageSkeleton} aria-hidden="true">
                <span class={style.wide} />
                <span class={style.narrow} />
              </div>
            </div>
          </Show>
          <Show when={props.state === "unavailable"}>
            <div
              id={style.stageFallback}
              role="alert"
              aria-labelledby={style.stageFallbackTitle}
            >
              <h2 id={style.stageFallbackTitle}>3D view unavailable</h2>
              <p id={style.stageFallbackBody}>
                This browser couldn't start the interactive model. The essentials of the
                headpiece layout:
              </p>
              <ul id={style.fallbackFacts}>
                <li>
                  Carrier 96 × 48 × 1.6 mm in a 102 × 54 × 30.1 mm two-shell casing (2 mm walls,
                  provisional); 4× M2.5 hex bolts through H1–H4
                </li>
                <li>
                  Case_Front has a Ø26 mm lens aperture over CAM1, 4× 4.0 mm standoffs through
                  H5–H8, and integral left/right strap keepers with 22 × 4 mm slots for a ~20 mm
                  strap (strap not included)
                </li>
                <li>
                  CAM1 OV9281 camera is front-left and screwed only, with no electrical connection
                  to the ESP32 or carrier; its own USB cable exits left through the Case_Front
                  opening directly to the host
                </li>
                <li>
                  U1 30-pin ESP32 DevKit V1 on the back centre-right; its own USB cable exits right
                  through the Case_Back opening directly to the host; two direct host USB links, no
                  hub
                </li>
                <li>
                  U2 MPU6050 head IMU above U3 HMC5883L magnetometer on the front centre-right;
                  antenna keep-out at U1's -x end; C1–C3, R1/R2 (DNP)
                </li>
              </ul>
              <Button
                variant="secondary"
                buttonRef={(element: HTMLButtonElement) => {
                  retryButton = element;
                }}
                onClick={() => props.onRetry()}
              >
                Try again
              </Button>
            </div>
          </Show>
          <Show when={props.state === "ready"}>
            <div id={style.stageLabels} aria-hidden="true">
              <For each={labels()}>
                {(label: StageLabelSpec) => (
                  <span class={[style.stageLabel, toneClass(label.tone)]} data-label={label.key}>
                    {label.text}
                  </span>
                )}
              </For>
            </div>
          </Show>
        </div>
        <p id="headpiece-stage-description" class={style.stageDescription}>
          {VIEW_DESCRIPTION[props.view]}
        </p>
        <p id="headpiece-stage-summary" class={style.stageSummary}>
          {VIEW_SUMMARY[props.view]}
        </p>
        <footer id={style.stageCaption}>
          <span>{caption()}</span>
        </footer>
      </figure>
    </section>
  );
}
