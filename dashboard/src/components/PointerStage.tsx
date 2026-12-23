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
  BeamStageGeometry,
  CasingStageBounds,
  CasingTofBeamHole,
  CasingUsbOpening,
  HeightRange,
  PointerComponent,
  PointerView,
  Rect,
  StageDirection,
  StagePoint,
} from "../lib/pointer-model";
import {
  POINTER_BOARD,
  POINTER_BUTTON_CAP,
  POINTER_CASING,
  POINTER_CASING_STAGE_BOUNDS,
  POINTER_COMPONENTS,
  POINTER_COMPONENTS_BY_REF,
  POINTER_ERGONOMICS,
  POINTER_MOUNTING_HOLES,
  POINTER_TOF_APERTURE,
  POINTER_USB,
  POINTER_ZONES,
  pointerBeamStageGeometry,
  pointerShellStageBounds,
  toStagePoint,
} from "../lib/pointer-model";
import style from "../styles/components/PointerStage.module.css";

export type PointerStageState = "loading" | "ready" | "unavailable";

export interface PointerStageProps {
  state: PointerStageState;
  view: PointerView;
  /** Incremented by Try again; re-arms renderer setup. */
  attempt: number;
  onView: (view: PointerView) => void;
  onReset: () => void;
  onRetry: () => void;
  onReady: () => void;
  onUnavailable: () => void;
}

const VIEW_LABEL: Record<PointerView, string> = {
  front: "Front view",
  back: "Back view",
  top: "Top view",
};

/** The stage's accessible description per view, equivalent to the design SVG desc. */
const VIEW_DESCRIPTION: Record<PointerView, string> = {
  front:
    "A 160 by 55 millimetre handheld pointer board on a dark stage, shown from the front. The time-of-flight emitter U3 sits on the back face at the far left and is hidden in this view. The thumb button SW1 sits left of the ESP32 controller, with clear board below it for thumb support. Passives C4, R1 and R2 sit in the top-right strip above the ESP32, which is on the front right with USB at the edge. Two sensor breakouts sit front-left: the HMC5883L (GY-271) upper-left and the MPU6050 (GY-521) lower-left, with decoupling caps C1 to C3 beside them. The layout is provisional. A dashed casing outline marks the two bolted shells, four hex bolts and the back-shell ToF hole.",
  back:
    "The same handheld pointer board tilted to show its back face. The time-of-flight emitter U3 (VL53L1X/CJMCU-531) sits at the far left of the back face, and its amber beam cone projects perpendicularly out of the back face along the aperture normal, not sideways along the board. The ESP32, SW1, passives and sensor breakouts on the front side are dashed. The layout is provisional. A dashed casing outline marks the two bolted shells, four hex bolts and the back-shell ToF hole.",
  top:
    "The handheld pointer board seen in plan. The time-of-flight emitter U3 is on the back face at the far left, so the beam projects out of the page and is not drawn. The thumb button SW1 sits left of the ESP32 controller, with clear board below for grip, and passives C4, R1 and R2 sit in the top-right strip above the ESP32. The sensor breakouts are the HMC5883L (GY-271) upper-left and the MPU6050 (GY-521) lower-left, with decoupling caps C1 to C3 beside them. The layout is provisional. A dashed casing outline marks the two bolted shells, four hex bolts and the back-shell ToF hole.",
};

/** Short figure summary, kept beside the readout as the non-3D equivalent. */
const VIEW_SUMMARY: Record<PointerView, string> = {
  front:
    "Handheld pointer model on a dark stage, shown from the front. A 160 by 55 millimetre board. The time-of-flight emitter U3 sits on the back face at the far left, hidden in this view, so no beam is drawn. The thumb button SW1 sits left of the ESP32 controller, with clear board below it for thumb support. Passives C4, R1 and R2 sit in the top-right strip above the ESP32, which is on the front right with USB at the edge. Two sensor breakouts sit front-left: the HMC5883L (GY-271) upper-left and the MPU6050 (GY-521) lower-left, with decoupling caps C1 to C3 beside them. This is a provisional layout, not live hardware data. A dashed casing outline marks the two bolted shells, four hex bolts and the back-shell ToF hole.",
  back:
    "Handheld pointer model on a dark stage, shown from the back at a slight tilt. The time-of-flight emitter U3 (VL53L1X/CJMCU-531) sits at the far left of the back face. Its amber beam cone projects perpendicularly out of the back face, along the aperture normal. The front-side parts, including SW1 left of the ESP32, passives C4, R1 and R2 in the top-right strip, and the HMC5883L and MPU6050 breakouts with decoupling caps C1 to C3, are dashed because they are on the other side. This is a provisional layout, not live hardware data. A dashed casing outline marks the two bolted shells, four hex bolts and the back-shell ToF hole.",
  top:
    "Handheld pointer model on a dark stage, shown in plan. The time-of-flight emitter U3 sits on the back face at the far left, so the beam projects out of the page and is not drawn. The thumb button SW1 sits left of the ESP32 controller, with clear board below for grip, and passives C4, R1 and R2 sit in the top-right strip above the ESP32. The sensor breakouts are the HMC5883L (GY-271) upper-left and the MPU6050 (GY-521) lower-left, with decoupling caps C1 to C3 beside them. This is a provisional layout, not live hardware data. A dashed casing outline marks the two bolted shells, four hex bolts and the back-shell ToF hole.",
};

