import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, waitFor } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { captureArtifact } from "@solidjs/diagnostics";
import type { JSX } from "@solidjs/web";
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Line,
  LineDashedMaterial,
  LineSegments,
  Material,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";
import type {
  BeamStageGeometry,
  CasingStageBounds,
  HeightRange,
  PointerView,
  Rect,
  StageDirection,
  StagePoint,
} from "../lib/pointer-model";
import {
  POINTER_BOARD,
  POINTER_BUTTON_CAP,
  POINTER_CASING,
  POINTER_COMPONENTS,
  POINTER_MOUNTING_HOLES,
  POINTER_TOF_APERTURE,
  POINTER_USB,
  pointerBeamStageGeometry,
  toStagePoint,
} from "../lib/pointer-model";
import type { PointerStageState } from "./PointerStage";
import { PointerStage } from "./PointerStage";

// The real Three.js scene needs WebGL, which jsdom cannot provide. Keep every
// real Three.js class and replace only the renderer, so the component's scene
// setup, camera fitting, view switching, projection and disposal really run.
// Rendering also proves forbidden-scope primitive defects would surface: they
// would throw out of the effect flush. The renderer records the last rendered
// scene and camera so the tests can assert the actual 3D output independently.
const rendererState = vi.hoisted(() => ({
  fail: false,
  failLate: false,
  instances: 0,
  disposed: 0,
  forced: 0,
  pixelRatios: [] as number[],
  lastRender: null as null | { scene: unknown; camera: unknown },
  // The geometry whose constructor threw: it never reaches the component.
  failedGeometry: null as null | BufferGeometry,
}));

vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<typeof import("three")>();
  class TestWebGLRenderer {
    readonly domElement: HTMLCanvasElement = document.createElement("canvas");
    outputColorSpace: string = "";

    constructor() {
      if (rendererState.fail) {
        throw new Error("WebGL is unavailable in this test");
      }
      rendererState.instances += 1;
    }

    setPixelRatio(value: number): void {
      rendererState.pixelRatios.push(value);
    }
    setClearColor(): void {}
    setSize(): void {}
    render(scene: import("three").Object3D, camera: import("three").Camera): void {
      rendererState.lastRender = { scene, camera };
    }
    dispose(): void {
      rendererState.disposed += 1;
    }
    forceContextLoss(): void {
      rendererState.forced += 1;
    }
  }
  // A late failure: the plane geometry is first built for the zone fills, after
  // the board, every component box and the beam resources already exist.
  class TestPlaneGeometry extends actual.PlaneGeometry {
    constructor(width?: number, height?: number, widthSegments?: number, heightSegments?: number) {
      super(width, height, widthSegments, heightSegments);
      if (rendererState.failLate) {
        rendererState.failedGeometry = this;
        throw new Error("late scene construction failure");
      }
    }
  }
  return { ...actual, WebGLRenderer: TestWebGLRenderer, PlaneGeometry: TestPlaneGeometry };
});

class TestResizeObserver implements ResizeObserver {
  static readonly instances: TestResizeObserver[] = [];
  private readonly callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    TestResizeObserver.instances.push(this);
  }

  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  trigger(): void {
    this.callback([], this);
  }
}

const STAGE_TOKENS: Readonly<Record<string, string>> = {
  "--stage-bg": "#0e1412",
  "--stage-panel": "#161f1b",
  "--stage-border": "#5e6e64",
  "--stage-line": "#2e3a34",
  "--stage-grid": "#1b2521",
  "--stage-text": "#e9ede8",
  "--stage-muted": "#a9b4ac",
  "--stage-board": "#1d2722",
  "--stage-board-edge": "#55655b",
  "--stage-module": "#2b3630",
  "--stage-beam": "#e8a94c",
  "--stage-tof": "#7fb0cc",
  "--stage-tof-zone": "#14232b",
  "--stage-front": "#c08475",
  "--stage-front-zone": "#261b18",
};

function stageToken(name: string): string {
  const value: string | undefined = STAGE_TOKENS[name];
  if (value === undefined) {
    throw new Error(`missing stage token ${name}`);
  }
  return value;
}

function applyStageTokens(): void {
  const root: HTMLElement = document.documentElement;
  for (const [name, value] of Object.entries(STAGE_TOKENS)) {
    root.style.setProperty(name, value);
  }
}

interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

// jsdom has no layout, so the stage host reports no size by default. These
// stubs give every element a viewport-sized box and every label a fixed box,
// which is what the camera fitting and label placement read.
let viewportSize: ViewportSize = { width: 960, height: 420 };
const LABEL_WIDTH: number = 88;
const LABEL_HEIGHT: number = 12;

function installLayoutStubs(): void {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: (): number => viewportSize.width,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: (): number => viewportSize.height,
  });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get: (): number => LABEL_WIDTH,
  });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get: (): number => LABEL_HEIGHT,
  });
}

function removeLayoutStubs(): void {
  for (const key of ["clientWidth", "clientHeight", "offsetWidth", "offsetHeight"]) {
    Reflect.deleteProperty(HTMLElement.prototype, key);
  }
}

const ORIGINAL_DEVICE_PIXEL_RATIO: PropertyDescriptor | undefined =
  Object.getOwnPropertyDescriptor(window, "devicePixelRatio");

function setDevicePixelRatio(value: number): void {
  Object.defineProperty(window, "devicePixelRatio", {
    configurable: true,
    get: (): number => value,
  });
}

interface StageOverrides {
  readonly state?: PointerStageState;
  readonly view?: PointerView;
  readonly attempt?: number;
  readonly onView?: (view: PointerView) => void;
  readonly onReset?: () => void;
  readonly onRetry?: () => void;
  readonly onReady?: () => void;
  readonly onUnavailable?: () => void;
}

function renderStage(overrides: StageOverrides = {}): ReturnType<typeof render> {
  const props: Required<StageOverrides> = {
    state: overrides.state ?? "loading",
    view: overrides.view ?? "front",
    attempt: overrides.attempt ?? 0,
    onView: overrides.onView ?? (() => undefined),
    onReset: overrides.onReset ?? (() => undefined),
    onRetry: overrides.onRetry ?? (() => undefined),
    onReady: overrides.onReady ?? (() => undefined),
    onUnavailable: overrides.onUnavailable ?? (() => undefined),
  };
  return render(() => <PointerStage {...props} />);
}

/** Mirrors the route's state machine so the real scene transitions are observed. */
function StageHarness(): JSX.Element {
  const [state, setState] = createSignal<PointerStageState>("loading");
  const [view, setView] = createSignal<PointerView>("front");
  const [attempt, setAttempt] = createSignal<number>(0);
  return (
    <PointerStage
      state={state()}
      view={view()}
      attempt={attempt()}
      onView={(next: PointerView) => setView(next)}
      onReset={() => setView("front")}
      onRetry={() => {
        setState("loading");
        setAttempt((current: number) => current + 1);
      }}
      onReady={() => setState("ready")}
      onUnavailable={() => setState("unavailable")}
    />
  );
}

/** Renders the harness and waits until the real scene has started. */
async function renderStageHarness(): Promise<ReturnType<typeof render>> {
  const view = render(() => <StageHarness />);
  await waitFor(() => {
    expect(view.getByRole("button", { name: "Front" })).toBeEnabled();
  });
  return view;
}

function lastRenderedScene(): Object3D {
  const last: { scene: unknown; camera: unknown } | null = rendererState.lastRender;
  if (last === null) {
    throw new Error("the stage has not rendered yet");
  }
  if (!(last.scene instanceof Object3D)) {
    throw new Error("the rendered scene is not a Three.js Object3D");
  }
  return last.scene;
}

function lastRenderedCamera(): PerspectiveCamera {
  const last: { scene: unknown; camera: unknown } | null = rendererState.lastRender;
  if (last === null) {
    throw new Error("the stage has not rendered yet");
  }
  if (!(last.camera instanceof PerspectiveCamera)) {
    throw new Error("the rendered camera is not a Three.js PerspectiveCamera");
  }
  return last.camera;
}

function descendantsOf(root: Object3D): Object3D[] {
  const found: Object3D[] = [];
  root.traverse((object: Object3D) => found.push(object));
  return found;
}

/** Visibility of an object including its ancestors, as the renderer sees it. */
function effectiveVisible(object: Object3D): boolean {
  let current: Object3D | null = object;
  while (current !== null) {
    if (!current.visible) {
      return false;
    }
    current = current.parent;
  }
  return true;
}

function beamMeshes(scene: Object3D): Mesh[] {
  const beam: BeamStageGeometry = pointerBeamStageGeometry();
  return descendantsOf(scene).filter((object: Object3D): object is Mesh => {
    if (!(object instanceof Mesh) || !(object.geometry instanceof CylinderGeometry)) {
      return false;
    }
    const parameters = object.geometry.parameters;
    return (
      parameters.openEnded &&
      Math.abs(parameters.radiusTop - beam.startRadius) < 1e-9 &&
      Math.abs(parameters.radiusBottom - beam.endRadius) < 1e-9
    );
  });
}

function ghostEdges(scene: Object3D): LineSegments[] {
  return descendantsOf(scene).filter((object: Object3D): object is LineSegments => {
    if (!(object instanceof LineSegments)) {
      return false;
    }
    const material = object.material;
    return material instanceof LineDashedMaterial && material.depthTest === false;
  });
}

/** Locates SW1's raised thumb cap by its modelled dimensions and placement, not its index. */
function thumbCapMesh(scene: Object3D): Mesh | undefined {
  const radius: number = (POINTER_BUTTON_CAP.rect.x2 - POINTER_BUTTON_CAP.rect.x1) / 2;
  const height: number = POINTER_BUTTON_CAP.height.max - POINTER_BUTTON_CAP.height.min;
  const center: StagePoint = toStagePoint(
    (POINTER_BUTTON_CAP.rect.x1 + POINTER_BUTTON_CAP.rect.x2) / 2,
    (POINTER_BUTTON_CAP.rect.y1 + POINTER_BUTTON_CAP.rect.y2) / 2,
    (POINTER_BUTTON_CAP.height.min + POINTER_BUTTON_CAP.height.max) / 2,
  );
  return descendantsOf(scene).find((object: Object3D): object is Mesh => {
    if (!(object instanceof Mesh) || !(object.geometry instanceof CylinderGeometry)) {
      return false;
    }
    const parameters = object.geometry.parameters;
    return (
      Math.abs(parameters.radiusTop - radius) < 1e-9 &&
      Math.abs(parameters.radiusBottom - radius) < 1e-9 &&
      Math.abs(parameters.height - height) < 1e-9 &&
      object.position.distanceTo(new Vector3(center.x, center.y, center.z)) < 1e-9
    );
  });
}

function usbCenter(): StagePoint {
  return toStagePoint(
    (POINTER_USB.rect.x1 + POINTER_USB.rect.x2) / 2,
    (POINTER_USB.rect.y1 + POINTER_USB.rect.y2) / 2,
    (POINTER_USB.height.min + POINTER_USB.height.max) / 2,
  );
}

/** Locates the USB shell box by its modelled dimensions and placement. */
function usbConnectorMesh(scene: Object3D): Mesh | undefined {
  const width: number = POINTER_USB.rect.x2 - POINTER_USB.rect.x1;
  const height: number = POINTER_USB.height.max - POINTER_USB.height.min;
  const depth: number = POINTER_USB.rect.y2 - POINTER_USB.rect.y1;
  const center: StagePoint = usbCenter();
  return descendantsOf(scene).find((object: Object3D): object is Mesh => {
    if (!(object instanceof Mesh) || !(object.geometry instanceof BoxGeometry)) {
      return false;
    }
    const parameters = object.geometry.parameters;
    return (
      Math.abs(parameters.width - width) < 1e-9 &&
      Math.abs(parameters.height - height) < 1e-9 &&
      Math.abs(parameters.depth - depth) < 1e-9 &&
      object.position.distanceTo(new Vector3(center.x, center.y, center.z)) < 1e-9
    );
  });
}

/** The dashed through-board outline of the USB shell shown in Back. */
function usbGhostEdges(scene: Object3D): LineSegments | undefined {
  const center: StagePoint = usbCenter();
  const expected: Vector3 = new Vector3(center.x, center.y, center.z);
  return descendantsOf(scene).find((object: Object3D): object is LineSegments => {
    if (!(object instanceof LineSegments)) {
      return false;
    }
    const material = object.material;
    return (
      material instanceof LineDashedMaterial &&
      material.depthTest === false &&
      object.position.distanceTo(expected) < 1e-9
    );
  });
}

const CASING_OUTLINE_SUFFIX: string =
  "A dashed casing outline marks the two bolted shells, four hex bolts and the back-shell ToF hole.";

/** Every view description and summary ends with the casing-outline sentence. */
function expectCasingOutlineSuffix(container: HTMLElement): void {
  for (const id of ["pointer-stage-description", "pointer-stage-summary"]) {
    const element: Element | null = container.querySelector(`#${id}`);
    expect(element, id).not.toBeNull();
    expect((element?.textContent ?? "").endsWith(CASING_OUTLINE_SUFFIX), id).toBe(true);
  }
}

function firstOf<T>(items: readonly T[], label: string): T {
  const first: T | undefined = items[0];
  if (first === undefined) {
    throw new Error(`missing ${label}`);
  }
  return first;
}

interface CylinderShape {
  readonly radius: number;
  readonly height: number;
  readonly radialSegments: number;
  readonly openEnded?: boolean;
}

/** Meshes whose cylinder geometry matches the modelled shape exactly. */
function cylinderMeshes(scene: Object3D, shape: CylinderShape): Mesh[] {
  return descendantsOf(scene).filter((object: Object3D): object is Mesh => {
    if (!(object instanceof Mesh) || !(object.geometry instanceof CylinderGeometry)) {
      return false;
    }
    const parameters = object.geometry.parameters;
    return (
      Math.abs(parameters.radiusTop - shape.radius) < 1e-9 &&
      Math.abs(parameters.radiusBottom - shape.radius) < 1e-9 &&
      Math.abs(parameters.height - shape.height) < 1e-9 &&
      parameters.radialSegments === shape.radialSegments &&
      (shape.openEnded === undefined || parameters.openEnded === shape.openEnded)
    );
  });
}

function worldPositionOf(scene: Object3D, object: Object3D): Vector3 {
  scene.updateMatrixWorld(true);
  const position: Vector3 = new Vector3();
  object.getWorldPosition(position);
  return position;
}

/** Plain (non-segment) line objects: rings, outlines and dashed rectangles. */
function flatLines(scene: Object3D): Line[] {
  return descendantsOf(scene).filter(
    (object: Object3D): object is Line =>
      object instanceof Line && !(object instanceof LineSegments),
  );
}

interface RingShape {
  readonly points: number;
  readonly radius: number;
  readonly centerX: number;
  readonly centerZ: number;
}

/** Flat X-Z rings at a fixed radius around a centre, all vertices at one Y. */
function rings(scene: Object3D, shape: RingShape): Line[] {
  return flatLines(scene).filter((line: Line): boolean => {
    const positions = line.geometry.getAttribute("position");
    if (positions.count !== shape.points) {
      return false;
    }
    const y: number = positions.getY(0);
    for (let index: number = 0; index < positions.count; index += 1) {
      const dx: number = positions.getX(index) - shape.centerX;
      const dz: number = positions.getZ(index) - shape.centerZ;
      // Float32 attribute storage quantizes coordinates near ±57 mm to ~4e-6.
      if (Math.abs(Math.hypot(dx, dz) - shape.radius) > 1e-5) {
        return false;
      }
      if (Math.abs(positions.getY(index) - y) > 1e-9) {
        return false;
      }
    }
    return true;
  });
}