type LabelTone = "default" | "tof" | "front" | "beam";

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
  readonly views: readonly PointerView[];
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

interface PointerScene {
  setView(view: PointerView): void;
  setVisible(visible: boolean): void;
  project(point: StagePoint): ProjectedPoint;
  dispose(): void;
}

interface SidePart {
  readonly solid: Mesh;
  readonly solidEdges: LineSegments;
  readonly ghostEdges: LineSegments;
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
  readonly beam: string;
  readonly tof: string;
  readonly tofZone: string;
  readonly front: string;
  readonly frontZone: string;
  readonly muted: string;
  readonly text: string;
}

type ThreeModule = typeof import("three");

const POINTER_BEAM: BeamStageGeometry = pointerBeamStageGeometry();

/**
 * Camera orientations per view. Target and distance are fitted to the board
 * and, in Back, the visible beam cone, so the model fits every viewport aspect
 * with a clear margin.
 */
const VIEW_ORIENTATIONS: Record<PointerView, ViewOrientation> = {
  // Front: raised from +Z, looking at the front face (+Y) with page top at -Z.
  front: { direction: { x: 0, y: 0.91, z: 0.416 }, up: { x: 0, y: 1, z: 0 } },
  // Back: slightly off-axis back-face view from below, keeping +X screen-right
  // so U3 stays far left; the back-normal beam projects upward from the aperture.
  back: { direction: { x: 0.08, y: -0.86, z: -0.5 }, up: { x: 0, y: 0, z: 1 } },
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

function pushBeamPoints(points: StagePoint[], beam: BeamStageGeometry): void {
  const direction: StageDirection = normalizeDirection(beam.direction);
  const helper: StageDirection =
    Math.abs(direction.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const axisU: StageDirection = normalizeDirection(crossDirection(direction, helper));
  const axisV: StageDirection = crossDirection(direction, axisU);
  for (const fraction of [0, 1]) {
    const radius: number =
      beam.startRadius + (beam.endRadius - beam.startRadius) * fraction;
    const center: StagePoint = {
      x: beam.start.x + (beam.end.x - beam.start.x) * fraction,
      y: beam.start.y + (beam.end.y - beam.start.y) * fraction,
      z: beam.start.z + (beam.end.z - beam.start.z) * fraction,
    };
    for (let step: number = 0; step < 8; step += 1) {
      const angle: number = (step / 8) * Math.PI * 2;
      const offsetU: number = Math.cos(angle) * radius;
      const offsetV: number = Math.sin(angle) * radius;
      points.push({
        x: center.x + axisU.x * offsetU + axisV.x * offsetV,
        y: center.y + axisU.y * offsetU + axisV.y * offsetV,
        z: center.z + axisU.z * offsetU + axisV.z * offsetV,
      });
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

/** World-space bounds used to fit each camera view with a clear margin. */
function modelBoundsPoints(includeBeam: boolean): readonly StagePoint[] {
  const points: StagePoint[] = [];
  pushBoxPoints(points, POINTER_BOARD.outline, { min: 0, max: POINTER_BOARD.thickness });
  pushStageBoundsPoints(points, POINTER_CASING_STAGE_BOUNDS);
  for (const component of POINTER_COMPONENTS) {
    pushBoxPoints(points, component.courtyard, component.height);
  }
  for (const feature of [POINTER_USB, POINTER_BUTTON_CAP, POINTER_TOF_APERTURE]) {
    pushBoxPoints(points, feature.rect, feature.height);
  }
  if (includeBeam) {
    pushBeamPoints(points, POINTER_BEAM);
  }
  return points;
}

const VIEW_BOUNDS: Readonly<Record<PointerView, readonly StagePoint[]>> = {
  front: modelBoundsPoints(false),
  back: modelBoundsPoints(true),
  top: modelBoundsPoints(false),
};

function rectCenter(rect: Rect): { readonly x: number; readonly y: number } {
  return { x: (rect.x1 + rect.x2) / 2, y: (rect.y1 + rect.y2) / 2 };
}

function componentSeed(
  ref: string,
  text: string,
  views: readonly PointerView[],
  solidZ: number,
  dx: number,
  dy: number,
  tone: LabelTone = "default",
): LabelSeed | undefined {
  const component: PointerComponent | undefined = POINTER_COMPONENTS_BY_REF.get(ref);
  if (component === undefined) {
    return undefined;
  }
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
  views: readonly PointerView[],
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
  views: readonly PointerView[],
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

const USB_CENTER: { readonly x: number; readonly y: number } = rectCenter(POINTER_USB.rect);
const BEAM_MID_POINT: StagePoint = {
  x: POINTER_BEAM.start.x + (POINTER_BEAM.end.x - POINTER_BEAM.start.x) * 0.55,
  y: POINTER_BEAM.start.y + (POINTER_BEAM.end.y - POINTER_BEAM.start.y) * 0.55,
  z: POINTER_BEAM.start.z + (POINTER_BEAM.end.z - POINTER_BEAM.start.z) * 0.55,
};
const BEAM_OUT_POINT: StagePoint = {
  x: POINTER_BEAM.start.x + (POINTER_BEAM.end.x - POINTER_BEAM.start.x) * 0.94,
  y: POINTER_BEAM.start.y + (POINTER_BEAM.end.y - POINTER_BEAM.start.y) * 0.94,
  z: POINTER_BEAM.start.z + (POINTER_BEAM.end.z - POINTER_BEAM.start.z) * 0.94,
};

/** Desktop-only labels, tied to the same layout geometry as the model. */
const LABEL_SEEDS: readonly LabelSeed[] = definedSeeds([
  pointSeed("dimension-width", "160 mm", ["front", "top"], 80, 60, 1.7, 0, 10),
  pointSeed("dimension-width-back", "160 mm", ["back"], 80, -5, 1.7, 0, 8),
  pointSeed("dimension-height", "55 mm", ["front", "back", "top"], 160, 27.5, 1.7, 16, -18),
  pointSeed("zone-front", "Front side", ["front"], 44, 4, 1.7, 0, -12, "front"),
  pointSeed("zone-tof-front", "ToF · back side", ["front", "top"], 23, 18, 1.7, 0, -10, "tof"),
  pointSeed("grip", "grip area", ["front", "top"], 140, 48, 1.7, 0, 12),
  // In Back the board is seen from below, so the grip sits at the displayed bottom edge.
  pointSeed("grip-back", "grip area", ["back"], 140, 24, 1.7, 0, -10),
  pointSeed(
    "usb",
    "USB",
    ["front"],
    USB_CENTER.x,
    USB_CENTER.y,
    POINTER_USB.height.max,
    -4,
    -14,
  ),
  componentSeed("U1", "ESP32 DevKit V1", ["front"], 1.8, 0, 0),
  componentSeed("U1", "ESP32 · front", ["back"], 1.8, 0, 0),
  componentSeed("U1", "ESP32", ["top"], 1.8, 0, 0),
  componentSeed("SW1", "SW1", ["front", "top"], 1.8, 0, -14),
  componentSeed("SW1", "SW1 · front", ["back"], 1.8, 0, -14),
  componentSeed("U4", "HMC5883L", ["front", "back", "top"], 1.8, 0, 0),
  componentSeed("U2", "MPU6050", ["front", "back", "top"], 1.8, 0, 0),
  componentSeed("C1", "C1", ["front"], 1.8, 10, 0),
  componentSeed("C2", "C2", ["front"], 1.8, 10, 0),
  componentSeed("C3", "C3", ["front"], 1.8, 10, 0),
  componentSeed("C4", "C4", ["front"], 1.8, 18, -14),
  componentSeed("R1", "R1", ["front"], 1.8, 18, 0),
  componentSeed("R2", "R2", ["front"], 1.8, 18, 14),
  componentSeed("U3", "U3 · VL53L1X on back", ["back"], -8.2, 8, 52, "tof"),
  stageSeed(
    "beam-normal",
    "normal to the board",
    ["back"],
    BEAM_MID_POINT,
    96,
    -2,
  ),
  stageSeed(
    "beam-out",
    "beam out the back face",
    ["back"],
    BEAM_OUT_POINT,
    140,
    -16,
    "beam",
  ),
]);

function labelsForView(view: PointerView): readonly StageLabelSpec[] {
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
    case "beam":
      return style.beam;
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
    beam: token("--stage-beam"),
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
  view: PointerView,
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
 * Builds the pointer scene on its own canvas. Every geometry and material is
 * tracked for disposal (including partial construction failures); the canvas is
 * appended to the viewport host and removed again on dispose, so a retry gets a
 * fresh WebGL context.
 */
function createPointerScene(
  three: ThreeModule,
  host: HTMLElement,
  summaryId: string,
  onResize: () => void,
  onContextLost: () => void,
): PointerScene {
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
    const sideParts: SidePart[] = [];
    /** Front-only details (SW1 cap, USB shell) hidden when viewing the back. */
    const frontOnlyMeshes: Mesh[] = [];
    /** Through-board ghost edges for front-only details (USB) shown in Back. */
    const frontOnlyGhosts: LineSegments[] = [];

    const hemisphere: HemisphereLight = new three.HemisphereLight(
      new three.Color(palette.text),
      new three.Color(palette.module),
      1.5,
    );
    const keyLight: DirectionalLight = new three.DirectionalLight(
      new three.Color(palette.text),
      2.1,
    );
    keyLight.position.set(70, 120, 90);
    const fillLight: DirectionalLight = new three.DirectionalLight(
      new three.Color(palette.muted),
      1.1,
    );
    fillLight.position.set(-90, -80, -70);
    scene.add(hemisphere, keyLight, fillLight);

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
      const points: Vector3[] = corners.map((corner: StagePoint): Vector3 => toVector(three, corner));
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

    /** A flat filled rectangle on the board plane, facing `up`. */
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

    const boardGeometry: BoxGeometry = new three.BoxGeometry(
      POINTER_BOARD.width,
      POINTER_BOARD.thickness,
      POINTER_BOARD.height,
    );
    geometries.push(boardGeometry);
    const boardMaterial: MeshStandardMaterial = new three.MeshStandardMaterial({
      color: new three.Color(palette.board),
      roughness: 0.82,
      metalness: 0.08,
    });
    materials.push(boardMaterial);
    const board: Mesh = new three.Mesh(boardGeometry, boardMaterial);
    board.position.y = POINTER_BOARD.thickness / 2;
    const boardEdgeGeometry: EdgesGeometry = new three.EdgesGeometry(boardGeometry);
    geometries.push(boardEdgeGeometry);
    const boardEdgeMaterial: LineBasicMaterial = new three.LineBasicMaterial({
      color: new three.Color(palette.boardEdge),
      transparent: true,
      opacity: 0.9,
    });
    materials.push(boardEdgeMaterial);
    board.add(new three.LineSegments(boardEdgeGeometry, boardEdgeMaterial));
    scene.add(board);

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

    const modelGroup: Group = new three.Group();
    scene.add(modelGroup);

    for (const component of POINTER_COMPONENTS) {
      // DNP parts (R1/R2) are fitted layout components here too; their DNP
      // flag stays in the model data and readout, without a separate stage look.
      const box: { readonly mesh: Mesh; readonly edges: LineSegments } = addBox(
        component.courtyard,
        component.height,
        moduleMaterial,
        moduleEdgeMaterial,
        modelGroup,
      );
      if (component.side === "front") {
        const ghostGeometry: EdgesGeometry = new three.EdgesGeometry(box.mesh.geometry);
        geometries.push(ghostGeometry);
        const ghostEdges: LineSegments = new three.LineSegments(ghostGeometry, ghostEdgeMaterial);
        ghostEdges.computeLineDistances();
        ghostEdges.position.copy(box.mesh.position);
        ghostEdges.renderOrder = 10;
        modelGroup.add(ghostEdges);
        sideParts.push({ solid: box.mesh, solidEdges: box.edges, ghostEdges });
      }
    }

    // SW1's raised thumb cap and U3's optical window are part of those modules.
    const capCenter: StagePoint = toStagePoint(
      rectCenter(POINTER_BUTTON_CAP.rect).x,
      rectCenter(POINTER_BUTTON_CAP.rect).y,
      (POINTER_BUTTON_CAP.height.min + POINTER_BUTTON_CAP.height.max) / 2,
    );
    const capGeometry: CylinderGeometry = new three.CylinderGeometry(
      3,
      3,
      POINTER_BUTTON_CAP.height.max - POINTER_BUTTON_CAP.height.min,
      28,
    );
    geometries.push(capGeometry);
    const cap: Mesh = new three.Mesh(capGeometry, moduleMaterial);
    cap.position.set(capCenter.x, capCenter.y, capCenter.z);
    modelGroup.add(cap);
    frontOnlyMeshes.push(cap);

    const apertureCenter: StagePoint = toStagePoint(
      rectCenter(POINTER_TOF_APERTURE.rect).x,
      rectCenter(POINTER_TOF_APERTURE.rect).y,
      (POINTER_TOF_APERTURE.height.min + POINTER_TOF_APERTURE.height.max) / 2,
    );
    const apertureGeometry: CylinderGeometry = new three.CylinderGeometry(
      2.5,
      2.5,
      POINTER_TOF_APERTURE.height.max - POINTER_TOF_APERTURE.height.min,
      28,
    );
    geometries.push(apertureGeometry);
    const apertureMaterial: MeshStandardMaterial = new three.MeshStandardMaterial({
      color: new three.Color(palette.tof),
      roughness: 0.4,
      metalness: 0.2,
    });
    materials.push(apertureMaterial);
    const aperture: Mesh = new three.Mesh(apertureGeometry, apertureMaterial);
    aperture.position.set(apertureCenter.x, apertureCenter.y, apertureCenter.z);
    modelGroup.add(aperture);

    const usbCenter: StagePoint = toStagePoint(
      rectCenter(POINTER_USB.rect).x,
      rectCenter(POINTER_USB.rect).y,
      (POINTER_USB.height.min + POINTER_USB.height.max) / 2,
    );
    const usbGeometry: BoxGeometry = new three.BoxGeometry(
      POINTER_USB.rect.x2 - POINTER_USB.rect.x1,
      POINTER_USB.height.max - POINTER_USB.height.min,
      POINTER_USB.rect.y2 - POINTER_USB.rect.y1,
    );
    geometries.push(usbGeometry);
    const usbMaterial: MeshStandardMaterial = new three.MeshStandardMaterial({
      color: new three.Color(palette.boardEdge),
      roughness: 0.5,
      metalness: 0.4,
    });
    materials.push(usbMaterial);
    const usb: Mesh = new three.Mesh(usbGeometry, usbMaterial);
    usb.position.set(usbCenter.x, usbCenter.y, usbCenter.z);
    modelGroup.add(usb);
    frontOnlyMeshes.push(usb);

    // In Back view the front-side USB shell is represented by dashed through-board edges.
    const usbGhostGeometry: EdgesGeometry = new three.EdgesGeometry(usbGeometry);
    geometries.push(usbGhostGeometry);
    const usbGhostEdges: LineSegments = new three.LineSegments(usbGhostGeometry, ghostEdgeMaterial);
    usbGhostEdges.computeLineDistances();
    usbGhostEdges.position.copy(usb.position);
    usbGhostEdges.renderOrder = 10;
    modelGroup.add(usbGhostEdges);
    frontOnlyGhosts.push(usbGhostEdges);

    // Casing: the canonical provisional two-shell enclosure in ghost lines and
    // a very transparent fill, so the board and components stay readable.
    const casingGroup: Group = new three.Group();
    scene.add(casingGroup);
    // Front-shell hardware (USB opening, button rings/plunger, front hex nuts)
    // is hidden in Back view, where the design shows only the shell outline,
    // the back-shell ToF hole and the back bolt heads.
    const frontCasingGroup: Group = new three.Group();
    casingGroup.add(frontCasingGroup);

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
    const casingOutlineMaterial: LineBasicMaterial = new three.LineBasicMaterial({
      color: new three.Color(palette.muted),
      transparent: true,
      opacity: 0.8,
    });
    materials.push(casingOutlineMaterial);

    /** A stage-frame box with a translucent fill and dashed outline edges. */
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

    /** A flat ring outline in the stage X-Z plane at the ring's own Y. */
    function addRing(
      center: StagePoint,
      radius: number,
      material: Material,
      segments: number,
      parent: Group,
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
      parent.add(ring);
      return ring;
    }

    // Two shell envelopes meeting at the PCB midplane (split at stage Y = 0.8).
    addStageBox(pointerShellStageBounds("front"));
    addStageBox(pointerShellStageBounds("back"));

    // ToF beam hole through the back wall: an open Ø5 tube and its two rings.
    const tofHole: CasingTofBeamHole = POINTER_CASING.tofBeamHole;
    const tofHoleRadius: number = tofHole.diameter / 2;
    const tofHoleMaterial: MeshBasicMaterial = new three.MeshBasicMaterial({
      color: new three.Color(palette.tof),
      transparent: true,
      opacity: 0.4,
      side: three.DoubleSide,
      depthWrite: false,
    });
    materials.push(tofHoleMaterial);
    const tofHoleGeometry: CylinderGeometry = new three.CylinderGeometry(
      tofHoleRadius,
      tofHoleRadius,
      tofHole.z.max - tofHole.z.min,
      32,
      1,
      true,
    );
    geometries.push(tofHoleGeometry);
    const tofHoleTube: Mesh = new three.Mesh(tofHoleGeometry, tofHoleMaterial);
    const tofHoleCenter: StagePoint = toStagePoint(
      tofHole.center.x,
      tofHole.center.y,
      (tofHole.z.min + tofHole.z.max) / 2,
    );
    tofHoleTube.position.set(tofHoleCenter.x, tofHoleCenter.y, tofHoleCenter.z);
    casingGroup.add(tofHoleTube);

    const tofRingMaterial: LineBasicMaterial = new three.LineBasicMaterial({
      color: new three.Color(palette.tof),
      transparent: true,
      opacity: 0.9,
    });
    materials.push(tofRingMaterial);
    addRing(
      toStagePoint(tofHole.center.x, tofHole.center.y, tofHole.z.min),
      tofHoleRadius,
      tofRingMaterial,
      48,
      casingGroup,
    );
    addRing(
      toStagePoint(tofHole.center.x, tofHole.center.y, tofHole.z.max),
      tofHoleRadius,
      tofRingMaterial,
      48,
      casingGroup,
    );

    // Button hole rings on both faces of the front wall, and the case plunger
    // that passes through the hole from the SW1 cap to the thumb.
    const buttonRadius: number = POINTER_CASING.buttonOpening.diameter / 2;
    addRing(
      toStagePoint(
        POINTER_CASING.buttonOpening.center.x,
        POINTER_CASING.buttonOpening.center.y,
        POINTER_CASING.buttonOpening.z.min,
      ),
      buttonRadius,
      casingOutlineMaterial,
      40,
      frontCasingGroup,
    );
    addRing(
      toStagePoint(
        POINTER_CASING.buttonOpening.center.x,
        POINTER_CASING.buttonOpening.center.y,
        POINTER_CASING.buttonOpening.z.max,
      ),
      buttonRadius,
      casingOutlineMaterial,
      40,
      frontCasingGroup,
    );

    const plungerGeometry: CylinderGeometry = new three.CylinderGeometry(
      POINTER_CASING.buttonPlunger.diameter / 2,
      POINTER_CASING.buttonPlunger.diameter / 2,
      POINTER_CASING.buttonPlunger.z.max - POINTER_CASING.buttonPlunger.z.min,
      28,
    );
    geometries.push(plungerGeometry);
    const plungerMaterial: MeshStandardMaterial = new three.MeshStandardMaterial({
      color: new three.Color(palette.muted),
      roughness: 0.5,
      metalness: 0.25,
    });
    materials.push(plungerMaterial);
    const plunger: Mesh = new three.Mesh(plungerGeometry, plungerMaterial);
    const plungerCenter: StagePoint = toStagePoint(
      POINTER_CASING.buttonPlunger.center.x,
      POINTER_CASING.buttonPlunger.center.y,
      (POINTER_CASING.buttonPlunger.z.min + POINTER_CASING.buttonPlunger.z.max) / 2,
    );
    plunger.position.set(plungerCenter.x, plungerCenter.y, plungerCenter.z);
    frontCasingGroup.add(plunger);

    // USB opening in the front shell's +x wall, drawn on its outer face.
    const usbOpening: CasingUsbOpening = POINTER_CASING.usbOpening;
    const usbOpeningCorners: readonly StagePoint[] = [
      toStagePoint(usbOpening.x.max, usbOpening.y.min, usbOpening.z.min),
      toStagePoint(usbOpening.x.max, usbOpening.y.max, usbOpening.z.min),
      toStagePoint(usbOpening.x.max, usbOpening.y.max, usbOpening.z.max),
      toStagePoint(usbOpening.x.max, usbOpening.y.min, usbOpening.z.max),
      toStagePoint(usbOpening.x.max, usbOpening.y.min, usbOpening.z.min),
    ];
    const usbOpeningGeometry: BufferGeometry = new three.BufferGeometry().setFromPoints(
      usbOpeningCorners.map((corner: StagePoint): Vector3 => toVector(three, corner)),
    );
    geometries.push(usbOpeningGeometry);
    frontCasingGroup.add(new three.Line(usbOpeningGeometry, casingOutlineMaterial));

    // PCB mounting holes, hex bolt heads (back) and hex nuts with a bore
    // (front) at the canonical H1-H4 centres.
    const holeMaterial: MeshBasicMaterial = new three.MeshBasicMaterial({
      color: new three.Color(palette.background),
    });
    materials.push(holeMaterial);
    const fastenerMaterial: MeshStandardMaterial = new three.MeshStandardMaterial({
      color: new three.Color(palette.boardEdge),
      roughness: 0.45,
      metalness: 0.6,
    });
    materials.push(fastenerMaterial);

    // A regular hexagon's circumradius from its across-flats width (af = r*√3).
    const hexCircumradius: number = POINTER_CASING.fasteners.bolt.acrossFlats / Math.sqrt(3);
    const nutBoreRadius: number = POINTER_CASING.fasteners.bolt.shankDiameter / 2 + 0.05;
    const holeGeometry: CylinderGeometry = new three.CylinderGeometry(
      POINTER_CASING.bosses.throughHole / 2,
      POINTER_CASING.bosses.throughHole / 2,
      POINTER_BOARD.thickness + 0.04,
      24,
    );
    geometries.push(holeGeometry);
    const boltHeadGeometry: CylinderGeometry = new three.CylinderGeometry(
      hexCircumradius,
      hexCircumradius,
      POINTER_CASING.fasteners.bolt.headHeight,
      6,
    );
    geometries.push(boltHeadGeometry);
    const nutGeometry: CylinderGeometry = new three.CylinderGeometry(
      hexCircumradius,
      hexCircumradius,
      POINTER_CASING.fasteners.nut.height,
      6,
    );
    geometries.push(nutGeometry);
    const nutBoreGeometry: CylinderGeometry = new three.CylinderGeometry(
      nutBoreRadius,
      nutBoreRadius,
      POINTER_CASING.fasteners.nut.height + 0.08,
      20,
    );
    geometries.push(nutBoreGeometry);

    const boltHeadY: number =
      (POINTER_CASING.fasteners.bolt.headFaceZ.min + POINTER_CASING.fasteners.bolt.headFaceZ.max) / 2;
    const nutY: number =
      (POINTER_CASING.fasteners.nut.faceZ.min + POINTER_CASING.fasteners.nut.faceZ.max) / 2;

    for (const hole of POINTER_MOUNTING_HOLES) {
      const center: StagePoint = toStagePoint(hole.origin.x, hole.origin.y, 0);

      // Dark plug through the board thickness reads as an open hole on both sides.
      const holeMesh: Mesh = new three.Mesh(holeGeometry, holeMaterial);
      holeMesh.position.set(center.x, POINTER_BOARD.thickness / 2, center.z);
      casingGroup.add(holeMesh);

      const boltHead: Mesh = new three.Mesh(boltHeadGeometry, fastenerMaterial);
      boltHead.position.set(center.x, boltHeadY, center.z);
      casingGroup.add(boltHead);

      const nut: Mesh = new three.Mesh(nutGeometry, fastenerMaterial);
      nut.position.set(center.x, nutY, center.z);
      frontCasingGroup.add(nut);

      const nutBore: Mesh = new three.Mesh(nutBoreGeometry, holeMaterial);
      nutBore.position.set(center.x, nutY, center.z);
      frontCasingGroup.add(nutBore);
    }

    // Zones: the front zone (red fill + dashed edge) and the back-side ToF ghost
    // ride on the front face; the real ToF zone fill/dash sits behind the board.
    const frontZone: Group = new three.Group();
    const tofGhost: Group = new three.Group();
    const tofBack: Group = new three.Group();
    const beamGroup: Group = new three.Group();
    scene.add(frontZone, tofGhost, tofBack, beamGroup);

    const frontZoneData = POINTER_ZONES.find((zone) => zone.id === "front");
    if (frontZoneData !== undefined) {
      addZoneFill(frontZoneData.rect, 1.605, palette.frontZone, 0.9, true, frontZone);
      addDashedRect(frontZoneData.rect, 1.62, palette.front, 0.6, frontZone);
    }
    const tofZoneData = POINTER_ZONES.find((zone) => zone.id === "tof");
    if (tofZoneData !== undefined) {
      addDashedRect(tofZoneData.rect, 1.63, palette.tof, 0.55, tofGhost);
      const tofComponent: PointerComponent | undefined = POINTER_COMPONENTS_BY_REF.get("U3");
      if (tofComponent !== undefined) {
        addDashedRect(tofComponent.courtyard, 1.64, palette.tof, 0.55, tofGhost);
      }
      addZoneFill(tofZoneData.rect, -0.02, palette.tofZone, 0.85, false, tofBack);
      addDashedRect(tofZoneData.rect, -0.04, palette.tof, 0.8, tofBack);
    }

    const beam: BeamStageGeometry = POINTER_BEAM;
    const beamLength: number = POINTER_ERGONOMICS.beam.length;
    const coneGeometry: CylinderGeometry = new three.CylinderGeometry(
      beam.startRadius,
      beam.endRadius,
      beamLength,
      40,
      1,
      true,
    );
    geometries.push(coneGeometry);
    const coneMaterial: MeshBasicMaterial = new three.MeshBasicMaterial({
      color: new three.Color(palette.beam),
      transparent: true,
      opacity: 0.14,
      side: three.DoubleSide,
      depthWrite: false,
    });
    materials.push(coneMaterial);
    const cone: Mesh = new three.Mesh(coneGeometry, coneMaterial);
    cone.position.y = -beamLength / 2;
    beamGroup.add(cone);

    const wireGeometry: CylinderGeometry = new three.CylinderGeometry(
      beam.startRadius,
      beam.endRadius,
      beamLength,
      12,
      4,
      true,
    );
    geometries.push(wireGeometry);
    const wireMaterial: MeshBasicMaterial = new three.MeshBasicMaterial({
      color: new three.Color(palette.beam),
      wireframe: true,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    materials.push(wireMaterial);
    const wire: Mesh = new three.Mesh(wireGeometry, wireMaterial);
    wire.position.y = -beamLength / 2;
    beamGroup.add(wire);

    const ringMaterial: LineBasicMaterial = new three.LineBasicMaterial({
      color: new three.Color(palette.beam),
      transparent: true,
      opacity: 0.5,
    });
    materials.push(ringMaterial);
    for (const fraction of [1 / 3, 2 / 3, 1]) {
      const ringPoints: Vector3[] = [];
      const ringRadius: number =
        beam.startRadius + (beam.endRadius - beam.startRadius) * fraction;
      for (let step: number = 0; step <= 48; step += 1) {
        const angle: number = (step / 48) * Math.PI * 2;
        ringPoints.push(
          new three.Vector3(
            Math.cos(angle) * ringRadius,
            -beamLength * fraction,
            Math.sin(angle) * ringRadius,
          ),
        );
      }
      const ringGeometry: BufferGeometry = new three.BufferGeometry().setFromPoints(ringPoints);
      geometries.push(ringGeometry);
      beamGroup.add(new three.Line(ringGeometry, ringMaterial));
    }
    beamGroup.position.set(beam.start.x, beam.start.y, beam.start.z);
    const beamDirection: Vector3 = new three.Vector3(
      beam.direction.x,
      beam.direction.y,
      beam.direction.z,
    ).normalize();
    beamGroup.quaternion.setFromUnitVectors(new three.Vector3(0, -1, 0), beamDirection);

    const grid: GridHelper = new three.GridHelper(
      320,
      32,
      new three.Color(palette.grid),
      new three.Color(palette.grid),
    );
    grid.position.y = -44;
    grid.material.transparent = true;
    grid.material.opacity = 0.55;
    geometries.push(grid.geometry);
    materials.push(grid.material);
    scene.add(grid);

    let currentView: PointerView = "front";

    const resize = (): void => {
      const width: number = Math.max(host.clientWidth, 1);
      const height: number = Math.max(host.clientHeight, 1);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      fitCameraView(camera, currentView, width / height);
      renderer.render(scene, camera);
      onResize();
    };

    const applyView = (view: PointerView): void => {
      currentView = view;
      const isBack: boolean = view === "back";
      for (const part of sideParts) {
        part.solid.visible = !isBack;
        part.solidEdges.visible = !isBack;
        part.ghostEdges.visible = isBack;
      }
      ghostEdgeMaterial.depthTest = false;
      for (const mesh of frontOnlyMeshes) {
        mesh.visible = !isBack;
      }
      for (const ghost of frontOnlyGhosts) {
        ghost.visible = isBack;
      }
      // Front-shell casing hardware is omitted from Back view; the shell
      // envelope, split, ToF hole and back bolt heads stay visible.
      frontCasingGroup.visible = !isBack;
      frontZone.visible = !isBack;
      tofGhost.visible = !isBack;
      tofBack.visible = isBack;
      beamGroup.visible = isBack;
      grid.visible = !isBack;
      canvas.setAttribute("aria-label", `Pointer model, ${VIEW_LABEL[view]}`);
      resize();
    };

    observer = new ResizeObserver(() => resize());
    observer.observe(host);
    resize();

    return {
      setView(view: PointerView): void {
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

/** Pointer stage: dark instrument window with Ready, Loading and Unavailable states. */
export function PointerStage(props: PointerStageProps): JSX.Element {
  let viewport: HTMLDivElement | undefined;
  let stageHeading: HTMLHeadingElement | undefined;
  let retryButton: HTMLButtonElement | undefined;
  let scene: PointerScene | undefined;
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
          const created: PointerScene = createPointerScene(
            three,
            host,
            "pointer-stage-description",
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
      readonly view: PointerView;
      readonly specs: readonly StageLabelSpec[];
    }): void => {
      currentLabels = current.specs;
      scene?.setView(current.view);
      placeLabels();
    },
  );

  createEffect(
    () => props.state,
    (state: PointerStageState) => {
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
        return "Static summary · provisional handheld layout";
      case "ready":
        return `${VIEW_LABEL[props.view]} · provisional handheld layout`;
    }
  };

  return (
    <section
      id={style.pointerStage}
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
            Pointer model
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
      <figure id={style.stageFigure} aria-describedby="pointer-stage-summary">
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
              <p id={style.stageStateTitle}>Preparing the pointer model…</p>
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
                This browser couldn't start the interactive model. The essentials of the pointer
                layout:
              </p>
              <ul id={style.fallbackFacts}>
                <li>Board 160 × 55 mm in a 166 × 61 mm two-shell casing, 4× M2.5 hex bolts</li>
                <li>
                  ToF emitter (U3) on the back side, far left; beam exits the back shell through a Ø5
                  mm hole
                </li>
                <li>
                  Thumb button SW1 left of the ESP32, clear board below; case plunger through the
                  front shell
                </li>
                <li>ESP32 DevKit V1 on the front right, USB at the edge; USB opening in the front shell</li>
                <li>
                  Passives C4, R1, R2 above the ESP32; C1–C3 decoupling near the sensors inside the
                  front shell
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
        <p id="pointer-stage-description" class={style.stageDescription}>
          {VIEW_DESCRIPTION[props.view]}
        </p>
        <p id="pointer-stage-summary" class={style.stageSummary}>
          {VIEW_SUMMARY[props.view]}
        </p>
        <footer id={style.stageCaption}>
          <span>{caption()}</span>
        </footer>
      </figure>
    </section>
  );
}