function boxMeshes(scene: Object3D): Mesh[] {
  return descendantsOf(scene).filter(
    (object: Object3D): object is Mesh =>
      object instanceof Mesh && object.geometry instanceof BoxGeometry,
  );
}

function tofHoleRings(scene: Object3D): Line[] {
  const hole = POINTER_CASING.tofBeamHole;
  const center: StagePoint = toStagePoint(hole.center.x, hole.center.y, 0);
  return rings(scene, {
    points: 49,
    radius: hole.diameter / 2,
    centerX: center.x,
    centerZ: center.z,
  });
}

function tofHoleTubeMesh(scene: Object3D): Mesh {
  const hole = POINTER_CASING.tofBeamHole;
  return firstOf(
    cylinderMeshes(scene, {
      radius: hole.diameter / 2,
      height: hole.z.max - hole.z.min,
      radialSegments: 32,
      openEnded: true,
    }),
    "ToF hole tube",
  );
}

function buttonOpeningRings(scene: Object3D): Line[] {
  const opening = POINTER_CASING.buttonOpening;
  const center: StagePoint = toStagePoint(opening.center.x, opening.center.y, 0);
  return rings(scene, {
    points: 41,
    radius: opening.diameter / 2,
    centerX: center.x,
    centerZ: center.z,
  });
}

function buttonPlungerMesh(scene: Object3D): Mesh {
  const plunger = POINTER_CASING.buttonPlunger;
  return firstOf(
    cylinderMeshes(scene, {
      radius: plunger.diameter / 2,
      height: plunger.z.max - plunger.z.min,
      radialSegments: 28,
      openEnded: false,
    }),
    "button plunger",
  );
}

function usbOpeningOutline(scene: Object3D): Line {
  const opening = POINTER_CASING.usbOpening;
  const stageX: number = toStagePoint(opening.x.max, 0, 0).x;
  const outlines: Line[] = flatLines(scene).filter((line: Line): boolean => {
    const positions = line.geometry.getAttribute("position");
    if (positions.count !== 5) {
      return false;
    }
    return axisValues(positions, "x").every(
      (x: number): boolean => Math.abs(x - stageX) < 1e-9,
    );
  });
  return firstOf(outlines, "USB opening outline");
}

interface FastenerMeshes {
  readonly heads: Mesh[];
  readonly nuts: Mesh[];
  readonly bores: Mesh[];
  readonly plugs: Mesh[];
}

function fastenerMeshes(scene: Object3D): FastenerMeshes {
  const bolt = POINTER_CASING.fasteners.bolt;
  const nut = POINTER_CASING.fasteners.nut;
  const hexRadius: number = bolt.acrossFlats / Math.sqrt(3);
  return {
    heads: cylinderMeshes(scene, {
      radius: hexRadius,
      height: bolt.headHeight,
      radialSegments: 6,
    }),
    nuts: cylinderMeshes(scene, {
      radius: hexRadius,
      height: nut.height,
      radialSegments: 6,
    }),
    bores: cylinderMeshes(scene, {
      radius: bolt.shankDiameter / 2 + 0.05,
      height: nut.height + 0.08,
      radialSegments: 20,
    }),
    plugs: cylinderMeshes(scene, {
      radius: POINTER_CASING.bosses.throughHole / 2,
      height: POINTER_BOARD.thickness + 0.04,
      radialSegments: 24,
    }),
  };
}

interface PositionAttribute {
  readonly count: number;
  getX(index: number): number;
  getY(index: number): number;
  getZ(index: number): number;
}

function axisValues(positions: PositionAttribute, axis: "x" | "y" | "z"): number[] {
  const values: number[] = [];
  for (let index: number = 0; index < positions.count; index += 1) {
    values.push(
      axis === "x"
        ? positions.getX(index)
        : axis === "y"
          ? positions.getY(index)
          : positions.getZ(index),
    );
  }
  return values;
}

/** Float32 attribute values rounded to their modelled precision, deduplicated. */
function uniqueRounded(values: readonly number[]): number[] {
  return [
    ...new Set(values.map((value: number): number => Math.round(value * 1e6) / 1e6)),
  ].sort((a: number, b: number): number => a - b);
}

interface DisposalAudit {
  readonly geometries: Map<BufferGeometry, number>;
  readonly materials: Map<Material, number>;
}

/** Records every geometry/material dispose call made on the shared prototypes. */
function auditDisposal(): DisposalAudit {
  const geometries: Map<BufferGeometry, number> = new Map();
  const materials: Map<Material, number> = new Map();
  vi.spyOn(BufferGeometry.prototype, "dispose").mockImplementation(function (
    this: BufferGeometry,
  ): void {
    geometries.set(this, (geometries.get(this) ?? 0) + 1);
  });
  vi.spyOn(Material.prototype, "dispose").mockImplementation(function (
    this: Material,
  ): void {
    materials.set(this, (materials.get(this) ?? 0) + 1);
  });
  return { geometries, materials };
}

interface SceneResources {
  readonly geometries: ReadonlySet<BufferGeometry>;
  readonly materials: ReadonlySet<Material>;
}

function collectObjectResources(
  object: Object3D,
  geometries: Set<BufferGeometry>,
  materials: Set<Material>,
): void {
  if (!(object instanceof Mesh) && !(object instanceof Line)) {
    return;
  }
  geometries.add(object.geometry);
  const material = object.material;
  if (Array.isArray(material)) {
    for (const item of material) {
      materials.add(item);
    }
  } else {
    materials.add(material);
  }
}

/** Every geometry/material reachable in the rendered scene graph. */
function sceneResources(scene: Object3D): SceneResources {
  const geometries: Set<BufferGeometry> = new Set();
  const materials: Set<Material> = new Set();
  scene.traverse((object: Object3D) => collectObjectResources(object, geometries, materials));
  return { geometries, materials };
}

/**
 * Every geometry/material attached to a parent while the audit is active. Used
 * when construction fails before a rendered scene exists.
 */
function auditAttachments(): SceneResources {
  const geometries: Set<BufferGeometry> = new Set();
  const materials: Set<Material> = new Set();
  const originalAdd = Object3D.prototype.add;
  vi.spyOn(Object3D.prototype, "add").mockImplementation(function (
    this: Object3D,
    ...objects: Object3D[]
  ): Object3D {
    for (const object of objects) {
      collectObjectResources(object, geometries, materials);
    }
    return originalAdd.apply(this, objects);
  });
  return { geometries, materials };
}

/** Each expected resource was disposed, exactly once, and nothing else was. */
function expectDisposedExactlyOnce<T>(
  calls: ReadonlyMap<T, number>,
  expected: ReadonlySet<T>,
  label: string,
): void {
  expect(calls.size, `${label} distinct disposals`).toBe(expected.size);
  for (const item of expected) {
    expect(calls.get(item), `${label} disposal count`).toBe(1);
  }
}

/**
 * World-space placement of the beam cone meshes: each mesh must sit at the
 * midpoint of the model beam and point its local -Y axis along the beam.
 */
function expectBeamPlacement(scene: Object3D): void {
  // The renderer is stubbed, so update the matrices the real render would.
  scene.updateMatrixWorld(true);
  const beam: BeamStageGeometry = pointerBeamStageGeometry();
  const midpoint: Vector3 = new Vector3(
    (beam.start.x + beam.end.x) / 2,
    (beam.start.y + beam.end.y) / 2,
    (beam.start.z + beam.end.z) / 2,
  );
  const direction: Vector3 = new Vector3(
    beam.direction.x,
    beam.direction.y,
    beam.direction.z,
  ).normalize();
  const meshes: Mesh[] = beamMeshes(scene);
  expect(meshes.length).toBeGreaterThanOrEqual(2);
  for (const mesh of meshes) {
    const position: Vector3 = new Vector3();
    mesh.getWorldPosition(position);
    expect(position.distanceTo(midpoint)).toBeLessThan(1e-9);
    const quaternion: Quaternion = new Quaternion();
    mesh.getWorldQuaternion(quaternion);
    const axis: Vector3 = new Vector3(0, -1, 0).applyQuaternion(quaternion);
    expect(axis.distanceTo(direction)).toBeLessThan(1e-9);
  }
}

function planeFill(scene: Object3D, colorHex: string): Mesh | undefined {
  const expected: Color = new Color(colorHex);
  return descendantsOf(scene).find((object: Object3D): object is Mesh => {
    if (!(object instanceof Mesh)) {
      return false;
    }
    if (!(object.geometry instanceof PlaneGeometry)) {
      return false;
    }
    const material = object.material;
    return material instanceof MeshBasicMaterial && material.color.equals(expected);
  });
}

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

function pushBoxPoints(points: StagePoint[], rect: Rect, height: HeightRange): void {
  for (const layoutX of [rect.x1, rect.x2]) {
    for (const layoutY of [rect.y1, rect.y2]) {
      for (const solidZ of [height.min, height.max]) {
        points.push(toStagePoint(layoutX, layoutY, solidZ));
      }
    }
  }
}

function pushBeamRingPoints(points: StagePoint[], beam: BeamStageGeometry): void {
  const direction: StageDirection = normalizeDirection(beam.direction);
  const helper: StageDirection =
    Math.abs(direction.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const axisU: StageDirection = normalizeDirection(crossDirection(direction, helper));
  const axisV: StageDirection = crossDirection(direction, axisU);
  for (const fraction of [0, 1]) {
    const center: StagePoint = {
      x: beam.start.x + (beam.end.x - beam.start.x) * fraction,
      y: beam.start.y + (beam.end.y - beam.start.y) * fraction,
      z: beam.start.z + (beam.end.z - beam.start.z) * fraction,
    };
    const radius: number = beam.startRadius + (beam.endRadius - beam.startRadius) * fraction;
    for (let step: number = 0; step < 16; step += 1) {
      const angle: number = (step / 16) * Math.PI * 2;
      points.push({
        x: center.x + axisU.x * Math.cos(angle) * radius + axisV.x * Math.sin(angle) * radius,
        y: center.y + axisU.y * Math.cos(angle) * radius + axisV.y * Math.sin(angle) * radius,
        z: center.z + axisU.z * Math.cos(angle) * radius + axisV.z * Math.sin(angle) * radius,
      });
    }
  }
}

/**
 * Independent stage-frame extents of the casing and its fasteners, derived from
 * the casing record (outer footprint unioned with the bolt-head, nut and
 * plunger z ranges) rather than from the stage's own bounds constant.
 */
function casingHardwareBounds(): CasingStageBounds {
  const outer = POINTER_CASING.outerShell;
  const corner: StagePoint = toStagePoint(outer.rect.x1, outer.rect.y1, 0);
  const opposite: StagePoint = toStagePoint(outer.rect.x2, outer.rect.y2, 0);
  const ys: readonly number[] = [
    outer.z.min,
    outer.z.max,
    POINTER_CASING.fasteners.bolt.headFaceZ.min,
    POINTER_CASING.fasteners.bolt.headFaceZ.max,
    POINTER_CASING.fasteners.nut.faceZ.min,
    POINTER_CASING.fasteners.nut.faceZ.max,
    POINTER_CASING.buttonPlunger.z.min,
    POINTER_CASING.buttonPlunger.z.max,
  ];
  return {
    x: { min: corner.x, max: opposite.x },
    y: { min: Math.min(...ys), max: Math.max(...ys) },
    z: { min: corner.z, max: opposite.z },
  };
}

function pushStageExtentPoints(points: StagePoint[], bounds: CasingStageBounds): void {
  for (const x of [bounds.x.min, bounds.x.max]) {
    for (const y of [bounds.y.min, bounds.y.max]) {
      for (const z of [bounds.z.min, bounds.z.max]) {
        points.push({ x, y, z });
      }
    }
  }
}

/**
 * Independent world bounds of the whole model (board, casing and fasteners,
 * components, modelled features and, for Back, the truncated beam cone),
 * derived from the model data rather than from the stage's own internal bounds
 * list.
 */
function stageBounds(includeBeam: boolean): StagePoint[] {
  const points: StagePoint[] = [];
  pushBoxPoints(points, POINTER_BOARD.outline, { min: 0, max: POINTER_BOARD.thickness });
  pushStageExtentPoints(points, casingHardwareBounds());
  for (const component of POINTER_COMPONENTS) {
    pushBoxPoints(points, component.courtyard, component.height);
  }
  for (const feature of [POINTER_USB, POINTER_BUTTON_CAP, POINTER_TOF_APERTURE]) {
    pushBoxPoints(points, feature.rect, feature.height);
  }
  if (includeBeam) {
    pushBeamRingPoints(points, pointerBeamStageGeometry());
  }
  return points;
}

interface AspectCase {
  readonly label: string;
  readonly width: number;
  readonly height: number;
}

const ASPECTS: readonly AspectCase[] = [
  // The real stage host boxes at the tested breakpoints (mobile min-height is 13rem).
  { label: "320x208 stage", width: 320, height: 208 },
  { label: "358x208 stage", width: 358, height: 208 },
  { label: "670x336 stage", width: 670, height: 336 },
  { label: "320px narrow", width: 320, height: 480 },
  { label: "390px narrow", width: 390, height: 700 },
  { label: "1280px desktop", width: 1280, height: 720 },
];

async function expectCameraFits(aspect: AspectCase): Promise<void> {
  viewportSize = { width: aspect.width, height: aspect.height };
  const view = await renderStageHarness();
  const views: readonly { readonly name: PointerView; readonly button: string }[] = [
    { name: "front", button: "Front" },
    { name: "back", button: "Back" },
    { name: "top", button: "Top" },
  ];
  for (const entry of views) {
    fireEvent.click(view.getByRole("button", { name: entry.button }));
    flush();
    const camera: PerspectiveCamera = lastRenderedCamera();
    const points: readonly StagePoint[] = stageBounds(entry.name === "back");
    let maxExtent: number = 0;
    for (const point of points) {
      const projected: Vector3 = new Vector3(point.x, point.y, point.z).project(camera);
      maxExtent = Math.max(maxExtent, Math.abs(projected.x), Math.abs(projected.y));
      expect(Math.abs(projected.x), `${entry.name} x at ${aspect.label}`).toBeLessThanOrEqual(
        0.805,
      );
      expect(Math.abs(projected.y), `${entry.name} y at ${aspect.label}`).toBeLessThanOrEqual(
        0.805,
      );
      expect(projected.z, `${entry.name} depth at ${aspect.label}`).toBeGreaterThan(-1);
      expect(projected.z, `${entry.name} depth at ${aspect.label}`).toBeLessThan(1);
    }
    // The fit must also fill the frame, not just contain the model in the distance.
    expect(maxExtent, `${entry.name} fills the frame at ${aspect.label}`).toBeGreaterThan(0.7);
  }
}

beforeEach(() => {
  rendererState.fail = false;
  rendererState.failLate = false;
  rendererState.instances = 0;
  rendererState.disposed = 0;
  rendererState.forced = 0;
  rendererState.pixelRatios.length = 0;
  rendererState.lastRender = null;
  rendererState.failedGeometry = null;
  TestResizeObserver.instances.length = 0;
  viewportSize = { width: 960, height: 420 };
  installLayoutStubs();
  vi.stubGlobal("ResizeObserver", TestResizeObserver);
  applyStageTokens();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  removeLayoutStubs();
  if (ORIGINAL_DEVICE_PIXEL_RATIO === undefined) {
    Reflect.deleteProperty(window, "devicePixelRatio");
  } else {
    Object.defineProperty(window, "devicePixelRatio", ORIGINAL_DEVICE_PIXEL_RATIO);
  }
});

describe("PointerStage", () => {
  it("renders the loading state with status copy, decoration and disabled presets", () => {
    const view = renderStage({ state: "loading" });
    const stage = view.getByRole("region", { name: "Pointer model" });
    const status = view.getByRole("status");

    expect(stage).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveTextContent("Preparing the pointer model…");
    expect(status).toHaveTextContent(
      "The 3D view is starting. The model notes stay available while it loads.",
    );
    const decorative = status.querySelectorAll("[aria-hidden='true']");
    expect(decorative).toHaveLength(2);
    expect(decorative[0]?.tagName).toBe("SPAN");
    expect(decorative[1]?.querySelectorAll("span")).toHaveLength(2);

    for (const name of ["Front", "Back", "Top", "Reset view"]) {
      expect(view.getByRole("button", { name })).toBeDisabled();
    }
    expect(view.getByRole("button", { name: "Front" })).toHaveAttribute("aria-pressed", "true");
    expect(view.getByRole("button", { name: "Reset view" })).not.toHaveAttribute("aria-pressed");
    expect(view.getByText("Starting the 3D view")).toBeInTheDocument();
  });

  it("renders the ready presets with pressed state and forwards view and reset handlers", () => {
    const onView = vi.fn();
    const onReset = vi.fn();
    const view = renderStage({ state: "ready", onView, onReset });

    const front = view.getByRole("button", { name: "Front" });
    expect(front).toBeEnabled();
    expect(front).toHaveAttribute("aria-pressed", "true");
    expect(view.getByRole("button", { name: "Back" })).toHaveAttribute("aria-pressed", "false");
    expect(view.getByRole("button", { name: "Top" })).toHaveAttribute("aria-pressed", "false");
    expect(view.getByRole("button", { name: "Reset view" })).not.toHaveAttribute("aria-pressed");

    fireEvent.click(view.getByRole("button", { name: "Back" }));
    fireEvent.click(view.getByRole("button", { name: "Top" }));
    fireEvent.click(view.getByRole("button", { name: "Reset view" }));

    expect(onView.mock.calls).toEqual([["back"], ["top"]]);
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("renders the unavailable fallback as an alert with the five facts and a retry action", () => {
    const onRetry = vi.fn();
    const view = renderStage({ state: "unavailable", onRetry });

    const alert = view.getByRole("alert");
    expect(alert).toHaveAttribute("aria-labelledby");
    expect(
      view.getByRole("heading", { level: 2, name: "3D view unavailable" }),
    ).toBeInTheDocument();
    expect(
      view.getByText(
        "This browser couldn't start the interactive model. The essentials of the pointer layout:",
      ),
    ).toBeInTheDocument();
    const facts = [...view.container.querySelectorAll("li")].map(
      (item: HTMLElement): string => item.textContent ?? "",
    );
    expect(facts).toEqual([
      "Board 160 × 55 mm in a 166 × 61 mm two-shell casing, 4× M2.5 hex bolts",
      "ToF emitter (U3) on the back side, far left; beam exits the back shell through a Ø5 mm hole",
      "Thumb button SW1 left of the ESP32, clear board below; case plunger through the front shell",
      "ESP32 DevKit V1 on the front right, USB at the edge; USB opening in the front shell",
      "Passives C4, R1, R2 above the ESP32; C1–C3 decoupling near the sensors inside the front shell",
    ]);
    expect(view.queryByRole("status")).toBeNull();
    expect(view.getByRole("button", { name: "Back" })).toBeDisabled();
    expect(view.getByText("Static summary · provisional handheld layout")).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("keeps the figure described by the summary and swaps the view description and caption", () => {
    const front = renderStage({ state: "ready", view: "front" });
    expect(front.getByRole("figure")).toHaveAttribute("aria-describedby", "pointer-stage-summary");
    expect(front.container.querySelector("#pointer-stage-description")).toHaveTextContent(
      "shown from the front",
    );
    expect(front.container.querySelector("#pointer-stage-summary")).toHaveTextContent(
      "shown from the front",
    );
    expectCasingOutlineSuffix(front.container);
    expect(front.getByText("Front view · provisional handheld layout")).toBeInTheDocument();
    front.unmount();

    const back = renderStage({ state: "ready", view: "back" });
    expect(back.container.querySelector("#pointer-stage-description")).toHaveTextContent(
      "tilted to show its back face",
    );
    expect(back.container.querySelector("#pointer-stage-description")).toHaveTextContent(
      "perpendicularly out of the back face",
    );
    expect(back.container.querySelector("#pointer-stage-summary")).toHaveTextContent(
      "shown from the back at a slight tilt",
    );
    expectCasingOutlineSuffix(back.container);
    expect(back.getByText("Back view · provisional handheld layout")).toBeInTheDocument();
    back.unmount();

    const top = renderStage({ state: "ready", view: "top" });
    expect(top.container.querySelector("#pointer-stage-description")).toHaveTextContent(
      "seen in plan",
    );
    expectCasingOutlineSuffix(top.container);
    expect(top.getByText("Top view · provisional handheld layout")).toBeInTheDocument();
  });

  it("starts the scene, enables the presets and switches views once ready", async () => {
    const view = await renderStageHarness();

    const canvas = view.container.querySelector("canvas");
    expect(canvas).not.toBeNull();
    expect(canvas).not.toHaveAttribute("hidden");
    expect(canvas).toHaveAttribute("role", "img");
    expect(canvas).toHaveAttribute("aria-describedby", "pointer-stage-description");
    expect(canvas).toHaveAttribute("aria-label", "Pointer model, Front view");
    expect(view.queryByRole("status")).toBeNull();
    expect(view.getByRole("region", { name: "Pointer model" })).not.toHaveAttribute("aria-busy");
    expect(view.container.querySelector('[data-label="front:dimension-width"]')).toHaveTextContent(
      "160 mm",
    );

    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();

    expect(view.getByRole("button", { name: "Back" })).toHaveAttribute("aria-pressed", "true");
    expect(view.getByRole("button", { name: "Front" })).toHaveAttribute("aria-pressed", "false");
    expect(view.getByText("Back view · provisional handheld layout")).toBeInTheDocument();
    expect(canvas).toHaveAttribute("aria-label", "Pointer model, Back view");
    expect(view.container.querySelector('[data-label="back:beam-out"]')).toHaveTextContent(
      "beam out the back face",
    );
  });

  it("reports unavailable when the renderer cannot start and recovers on retry", async () => {
    rendererState.fail = true;
    const view = render(() => <StageHarness />);

    await waitFor(() => {
      expect(view.getByRole("alert")).toBeInTheDocument();
    });
    expect(view.getByRole("button", { name: "Front" })).toBeDisabled();

    rendererState.fail = false;
    fireEvent.click(view.getByRole("button", { name: "Try again" }));
    flush();

    await waitFor(() => {
      expect(view.getByRole("button", { name: "Front" })).toBeEnabled();
    });
    expect(view.queryByRole("alert")).toBeNull();
    expect(view.container.querySelector("canvas")).not.toHaveAttribute("hidden");
  });

  for (const aspect of ASPECTS) {
    it(`fits the whole model inside the 0.8 NDC margin at ${aspect.label}`, async () => {
      await expectCameraFits(aspect);
    });
  }

  it("keeps the casing and fastener extents inside the fitted frame", async () => {
    viewportSize = { width: 320, height: 208 };
    const view = await renderStageHarness();
    const corners: StagePoint[] = [];
    pushStageExtentPoints(corners, casingHardwareBounds());
    const views: readonly { readonly name: PointerView; readonly button: string }[] = [
      { name: "front", button: "Front" },
      { name: "back", button: "Back" },
      { name: "top", button: "Top" },
    ];
    for (const entry of views) {
      fireEvent.click(view.getByRole("button", { name: entry.button }));
      flush();
      const camera: PerspectiveCamera = lastRenderedCamera();
      for (const corner of corners) {
        const projected: Vector3 = new Vector3(corner.x, corner.y, corner.z).project(camera);
        expect(Math.abs(projected.x), `${entry.name} casing x`).toBeLessThanOrEqual(0.805);
        expect(Math.abs(projected.y), `${entry.name} casing y`).toBeLessThanOrEqual(0.805);
      }
    }
  });

  it("shows the beam cone and through-board ghost edges only in the Back view", async () => {
    const view = await renderStageHarness();

    const assertBackOnly = (expectedBack: boolean): void => {
      const scene: Object3D = lastRenderedScene();
      const beams: Mesh[] = beamMeshes(scene);
      expect(beams.length).toBeGreaterThanOrEqual(2);
      for (const mesh of beams) {
        expect(effectiveVisible(mesh)).toBe(expectedBack);
      }
      const ghosts: LineSegments[] = ghostEdges(scene);
      expect(ghosts.length).toBeGreaterThan(0);
      for (const ghost of ghosts) {
        expect(effectiveVisible(ghost)).toBe(expectedBack);
      }
    };

    assertBackOnly(false);
    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();
    assertBackOnly(true);
    // Visibility alone would miss a cone anchored or aimed somewhere else.
    expectBeamPlacement(lastRenderedScene());
    fireEvent.click(view.getByRole("button", { name: "Top" }));
    flush();
    assertBackOnly(false);
  });

  it("shows SW1's cap and the USB shell only in front-facing views and ghosts the USB in Back", async () => {
    const view = await renderStageHarness();

    const assertFrontDetails = (expectedFront: boolean): void => {
      const scene: Object3D = lastRenderedScene();
      const cap: Mesh | undefined = thumbCapMesh(scene);
      if (cap === undefined) {
        throw new Error("missing SW1 thumb cap in the scene");
      }
      expect(effectiveVisible(cap)).toBe(expectedFront);
      const usb: Mesh | undefined = usbConnectorMesh(scene);
      if (usb === undefined) {
        throw new Error("missing USB connector shell in the scene");
      }
      expect(effectiveVisible(usb)).toBe(expectedFront);
      const usbGhost: LineSegments | undefined = usbGhostEdges(scene);
      if (usbGhost === undefined) {
        throw new Error("missing dashed USB ghost edges in the scene");
      }
      expect(effectiveVisible(usbGhost)).toBe(!expectedFront);
    };

    assertFrontDetails(true);
    fireEvent.click(view.getByRole("button", { name: "Top" }));
    flush();
    assertFrontDetails(true);
    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();
    assertFrontDetails(false);
  });

  it("draws both casing shells as dashed outlines on the outer footprint", async () => {
    await renderStageHarness();
    const scene: Object3D = lastRenderedScene();
    const outer = POINTER_CASING.outerShell;
    const width: number = outer.rect.x2 - outer.rect.x1;
    const depth: number = outer.rect.y2 - outer.rect.y1;
    const shells: readonly { readonly name: string; readonly z: HeightRange }[] = [
      { name: "front", z: POINTER_CASING.frontShell.z },
      { name: "back", z: POINTER_CASING.backShell.z },
    ];
    for (const shell of shells) {
      const height: number = shell.z.max - shell.z.min;
      const matches: Mesh[] = boxMeshes(scene).filter((mesh: Mesh): boolean => {
        const geometry = mesh.geometry;
        if (!(geometry instanceof BoxGeometry)) {
          return false;
        }
        const parameters = geometry.parameters;
        return (
          Math.abs(parameters.width - width) < 1e-9 &&
          Math.abs(parameters.height - height) < 1e-9 &&
          Math.abs(parameters.depth - depth) < 1e-9
        );
      });
      expect(matches, `${shell.name} shell`).toHaveLength(1);
      const shellMesh: Mesh = firstOf(matches, `${shell.name} shell`);
      const position: Vector3 = worldPositionOf(scene, shellMesh);
      expect(position.x).toBeCloseTo(0, 9);
      expect(position.y).toBeCloseTo((shell.z.min + shell.z.max) / 2, 9);
      expect(position.z).toBeCloseTo(0, 9);
      const edges: LineSegments[] = shellMesh.children.filter(
        (child: Object3D): child is LineSegments => child instanceof LineSegments,
      );
      const edge: LineSegments = firstOf(edges, `${shell.name} shell edges`);
      expect(edge.material).toBeInstanceOf(LineDashedMaterial);
    }
  });

  it("draws the Ø5 ToF hole tube and both rings on the back wall at the beam axis", async () => {
    await renderStageHarness();
    const scene: Object3D = lastRenderedScene();
    const hole = POINTER_CASING.tofBeamHole;
    const tube: Mesh = tofHoleTubeMesh(scene);
    const center: StagePoint = toStagePoint(
      hole.center.x,
      hole.center.y,
      (hole.z.min + hole.z.max) / 2,
    );
    expect(center).toEqual({ x: -57, y: -11, z: -0.5 });
    const position: Vector3 = worldPositionOf(scene, tube);
    expect(position.x).toBeCloseTo(center.x, 9);
    expect(position.y).toBeCloseTo(center.y, 9);
    expect(position.z).toBeCloseTo(center.z, 9);

    const ringMeshes: Line[] = tofHoleRings(scene);
    expect(ringMeshes).toHaveLength(2);
    const ringY: number[] = uniqueRounded(
      ringMeshes.map((ring: Line): number => ring.geometry.getAttribute("position").getY(0)),
    );
    expect(ringY).toEqual([hole.z.min, hole.z.max]);
  });

  it("draws the button opening rings and the case plunger through the front shell", async () => {
    await renderStageHarness();
    const scene: Object3D = lastRenderedScene();
    const opening = POINTER_CASING.buttonOpening;
    const plunger = POINTER_CASING.buttonPlunger;
    const plungerMesh: Mesh = buttonPlungerMesh(scene);
    const plungerCenter: StagePoint = toStagePoint(
      plunger.center.x,
      plunger.center.y,
      (plunger.z.min + plunger.z.max) / 2,
    );
    expect(plungerCenter.x).toBe(3);
    expect(plungerCenter.y).toBeCloseTo(12.85, 12);
    expect(plungerCenter.z).toBe(7.5);
    expect(effectiveVisible(plungerMesh)).toBe(true);
    const plungerPosition: Vector3 = worldPositionOf(scene, plungerMesh);
    expect(
      plungerPosition.distanceTo(
        new Vector3(plungerCenter.x, plungerCenter.y, plungerCenter.z),
      ),
    ).toBeLessThan(1e-9);

    const plungerGeometry = plungerMesh.geometry;
    if (!(plungerGeometry instanceof CylinderGeometry)) {
      throw new Error("the case plunger is not a cylinder");
    }
    const plungerHeight: number = plungerGeometry.parameters.height;
    const plungerTop: number = plungerPosition.y + plungerHeight / 2;
    const plungerBottom: number = plungerPosition.y - plungerHeight / 2;
    // The cap protrudes 2.0 mm beyond the front shell outer face, level with
    // the nut tops, and starts at the SW1 cap.
    expect(plungerTop).toBeCloseTo(plunger.z.max, 12);
    expect(plungerTop).toBeCloseTo(17.6, 12);
    expect(plungerTop).toBeGreaterThan(POINTER_CASING.outerShell.z.max);
    expect(plungerTop).toBeCloseTo(POINTER_CASING.fasteners.nut.faceZ.max, 12);
    expect(plungerBottom).toBeCloseTo(plunger.z.min, 12);
    expect(plungerBottom).toBeCloseTo(POINTER_BUTTON_CAP.height.max, 12);

    const ringMeshes: Line[] = buttonOpeningRings(scene);
    expect(ringMeshes).toHaveLength(2);
    const ringY: number[] = uniqueRounded(
      ringMeshes.map((ring: Line): number => ring.geometry.getAttribute("position").getY(0)),
    );
    expect(ringY).toEqual([opening.z.min, opening.z.max]);
    // The plunger passes through the opening and stands proud of the shell.
    expect(plunger.z.min).toBeLessThanOrEqual(opening.z.min);
    expect(plunger.z.max).toBeGreaterThan(opening.z.max);
  });

  it("draws the USB opening outline on the front shell's +x wall", async () => {
    await renderStageHarness();
    const scene: Object3D = lastRenderedScene();
    const opening = POINTER_CASING.usbOpening;
    const outline: Line = usbOpeningOutline(scene);
    const positions = outline.geometry.getAttribute("position");
    const corner: StagePoint = toStagePoint(opening.x.max, opening.y.min, opening.z.min);
    const opposite: StagePoint = toStagePoint(opening.x.max, opening.y.max, opening.z.max);
    expect(uniqueRounded(axisValues(positions, "y"))).toEqual([corner.y, opposite.y]);
    expect(uniqueRounded(axisValues(positions, "z"))).toEqual([corner.z, opposite.z]);
  });

  it("places six-sided bolt heads and nuts with a bore, and board hole plugs, at H1-H4", async () => {
    await renderStageHarness();
    const scene: Object3D = lastRenderedScene();
    const bolt = POINTER_CASING.fasteners.bolt;
    const nut = POINTER_CASING.fasteners.nut;
    const { heads, nuts, bores, plugs }: FastenerMeshes = fastenerMeshes(scene);
    expect(heads).toHaveLength(POINTER_MOUNTING_HOLES.length);
    expect(nuts).toHaveLength(POINTER_MOUNTING_HOLES.length);
    expect(bores).toHaveLength(POINTER_MOUNTING_HOLES.length);
    expect(plugs).toHaveLength(POINTER_MOUNTING_HOLES.length);

    const headY: number = (bolt.headFaceZ.min + bolt.headFaceZ.max) / 2;
    const nutY: number = (nut.faceZ.min + nut.faceZ.max) / 2;
    for (const hole of POINTER_MOUNTING_HOLES) {
      const center: StagePoint = toStagePoint(hole.origin.x, hole.origin.y, 0);
      const atCenter = (meshes: readonly Mesh[], label: string): Mesh =>
        firstOf(
          meshes.filter((mesh: Mesh): boolean => {
            const position: Vector3 = worldPositionOf(scene, mesh);
            return (
              Math.abs(position.x - center.x) < 1e-9 &&
              Math.abs(position.z - center.z) < 1e-9
            );
          }),
          `${hole.ref} ${label}`,
        );

      const head: Mesh = atCenter(heads, "bolt head");
      expect(worldPositionOf(scene, head).y).toBeCloseTo(headY, 9);
      expect(worldPositionOf(scene, head).y - bolt.headHeight / 2).toBeCloseTo(
        bolt.headFaceZ.min,
        9,
      );
      expect(worldPositionOf(scene, head).y + bolt.headHeight / 2).toBeCloseTo(
        bolt.headFaceZ.max,
        9,
      );
      const nutMesh: Mesh = atCenter(nuts, "nut");
      expect(worldPositionOf(scene, nutMesh).y).toBeCloseTo(nutY, 9);
      const bore: Mesh = atCenter(bores, "nut bore");
      expect(worldPositionOf(scene, bore).y).toBeCloseTo(nutY, 9);
      const plug: Mesh = atCenter(plugs, "board hole plug");
      expect(worldPositionOf(scene, plug).y).toBeCloseTo(POINTER_BOARD.thickness / 2, 9);
      const plugMaterial = plug.material;
      expect(plugMaterial).toBeInstanceOf(MeshBasicMaterial);
      if (plugMaterial instanceof MeshBasicMaterial) {
        expect(plugMaterial.color.equals(new Color(stageToken("--stage-bg")))).toBe(true);
      }
    }
  });

  it("hides the front-shell details in Back and keeps the back-shell hardware visible", async () => {
    const view = await renderStageHarness();

    const assertVisibility = (expectedFront: boolean): void => {
      const scene: Object3D = lastRenderedScene();
      const fasteners: FastenerMeshes = fastenerMeshes(scene);
      const frontDetails: Object3D[] = [
        buttonPlungerMesh(scene),
        ...buttonOpeningRings(scene),
        usbOpeningOutline(scene),
        ...fasteners.nuts,
        ...fasteners.bores,
      ];
      // Plunger + two button rings + USB outline + four nuts + four bores.
      expect(frontDetails).toHaveLength(12);
      for (const object of frontDetails) {
        expect(effectiveVisible(object), "front-shell detail").toBe(expectedFront);
      }
      const backDetails: Object3D[] = [
        tofHoleTubeMesh(scene),
        ...tofHoleRings(scene),
        ...fasteners.heads,
        ...fasteners.plugs,
      ];
      // ToF tube + two ToF rings + four bolt heads + four board hole plugs.
      expect(backDetails).toHaveLength(11);
      for (const object of backDetails) {
        expect(effectiveVisible(object), "back-side hardware").toBe(true);
      }
    };

    assertVisibility(true);
    fireEvent.click(view.getByRole("button", { name: "Top" }));
    flush();
    assertVisibility(true);
    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();
    assertVisibility(false);
    fireEvent.click(view.getByRole("button", { name: "Front" }));
    flush();
    assertVisibility(true);
  });

  it("fills the front zone from the front-zone token in Front and Top and hides it in Back", async () => {
    const view = await renderStageHarness();
    const fill: Mesh | undefined = planeFill(
      lastRenderedScene(),
      stageToken("--stage-front-zone"),
    );
    expect(fill).toBeDefined();
    expect(effectiveVisible(fill as Mesh)).toBe(true);

    fireEvent.click(view.getByRole("button", { name: "Top" }));
    flush();

    expect(effectiveVisible(fill as Mesh)).toBe(true);

    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();

    expect(effectiveVisible(fill as Mesh)).toBe(false);
  });

  it("labels the USB edge on the Front view only", async () => {
    const view = await renderStageHarness();
    const usb = view.container.querySelector('[data-label="front:usb"]');
    expect(usb).not.toBeNull();
    expect(usb).toHaveTextContent("USB");

    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();

    expect(view.container.querySelector('[data-label="front:usb"]')).toBeNull();
    expect(view.container.querySelector('[data-label="back:usb"]')).toBeNull();
  });

  it("keeps placed labels inside the safe area, collision-free, and hides the rest when narrow", async () => {
    // 320 x 208 is the mobile stage viewport: 320 px wide, `min-height: 13rem`.
    viewportSize = { width: 320, height: 208 };
    const view = await renderStageHarness();
    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();

    const labels: HTMLElement[] = [
      ...view.container.querySelectorAll<HTMLElement>("[data-label]"),
    ];
    expect(labels.length).toBeGreaterThan(0);
    const padX: number = Math.max(8, 320 * 0.02);
    const padY: number = Math.max(6, 208 * 0.025);
    const placed: { left: number; right: number; top: number; bottom: number }[] = [];
    const hidden: HTMLElement[] = [];
    for (const label of labels) {
      if (label.hidden) {
        hidden.push(label);
        continue;
      }
      const centerX: number =
        (Number.parseFloat(label.style.getPropertyValue("--label-x")) / 100) * 320 +
        Number.parseFloat(label.style.getPropertyValue("--label-dx"));
      const centerY: number =
        (Number.parseFloat(label.style.getPropertyValue("--label-y")) / 100) * 208 +
        Number.parseFloat(label.style.getPropertyValue("--label-dy"));
      const rect = {
        left: centerX - LABEL_WIDTH / 2,
        right: centerX + LABEL_WIDTH / 2,
        top: centerY - LABEL_HEIGHT / 2,
        bottom: centerY + LABEL_HEIGHT / 2,
      };
      expect(rect.left, `${label.dataset.label} left`).toBeGreaterThanOrEqual(padX - 1e-6);
      expect(rect.right, `${label.dataset.label} right`).toBeLessThanOrEqual(320 - padX + 1e-6);
      expect(rect.top, `${label.dataset.label} top`).toBeGreaterThanOrEqual(padY - 1e-6);
      expect(rect.bottom, `${label.dataset.label} bottom`).toBeLessThanOrEqual(208 - padY + 1e-6);
      for (const other of placed) {
        const overlaps: boolean =
          rect.left < other.right + 4 &&
          rect.right + 4 > other.left &&
          rect.top < other.bottom + 4 &&
          rect.bottom + 4 > other.top;
        expect(overlaps, `${label.dataset.label} overlaps a placed label`).toBe(false);
      }
      placed.push(rect);
    }
    expect(hidden.length).toBeGreaterThan(0);
    const hiddenKey: string | undefined = hidden[0]?.dataset.label;
    expect(hiddenKey).toBeDefined();

    viewportSize = { width: 1280, height: 720 };
    TestResizeObserver.instances.at(-1)?.trigger();
    flush();

    expect(view.container.querySelector(`[data-label="${hiddenKey as string}"]`)).not.toBeNull();
    const placedAgain = view.container.querySelector<HTMLElement>(
      `[data-label="${hiddenKey as string}"]`,
    );
    expect(placedAgain?.hidden).toBe(false);
  });

  it("updates the pixel ratio on resize and caps it at 2", async () => {
    await renderStageHarness();
    const observer: TestResizeObserver | undefined = TestResizeObserver.instances.at(-1);
    expect(observer).toBeDefined();
    rendererState.pixelRatios.length = 0;

    setDevicePixelRatio(3);
    observer?.trigger();
    expect(rendererState.pixelRatios.at(-1)).toBe(2);

    setDevicePixelRatio(1.25);
    observer?.trigger();
    expect(rendererState.pixelRatios.at(-1)).toBe(1.25);
  });

  it("reports Unavailable on webglcontextlost and retries into a fresh scene", async () => {
    const view = await renderStageHarness();
    const canvas = view.container.querySelector<HTMLCanvasElement>("canvas");
    if (canvas === null) {
      throw new Error("missing stage canvas");
    }
    expect(rendererState.instances).toBe(1);

    fireEvent(canvas, new Event("webglcontextlost", { cancelable: true }));
    flush();

    expect(view.getByRole("alert")).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Front" })).toBeDisabled();
    expect(canvas).toHaveAttribute("hidden");

    fireEvent.click(view.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(view.getByRole("button", { name: "Front" })).toBeEnabled();
    });

    // The lost scene is disposed before the replacement starts.
    expect(rendererState.instances).toBe(2);
    expect(rendererState.disposed).toBe(1);
    expect(rendererState.forced).toBe(1);
    expect(view.container.querySelectorAll("canvas")).toHaveLength(1);
    const nextCanvas = view.container.querySelector<HTMLCanvasElement>("canvas");
    expect(nextCanvas).not.toBe(canvas);
    expect(nextCanvas).not.toHaveAttribute("hidden");
  });

  it("disposes exactly the scene's geometries and materials when unmounted", async () => {
    const audit: DisposalAudit = auditDisposal();
    const view = await renderStageHarness();
    const expected: SceneResources = sceneResources(lastRenderedScene());

    expect(rendererState.instances).toBe(1);
    // The scene really contains a substantial resource set to account for.
    expect(expected.geometries.size).toBeGreaterThan(10);
    expect(expected.materials.size).toBeGreaterThan(5);

    view.unmount();

    expect(rendererState.disposed).toBe(1);
    expect(rendererState.forced).toBe(1);
    expectDisposedExactlyOnce(audit.geometries, expected.geometries, "geometry");
    expectDisposedExactlyOnce(audit.materials, expected.materials, "material");
    expect(view.container.querySelector("canvas")).toBeNull();
  });

  it("cleans up every attached resource when setup fails and recovers on retry", async () => {
    const audit: DisposalAudit = auditDisposal();
    const attached: SceneResources = auditAttachments();
    rendererState.failLate = true;
    const view = render(() => <StageHarness />);

    await waitFor(() => {
      expect(view.getByRole("alert")).toBeInTheDocument();
    });

    expect(rendererState.instances).toBe(1);
    expect(rendererState.disposed).toBe(1);
    expect(rendererState.forced).toBe(1);
    expect(attached.geometries.size).toBeGreaterThan(10);
    expect(attached.materials.size).toBeGreaterThan(5);
    expectDisposedExactlyOnce(audit.geometries, attached.geometries, "geometry");
    expectDisposedExactlyOnce(audit.materials, attached.materials, "material");
    // The throwing PlaneGeometry constructor never returned its instance to the
    // component, so that one geometry was never wired in or tracked. It holds no
    // GPU resource; every attached resource above was disposed.
    const orphan: BufferGeometry | null = rendererState.failedGeometry;
    expect(orphan).not.toBeNull();
    if (orphan !== null) {
      expect(attached.geometries.has(orphan)).toBe(false);
      expect(audit.geometries.has(orphan)).toBe(false);
    }
    expect(view.container.querySelector("canvas")).toBeNull();

    rendererState.failLate = false;
    fireEvent.click(view.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(view.getByRole("button", { name: "Front" })).toBeEnabled();
    });
    expect(view.container.querySelector("canvas")).not.toBeNull();
  });

  it("does not steal focus on the initial load, ready or failed", async () => {
    const ready = await renderStageHarness();
    expect(document.activeElement).toBe(document.body);
    ready.unmount();

    rendererState.fail = true;
    const failed = render(() => <StageHarness />);
    await waitFor(() => {
      expect(failed.getByRole("alert")).toBeInTheDocument();
    });
    expect(document.activeElement).toBe(document.body);
  });

  it("moves focus to the heading after a successful retry and to Try again after a failed one", async () => {
    rendererState.fail = true;
    const view = render(() => <StageHarness />);
    await waitFor(() => {
      expect(view.getByRole("alert")).toBeInTheDocument();
    });

    fireEvent.click(view.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(view.getByRole("button", { name: "Try again" })).toHaveFocus();
    });

    rendererState.fail = false;
    fireEvent.click(view.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(view.getByRole("heading", { level: 2, name: "Pointer model" })).toHaveFocus();
    });
  });

  it("starts the scene and visits every view without Solid diagnostics", async () => {
    const { artifact } = await captureArtifact(
      async () => {
        const view = await renderStageHarness();
        for (const name of ["Back", "Top", "Front"]) {
          fireEvent.click(view.getByRole("button", { name }));
          flush();
        }
        fireEvent.click(view.getByRole("button", { name: "Reset view" }));
        flush();
        view.unmount();
      },
      { scenario: "pointer-stage-views", attribution: false },
    );

    // The capture really ran (meta present, time measured) and saw no diagnostics.
    expect(artifact.scenario).toBe("pointer-stage-views");
    expect(artifact.attribution).toBeNull();
    expect(artifact.durationMs).toBeGreaterThan(0);
    expect(artifact.diagnostics).toEqual([]);
  });
});
