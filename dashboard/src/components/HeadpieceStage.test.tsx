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
  GridHelper,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  LineSegments,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Vector3,
} from "three";
import type {
  CasingBolt,
  CasingBosses,
  CasingBox,
  CasingStageBounds,
  HeadpieceCableTail,
  HeadpieceComponent,
  HeadpieceView,
  HeightRange,
  Point2,
  Rect,
  StagePoint,
} from "../lib/headpiece-model";
import {
  HEADPIECE_BOARD,
  HEADPIECE_CAMERA,
  HEADPIECE_CAMERA_CABLE,
  HEADPIECE_CASING,
  HEADPIECE_COMPONENTS,
  HEADPIECE_ESP32_CABLE,
  HEADPIECE_MOUNTING_HOLES,
  HEADPIECE_U1_USB,
  casingStageBounds,
  headpieceComponent,
  headpieceShellStageBounds,
  strapKeeperStageBounds,
  toStagePoint,
} from "../lib/headpiece-model";
import type { HeadpieceStageState } from "./HeadpieceStage";
import { HeadpieceStage } from "./HeadpieceStage";

// The real Three.js scene needs WebGL, which jsdom cannot provide. Keep every
// real Three.js class and replace only the renderer, so the component's scene
// setup, camera fitting, view switching, projection and disposal really run.
// The renderer records the last rendered scene and camera so the tests can
// assert the actual 3D output independently.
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
  // Source geometry passed to every EdgesGeometry (attached or temporary).
  edgesSources: new Set<unknown>(),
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
  // A late failure: the plane geometry is first built for the camera zone
  // fill, after the board, components, camera assembly and casing exist.
  class TestPlaneGeometry extends actual.PlaneGeometry {
    constructor(width?: number, height?: number, widthSegments?: number, heightSegments?: number) {
      super(width, height, widthSegments, heightSegments);
      if (rendererState.failLate) {
        rendererState.failedGeometry = this;
        throw new Error("late scene construction failure");
      }
    }
  }
  // Records the source volume of every edge outline, including temporary
  // bounding boxes that are disposed without ever being attached to the scene.
  class TestEdgesGeometry extends actual.EdgesGeometry {
    constructor(
      geometry?: import("three").BufferGeometry,
      thresholdAngle?: number,
    ) {
      super(geometry, thresholdAngle);
      rendererState.edgesSources.add(geometry);
    }
  }
  return {
    ...actual,
    WebGLRenderer: TestWebGLRenderer,
    PlaneGeometry: TestPlaneGeometry,
    EdgesGeometry: TestEdgesGeometry,
  };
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
  readonly state?: HeadpieceStageState;
  readonly view?: HeadpieceView;
  readonly attempt?: number;
  readonly onView?: (view: HeadpieceView) => void;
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
  return render(() => <HeadpieceStage {...props} />);
}

/** Mirrors the route's state machine so the real scene transitions are observed. */
function StageHarness(): JSX.Element {
  const [state, setState] = createSignal<HeadpieceStageState>("loading");
  const [view, setView] = createSignal<HeadpieceView>("front");
  const [attempt, setAttempt] = createSignal<number>(0);
  return (
    <HeadpieceStage
      state={state()}
      view={view()}
      attempt={attempt()}
      onView={(next: HeadpieceView) => setView(next)}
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

function boxMeshes(scene: Object3D): Mesh[] {
  return descendantsOf(scene).filter(
    (object: Object3D): object is Mesh =>
      object instanceof Mesh && object.geometry instanceof BoxGeometry,
  );
}

function flatLines(scene: Object3D): Line[] {
  return descendantsOf(scene).filter(
    (object: Object3D): object is Line =>
      object instanceof Line && !(object instanceof LineSegments),
  );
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

function rectCenter(rect: Rect): Point2 {
  return { x: (rect.x1 + rect.x2) / 2, y: (rect.y1 + rect.y2) / 2 };
}

function componentByRef(ref: string): HeadpieceComponent {
  const component: HeadpieceComponent | undefined = headpieceComponent(ref);
  if (component === undefined) {
    throw new Error(`missing headpiece component ${ref}`);
  }
  return component;
}

function componentCenter(component: HeadpieceComponent): Vector3 {
  const center: Point2 = rectCenter(component.body);
  const stage: StagePoint = toStagePoint(
    center.x,
    center.y,
    (component.height.min + component.height.max) / 2,
  );
  return new Vector3(stage.x, stage.y, stage.z);
}

function componentMeshes(scene: Object3D, ref: string): Mesh[] {
  const component: HeadpieceComponent = componentByRef(ref);
  const width: number = component.body.x2 - component.body.x1;
  const height: number = component.height.max - component.height.min;
  const depth: number = component.body.y2 - component.body.y1;
  const center: Vector3 = componentCenter(component);
  return boxMeshes(scene).filter((mesh: Mesh): boolean => {
    if (!(mesh.geometry instanceof BoxGeometry)) {
      return false;
    }
    const parameters = mesh.geometry.parameters;
    return (
      Math.abs(parameters.width - width) < 1e-9 &&
      Math.abs(parameters.height - height) < 1e-9 &&
      Math.abs(parameters.depth - depth) < 1e-9 &&
      mesh.position.distanceTo(center) < 1e-9
    );
  });
}

function componentMesh(scene: Object3D, ref: string): Mesh {
  const matches: Mesh[] = componentMeshes(scene, ref);
  const first: Mesh | undefined = matches[0];
  if (first === undefined) {
    throw new Error(`missing component mesh ${ref}`);
  }
  if (matches.length !== 1) {
    throw new Error(`ambiguous component mesh ${ref}`);
  }
  return first;
}

/** The dashed hidden-side ghost drawn at a component's place. */
function ghostAt(scene: Object3D, position: Vector3): LineSegments | undefined {
  return descendantsOf(scene).find((object: Object3D): object is LineSegments => {
    if (!(object instanceof LineSegments)) {
      return false;
    }
    const material = object.material;
    return (
      material instanceof LineDashedMaterial &&
      material.depthTest === false &&
      object.position.distanceTo(position) < 1e-9
    );
  });
}

/** All dashed line segments at an absolute position in the scene (solid or ghost). */
function dashedLineSegmentsAt(scene: Object3D, position: Vector3): LineSegments[] {
  return descendantsOf(scene).filter((object: Object3D): object is LineSegments => {
    if (!(object instanceof LineSegments)) {
      return false;
    }
    return (
      object.material instanceof LineDashedMaterial &&
      object.position.distanceTo(position) < 1e-9
    );
  });
}

/** Solid outline line segments attached as children of a mesh. */
function solidRimsOf(mesh: Mesh): LineSegments[] {
  return mesh.children.filter(
    (child: Object3D): child is LineSegments =>
      child instanceof LineSegments && child.material instanceof LineBasicMaterial,
  );
}

function boxAt(scene: Object3D, width: number, height: number, depth: number, center: Vector3): Mesh {
  const matches: Mesh[] = boxMeshes(scene).filter((mesh: Mesh): boolean => {
    if (!(mesh.geometry instanceof BoxGeometry)) {
      return false;
    }
    const parameters = mesh.geometry.parameters;
    return (
      Math.abs(parameters.width - width) < 1e-9 &&
      Math.abs(parameters.height - height) < 1e-9 &&
      Math.abs(parameters.depth - depth) < 1e-9 &&
      mesh.position.distanceTo(center) < 1e-9
    );
  });
  const first: Mesh | undefined = matches[0];
  if (first === undefined) {
    throw new Error(`missing box ${width}x${height}x${depth}`);
  }
  if (matches.length !== 1) {
    throw new Error(`ambiguous box ${width}x${height}x${depth}`);
  }
  return first;
}

function planeFills(scene: Object3D, colorHex: string): Mesh[] {
  const expected: Color = new Color(colorHex);
  return descendantsOf(scene).filter((object: Object3D): object is Mesh => {
    if (!(object instanceof Mesh) || !(object.geometry instanceof PlaneGeometry)) {
      return false;
    }
    const material = object.material;
    return material instanceof MeshBasicMaterial && material.color.equals(expected);
  });
}

function casingBoxCenter(box: CasingBox): Vector3 {
  const bounds: CasingStageBounds = casingStageBounds(box);
  return new Vector3(
    (bounds.x.min + bounds.x.max) / 2,
    (bounds.y.min + bounds.y.max) / 2,
    (bounds.z.min + bounds.z.max) / 2,
  );
}

function openingOutlines(scene: Object3D, stageX: number): Line[] {
  return flatLines(scene).filter((line: Line): boolean => {
    const positions = line.geometry.getAttribute("position");
    if (positions.count !== 5) {
      return false;
    }
    for (let index: number = 0; index < positions.count; index += 1) {
      if (Math.abs(positions.getX(index) - stageX) > 1e-9) {
        return false;
      }
    }
    return true;
  });
}

function apertureRings(scene: Object3D): Line[] {
  const aperture = HEADPIECE_CASING.cameraAperture;
  const center: StagePoint = toStagePoint(aperture.center.x, aperture.center.y, 0);
  return rings(scene, {
    points: 49,
    radius: aperture.diameter / 2,
    centerX: center.x,
    centerZ: center.z,
  });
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

function pushBoxPoints(points: StagePoint[], rect: Rect, height: HeightRange): void {
  for (const layoutX of [rect.x1, rect.x2]) {
    for (const layoutY of [rect.y1, rect.y2]) {
      for (const solidZ of [height.min, height.max]) {
        points.push(toStagePoint(layoutX, layoutY, solidZ));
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
  pushBoxPoints(points, cable.plug.rect, cable.plug.height);
  const plugCenter: Point2 = rectCenter(cable.plug.rect);
  const radius: number = cable.diameter / 2;
  for (const cableX of [cable.x.min, cable.x.max]) {
    for (const cableY of [plugCenter.y - radius, plugCenter.y + radius]) {
      for (const solidZ of [cable.cableHeight.min, cable.cableHeight.max]) {
        points.push(toStagePoint(cableX, cableY, solidZ));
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

/**
 * Independent world bounds of the whole modelled headpiece, derived from the
 * model data and the casing/fastener records rather than from the stage's own
 * internal bounds list.
 */
function stageBounds(): StagePoint[] {
  const points: StagePoint[] = [];
  pushBoxPoints(points, HEADPIECE_BOARD.outline, { min: 0, max: HEADPIECE_BOARD.thickness });
  const outer: CasingBox = HEADPIECE_CASING.outerShell;
  const outerBounds: CasingStageBounds = casingStageBounds(outer);
  const leftKeepers: CasingStageBounds = strapKeeperStageBounds("left");
  const rightKeepers: CasingStageBounds = strapKeeperStageBounds("right");
  const fronts: CasingStageBounds = headpieceShellStageBounds("front");
  const backs: CasingStageBounds = headpieceShellStageBounds("back");
  const xMin: number = Math.min(
    outerBounds.x.min,
    leftKeepers.x.min,
    rightKeepers.x.min,
    fronts.x.min,
    backs.x.min,
  );
  const xMax: number = Math.max(
    outerBounds.x.max,
    leftKeepers.x.max,
    rightKeepers.x.max,
    fronts.x.max,
    backs.x.max,
  );
  const zMin: number = Math.min(
    outerBounds.z.min,
    leftKeepers.z.min,
    rightKeepers.z.min,
    fronts.z.min,
    backs.z.min,
  );
  const zMax: number = Math.max(
    outerBounds.z.max,
    leftKeepers.z.max,
    rightKeepers.z.max,
    fronts.z.max,
    backs.z.max,
  );
  const yMin: number = Math.min(
    outerBounds.y.min,
    frontKeepersZ().min,
    HEADPIECE_CASING.fasteners.bolt.headFaceZ.min,
  );
  const yMax: number = Math.max(
    outerBounds.y.max,
    frontKeepersZ().max,
    HEADPIECE_CASING.fasteners.nut.faceZ.max,
  );
  pushStageBoundsPoints(points, {
    x: { min: xMin, max: xMax },
    y: { min: yMin, max: yMax },
    z: { min: zMin, max: zMax },
  });
  for (const component of HEADPIECE_COMPONENTS) {
    // Components render and fit from their body rect; U1's body is smaller than its courtyard.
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

function frontKeepersZ(): HeightRange {
  return { min: 2, max: 6 };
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
  const views: readonly { readonly name: HeadpieceView; readonly button: string }[] = [
    { name: "front", button: "Front" },
    { name: "back", button: "Back" },
    { name: "top", button: "Top" },
  ];
  const points: readonly StagePoint[] = stageBounds();
  for (const entry of views) {
    fireEvent.click(view.getByRole("button", { name: entry.button }));
    flush();
    const camera: PerspectiveCamera = lastRenderedCamera();
    let maxExtent: number = 0;
    for (const point of points) {
      const projected: Vector3 = new Vector3(point.x, point.y, point.z).project(camera);
      maxExtent = Math.max(maxExtent, Math.abs(projected.x), Math.abs(projected.y));
      expect(Math.abs(projected.x), `${entry.name} x at ${aspect.label}`).toBeLessThanOrEqual(0.805);
      expect(Math.abs(projected.y), `${entry.name} y at ${aspect.label}`).toBeLessThanOrEqual(0.805);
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
  rendererState.edgesSources.clear();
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

describe("HeadpieceStage", () => {
  it("renders the loading state with status copy, decoration and disabled presets", () => {
    const view = renderStage({ state: "loading" });
    const stage = view.getByRole("region", { name: "Headpiece model" });
    const status = view.getByRole("status");

    expect(stage).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveTextContent("Preparing the headpiece model…");
    expect(
      status.querySelector("p")?.textContent ??
        "",
    ).not.toBe("");
    expect(view.getByText("Preparing the headpiece model…")).toBeInTheDocument();
    expect(
      view.getByText("The 3D view is starting. The model notes stay available while it loads."),
    ).toBeInTheDocument();
    expect(view.getByRole("heading", { level: 2, name: "Headpiece model" })).toBeInTheDocument();
    expect(view.getByText("Provisional")).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Front" })).toBeDisabled();
    expect(view.getByRole("button", { name: "Back" })).toBeDisabled();
    expect(view.getByRole("button", { name: "Top" })).toBeDisabled();
    expect(view.getByRole("button", { name: "Reset view" })).toBeDisabled();
    expect(view.getByText("Starting the 3D view")).toBeInTheDocument();
  });

  it("renders the ready presets with pressed state and forwards view and reset handlers", () => {
    const onView = vi.fn<(view: HeadpieceView) => void>();
    const onReset = vi.fn<() => void>();
    const view = renderStage({ state: "ready", view: "back", onView, onReset });

    expect(view.getByRole("button", { name: "Front" })).toHaveAttribute("aria-pressed", "false");
    expect(view.getByRole("button", { name: "Back" })).toHaveAttribute("aria-pressed", "true");
    expect(view.getByRole("button", { name: "Top" })).toHaveAttribute("aria-pressed", "false");
    expect(view.getByRole("button", { name: "Back" })).toBeEnabled();

    fireEvent.click(view.getByRole("button", { name: "Top" }));
    expect(onView).toHaveBeenCalledWith("top");
    fireEvent.click(view.getByRole("button", { name: "Front" }));
    expect(onView).toHaveBeenCalledWith("front");
    fireEvent.click(view.getByRole("button", { name: "Reset view" }));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(view.getByText("Back view · provisional headpiece layout")).toBeInTheDocument();
  });

  it("renders the unavailable fallback as an alert with the five facts and a retry action", () => {
    const onRetry = vi.fn<() => void>();
    const view = renderStage({ state: "unavailable", onRetry });
    const alert = view.getByRole("alert");

    expect(view.getByRole("heading", { level: 2, name: "3D view unavailable" })).toBeInTheDocument();
    expect(
      view.getByText(
        "This browser couldn't start the interactive model. The essentials of the headpiece layout:",
      ),
    ).toBeInTheDocument();
    const facts: readonly string[] = [
      "Carrier 96 × 48 × 1.6 mm in a 102 × 54 × 30.1 mm two-shell casing (2 mm walls, provisional); 4× M2.5 hex bolts through H1–H4",
      "Case_Front has a Ø26 mm lens aperture over CAM1, 4× 4.0 mm standoffs through H5–H8, and integral left/right strap keepers with 22 × 4 mm slots for a ~20 mm strap (strap not included)",
      "CAM1 OV9281 camera is front-left and screwed only, with no electrical connection to the ESP32 or carrier; its own USB cable exits left through the Case_Front opening directly to the host",
      "U1 30-pin ESP32 DevKit V1 on the back centre-right; its own USB cable exits right through the Case_Back opening directly to the host; two direct host USB links, no hub",
      "U2 MPU6050 head IMU above U3 HMC5883L magnetometer on the front centre-right; antenna keep-out at U1's -x end; C1–C3, R1/R2 (DNP)",
    ];
    const items: HTMLElement[] = [...alert.querySelectorAll("li")];
    expect(items).toHaveLength(5);
    for (const fact of facts) {
      expect(view.getByText(fact)).toBeInTheDocument();
    }
    expect(view.getByText("Static summary · provisional headpiece layout")).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Front" })).toBeDisabled();
    expect(view.queryByRole("status")).toBeNull();

    fireEvent.click(view.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("keeps the figure described by the summary and swaps the view description and caption", () => {
    const view = renderStage({ state: "ready", view: "front" });
    const figure = view.container.querySelector("figure");
    expect(figure).not.toBeNull();
    expect(figure).toHaveAttribute("aria-describedby", "headpiece-stage-summary");
    const summary = view.container.querySelector("#headpiece-stage-summary");
    expect(summary?.textContent ?? "").toContain("shown from the front or outward face");
    expect(summary?.textContent ?? "").toContain(
      "Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks.",
    );
    expect(summary?.textContent ?? "").toContain(
      "This is a provisional layout, not live hardware data.",
    );
    const description = view.container.querySelector("#headpiece-stage-description");
    expect(description?.textContent ?? "").toContain("96 by 48 millimetre provisional headpiece carrier");
    expect(description?.textContent ?? "").toContain(
      "The casing is closed by four M2.5 hex bolts through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks; camera holes H5–H8 pass through under CAM1.",
    );
    expect(description?.textContent ?? "").toContain(
      "The layout and casing are provisional, not live hardware data.",
    );
  });

  it("describes the integral bosses and shanks in every view's description and summary", async () => {
    const view: ReturnType<typeof render> = await renderStageHarness();
    const descriptionText = (): string =>
      view.container.querySelector("#headpiece-stage-description")?.textContent ?? "";
    const summaryText = (): string =>
      view.container.querySelector("#headpiece-stage-summary")?.textContent ?? "";

    const cases: readonly {
      readonly button: string;
      readonly viewFragment: string;
      readonly description: string;
      readonly summary: string;
    }[] = [
      {
        button: "Front",
        viewFragment: "shown from the front or outward face",
        description:
          "The casing is closed by four M2.5 hex bolts through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks; camera holes H5–H8 pass through under CAM1.",
        summary:
          "Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks.",
      },
      {
        button: "Back",
        viewFragment: "shown from the back or head side",
        description:
          "Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks.",
        summary:
          "Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks.",
      },
      {
        button: "Top",
        viewFragment: "seen in plan",
        description:
          "Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks; camera holes H5–H8 pass through under CAM1.",
        summary:
          "Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks; H5–H8 pass through under CAM1.",
      },
    ];

    for (const entry of cases) {
      fireEvent.click(view.getByRole("button", { name: entry.button }));
      flush();
      expect(descriptionText(), `${entry.button} description`).toContain(entry.viewFragment);
      expect(descriptionText(), `${entry.button} description`).toContain(entry.description);
      expect(summaryText(), `${entry.button} summary`).toContain(entry.summary);
    }
  });

  it("starts the scene, enables the presets and switches views once ready", async () => {
    const view = await renderStageHarness();
    const canvas = view.container.querySelector("canvas");
    if (canvas === null) {
      throw new Error("missing stage canvas");
    }

    expect(view.queryByRole("status")).toBeNull();
    expect(view.getByRole("region", { name: "Headpiece model" })).not.toHaveAttribute("aria-busy");
    expect(canvas).not.toHaveAttribute("hidden");
    expect(canvas).toHaveAttribute("role", "img");
    expect(canvas).toHaveAttribute("aria-label", "Headpiece model, Front view");
    expect(canvas).toHaveAttribute("aria-describedby", "headpiece-stage-description");
    expect(view.getByText("Front view · provisional headpiece layout")).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();

    expect(view.getByRole("button", { name: "Back" })).toHaveAttribute("aria-pressed", "true");
    expect(canvas).toHaveAttribute("aria-label", "Headpiece model, Back view");
    expect(view.getByText("Back view · provisional headpiece layout")).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Top" })).toBeEnabled();

    fireEvent.click(view.getByRole("button", { name: "Top" }));
    flush();

    expect(canvas).toHaveAttribute("aria-label", "Headpiece model, Top view");
    expect(view.getByText("Top view · provisional headpiece layout")).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Reset view" }));
    flush();

    expect(view.getByRole("button", { name: "Front" })).toHaveAttribute("aria-pressed", "true");
    expect(canvas).toHaveAttribute("aria-label", "Headpiece model, Front view");
  });

  it("reports unavailable when the renderer cannot start and recovers on retry", async () => {
    rendererState.fail = true;
    const view = render(() => <StageHarness />);

    await waitFor(() => {
      expect(view.getByRole("alert")).toBeInTheDocument();
    });

    expect(view.getByRole("heading", { level: 2, name: "3D view unavailable" })).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Front" })).toBeDisabled();
    expect(view.getByText("Static summary · provisional headpiece layout")).toBeInTheDocument();
    expect(view.container.querySelector("canvas")).toBeNull();

    rendererState.fail = false;
    fireEvent.click(view.getByRole("button", { name: "Try again" }));
    flush();

    expect(view.getByRole("status")).toHaveTextContent("Preparing the headpiece model…");
    await waitFor(() => {
      expect(view.getByRole("button", { name: "Front" })).toBeEnabled();
    });
    expect(view.queryByRole("alert")).toBeNull();
    expect(view.getByText("Front view · provisional headpiece layout")).toBeInTheDocument();
    expect(view.container.querySelector("canvas")).not.toBeNull();
  });

  for (const aspect of ASPECTS) {
    it(`fits the whole model inside the 0.8 NDC margin at ${aspect.label}`, async () => {
      await expectCameraFits(aspect);
    });
  }

  it("shows front components and hardware only in front-facing views and ghosts them in Back", async () => {
    const view = await renderStageHarness();
    const scene: Object3D = lastRenderedScene();

    const frontParts: readonly string[] = ["U2", "U3", "C1", "C2", "C3", "R1", "R2"];
    const u1: Mesh = componentMesh(scene, "U1");
    const u1Ghost: LineSegments | undefined = ghostAt(scene, u1.position);
    expect(u1Ghost).toBeDefined();

    const assertVisibility = (frontFacing: boolean): void => {
      for (const ref of frontParts) {
        const mesh: Mesh = componentMesh(scene, ref);
        expect(effectiveVisible(mesh), `${ref} solid`).toBe(frontFacing);
        const ghost: LineSegments | undefined = ghostAt(scene, mesh.position);
        expect(ghost, `${ref} ghost`).toBeDefined();
        if (ghost !== undefined) {
          expect(effectiveVisible(ghost), `${ref} ghost visibility`).toBe(!frontFacing);
        }
      }
      expect(effectiveVisible(u1), "U1 solid").toBe(!frontFacing);
      if (u1Ghost !== undefined) {
        expect(effectiveVisible(u1Ghost), "U1 ghost").toBe(frontFacing);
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

  it("fits U1 to its 52 × 29 × 11 mm body rect flush with the USB shell", async () => {
    await renderStageHarness();
    const scene: Object3D = lastRenderedScene();
    const u1: HeadpieceComponent = componentByRef("U1");

    // U1 is the only component whose body rect differs from its larger courtyard,
    // so a mesh matching the body proves the scene uses body_rect, not courtyard.
    expect(u1.courtyard.x2 - u1.courtyard.x1).toBeGreaterThan(52);
    expect(u1.courtyard.y2 - u1.courtyard.y1).toBeGreaterThan(29);
    expect(u1.body).not.toEqual(u1.courtyard);

    const mesh: Mesh = componentMesh(scene, "U1");
    expect(mesh.geometry).toBeInstanceOf(BoxGeometry);
    if (!(mesh.geometry instanceof BoxGeometry)) {
      throw new Error("U1 mesh is not a BoxGeometry");
    }
    expect(mesh.geometry.parameters.width).toBeCloseTo(52, 10);
    expect(mesh.geometry.parameters.height).toBeCloseTo(11, 10);
    expect(mesh.geometry.parameters.depth).toBeCloseTo(29, 10);
    expect(mesh.position.x).toBeCloseTo(18, 10);
    expect(mesh.position.y).toBeCloseTo(-5.5, 10);
    expect(mesh.position.z).toBeCloseTo(0, 10);

    // The U1 body's +x edge at layout x = 92 is flush with the USB shell rect.
    const bodyRightStageX: number = mesh.position.x + mesh.geometry.parameters.width / 2;
    expect(bodyRightStageX).toBeCloseTo(44, 10);
    expect(bodyRightStageX).toBeCloseTo(
      HEADPIECE_U1_USB.rect.x1 - HEADPIECE_BOARD.width / 2,
      10,
    );
    const usbWidth: number = HEADPIECE_U1_USB.rect.x2 - HEADPIECE_U1_USB.rect.x1;
    const usbCenter: StagePoint = toStagePoint(
      rectCenter(HEADPIECE_U1_USB.rect).x,
      rectCenter(HEADPIECE_U1_USB.rect).y,
      (HEADPIECE_U1_USB.height.min + HEADPIECE_U1_USB.height.max) / 2,
    );
    const usbShell: Mesh = boxAt(
      scene,
      usbWidth,
      HEADPIECE_U1_USB.height.max - HEADPIECE_U1_USB.height.min,
      HEADPIECE_U1_USB.rect.y2 - HEADPIECE_U1_USB.rect.y1,
      new Vector3(usbCenter.x, usbCenter.y, usbCenter.z),
    );
    expect(usbShell.position.x - usbWidth / 2).toBeCloseTo(bodyRightStageX, 10);
  });

  it("draws four Ø4.4 mm bosses per shell at H1–H4 and toggles them and their ghost rims by view", async () => {
    const view: ReturnType<typeof render> = await renderStageHarness();
    const scene: Object3D = lastRenderedScene();
    const bosses: CasingBosses = HEADPIECE_CASING.bosses;
    const frontHeight: number = bosses.frontZ.max - bosses.frontZ.min;
    const backHeight: number = bosses.backZ.max - bosses.backZ.min;
    expect(frontHeight).toBeCloseTo(12.5, 10);
    expect(backHeight).toBeCloseTo(12, 10);

    const bossRadius: number = bosses.diameter / 2;
    const frontBosses: Mesh[] = cylinderMeshes(scene, {
      radius: bossRadius,
      height: frontHeight,
      radialSegments: 24,
    });
    const backBosses: Mesh[] = cylinderMeshes(scene, {
      radius: bossRadius,
      height: backHeight,
      radialSegments: 24,
    });
    expect(frontBosses).toHaveLength(4);
    expect(backBosses).toHaveLength(4);

    const frontY: number = (bosses.frontZ.min + bosses.frontZ.max) / 2;
    const backY: number = (bosses.backZ.min + bosses.backZ.max) / 2;
    expect(frontY).toBeCloseTo(7.85, 10);
    expect(backY).toBeCloseTo(-6, 10);

    const panelColor: Color = new Color(stageToken("--stage-panel"));
    const mutedColor: Color = new Color(stageToken("--stage-muted"));
    const frontGhosts: LineSegments[] = [];
    const backGhosts: LineSegments[] = [];

    for (const hole of HEADPIECE_MOUNTING_HOLES) {
      const center: StagePoint = toStagePoint(hole.origin.x, hole.origin.y, 0);
      const atXZ = (mesh: Mesh): boolean =>
        Math.abs(mesh.position.x - center.x) < 1e-9 &&
        Math.abs(mesh.position.z - center.z) < 1e-9;
      const frontAt: Mesh[] = frontBosses.filter(
        (mesh: Mesh): boolean => atXZ(mesh) && Math.abs(mesh.position.y - frontY) < 1e-9,
      );
      const backAt: Mesh[] = backBosses.filter(
        (mesh: Mesh): boolean => atXZ(mesh) && Math.abs(mesh.position.y - backY) < 1e-9,
      );
      expect(frontAt, `${hole.ref} front boss`).toHaveLength(1);
      expect(backAt, `${hole.ref} back boss`).toHaveLength(1);

      const frontGhostAt: LineSegments[] = dashedLineSegmentsAt(
        scene,
        new Vector3(center.x, frontY, center.z),
      );
      const backGhostAt: LineSegments[] = dashedLineSegmentsAt(
        scene,
        new Vector3(center.x, backY, center.z),
      );
      expect(frontGhostAt, `${hole.ref} front boss ghost`).toHaveLength(1);
      expect(backGhostAt, `${hole.ref} back boss ghost`).toHaveLength(1);
      for (const ghost of [...frontGhostAt, ...backGhostAt]) {
        const material: Material | Material[] = ghost.material;
        expect(material).toBeInstanceOf(LineDashedMaterial);
        if (material instanceof LineDashedMaterial) {
          expect(material.color.equals(mutedColor), `${hole.ref} ghost color`).toBe(true);
          expect(material.dashSize).toBeCloseTo(2.4, 10);
          expect(material.gapSize).toBeCloseTo(1.8, 10);
          expect(material.opacity).toBeCloseTo(0.55, 10);
        }
        expect(ghost.geometry.getAttribute("lineDistance")).toBeDefined();
      }
      frontGhosts.push(...frontGhostAt);
      backGhosts.push(...backGhostAt);
    }

    for (const mesh of [...frontBosses, ...backBosses]) {
      const material: Material | Material[] = mesh.material;
      expect(material).toBeInstanceOf(MeshStandardMaterial);
      if (material instanceof MeshStandardMaterial) {
        expect(material.color.equals(panelColor)).toBe(true);
        expect(material.roughness).toBeCloseTo(0.78, 10);
        expect(material.metalness).toBeCloseTo(0.08, 10);
      }
      const rims: LineSegments[] = solidRimsOf(mesh);
      expect(rims).toHaveLength(1);
      for (const rim of rims) {
        const rimMaterial: Material | Material[] = rim.material;
        expect(rimMaterial).toBeInstanceOf(LineBasicMaterial);
        if (rimMaterial instanceof LineBasicMaterial) {
          expect(rimMaterial.color.equals(mutedColor)).toBe(true);
          expect(rimMaterial.opacity).toBeCloseTo(0.8, 10);
        }
      }
    }

    const assertBosses = (frontFacing: boolean): void => {
      for (const mesh of frontBosses) {
        expect(effectiveVisible(mesh), "front boss").toBe(frontFacing);
      }
      for (const mesh of backBosses) {
        expect(effectiveVisible(mesh), "back boss").toBe(!frontFacing);
      }
      for (const ghost of frontGhosts) {
        expect(effectiveVisible(ghost), "front boss ghost").toBe(!frontFacing);
      }
      for (const ghost of backGhosts) {
        expect(effectiveVisible(ghost), "back boss ghost").toBe(frontFacing);
      }
    };

    assertBosses(true);
    fireEvent.click(view.getByRole("button", { name: "Top" }));
    flush();
    assertBosses(true);
    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();
    assertBosses(false);
  });

  it("draws four Ø2.5 mm bolt shanks at H1–H4 enabled in every view", async () => {
    const view: ReturnType<typeof render> = await renderStageHarness();
    const scene: Object3D = lastRenderedScene();
    const bolt: CasingBolt = HEADPIECE_CASING.fasteners.bolt;
    const shankHeight: number = bolt.shankZ.max - bolt.shankZ.min;
    expect(shankHeight).toBeCloseTo(32.1, 10);

    const shanks: Mesh[] = cylinderMeshes(scene, {
      radius: bolt.shankDiameter / 2,
      height: shankHeight,
      radialSegments: 20,
    });
    expect(shanks).toHaveLength(4);

    const shankY: number = (bolt.shankZ.min + bolt.shankZ.max) / 2;
    expect(shankY).toBeCloseTo(2.05, 10);
    const lineColor: Color = new Color(stageToken("--stage-line"));
    const mutedColor: Color = new Color(stageToken("--stage-muted"));

    for (const hole of HEADPIECE_MOUNTING_HOLES) {
      const center: StagePoint = toStagePoint(hole.origin.x, hole.origin.y, 0);
      const atHole: Mesh[] = shanks.filter(
        (mesh: Mesh): boolean =>
          Math.abs(mesh.position.x - center.x) < 1e-9 &&
          Math.abs(mesh.position.z - center.z) < 1e-9 &&
          Math.abs(mesh.position.y - shankY) < 1e-9,
      );
      expect(atHole, `${hole.ref} bolt shank`).toHaveLength(1);
    }

    for (const mesh of shanks) {
      expect(mesh.position.y).toBeCloseTo(2.05, 10);
      const material: Material | Material[] = mesh.material;
      expect(material).toBeInstanceOf(MeshStandardMaterial);
      if (material instanceof MeshStandardMaterial) {
        expect(material.color.equals(lineColor)).toBe(true);
        expect(material.roughness).toBeCloseTo(0.5, 10);
        expect(material.metalness).toBeCloseTo(0.35, 10);
      }
      const rims: LineSegments[] = solidRimsOf(mesh);
      expect(rims).toHaveLength(1);
      for (const rim of rims) {
        const rimMaterial: Material | Material[] = rim.material;
        expect(rimMaterial).toBeInstanceOf(LineBasicMaterial);
        if (rimMaterial instanceof LineBasicMaterial) {
          expect(rimMaterial.color.equals(mutedColor)).toBe(true);
          expect(rimMaterial.opacity).toBeCloseTo(0.8, 10);
        }
      }
    }

    const assertShanksVisible = (label: string): void => {
      for (const mesh of shanks) {
        expect(effectiveVisible(mesh), `bolt shank ${label}`).toBe(true);
      }
    };

    assertShanksVisible("front");
    fireEvent.click(view.getByRole("button", { name: "Top" }));
    flush();
    assertShanksVisible("top");
    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();
    assertShanksVisible("back");
  });

  it("draws the OV9281 camera assembly and back-side screws on the correct faces", async () => {
    const view = await renderStageHarness();
    const scene: Object3D = lastRenderedScene();

    const lens: Mesh[] = cylinderMeshes(scene, {
      radius: HEADPIECE_CAMERA.lens.diameter / 2,
      height: HEADPIECE_CAMERA.lens.height.max - HEADPIECE_CAMERA.lens.height.min,
      radialSegments: 28,
    });
    const lensMesh: Mesh | undefined = lens[0];
    if (lensMesh === undefined) {
      throw new Error("missing camera lens");
    }
    const lensCenter: Point2 = HEADPIECE_CAMERA.lens.center;
    const expectedLens: StagePoint = toStagePoint(
      lensCenter.x,
      lensCenter.y,
      (HEADPIECE_CAMERA.lens.height.min + HEADPIECE_CAMERA.lens.height.max) / 2,
    );
    expect(lensMesh.position.distanceTo(new Vector3(expectedLens.x, expectedLens.y, expectedLens.z))).toBeLessThan(1e-9);

    const screw: (typeof HEADPIECE_CAMERA.screws)[number] | undefined = HEADPIECE_CAMERA.screws[0];
    const standoff: (typeof HEADPIECE_CAMERA.standoffs)[number] | undefined =
      HEADPIECE_CAMERA.standoffs[0];
    if (screw === undefined || standoff === undefined) {
      throw new Error("missing camera fastening data");
    }
    const screwHeads: Mesh[] = cylinderMeshes(scene, {
      radius: screw.headDiameter / 2,
      height: screw.headHeight,
      radialSegments: 20,
    });
    expect(screwHeads).toHaveLength(4);
    const standoffs: Mesh[] = cylinderMeshes(scene, {
      radius: standoff.diameter / 2,
      height: standoff.height.max - standoff.height.min,
      radialSegments: 20,
    });
    expect(standoffs).toHaveLength(4);

    const assertCamera = (back: boolean): void => {
      expect(effectiveVisible(lensMesh), "lens").toBe(!back);
      for (const mesh of screwHeads) {
        expect(effectiveVisible(mesh), "camera screw head").toBe(back);
      }
      for (const mesh of standoffs) {
        expect(effectiveVisible(mesh), "camera standoff").toBe(!back);
      }
    };

    assertCamera(false);
    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();
    assertCamera(true);
  });

  it("draws the camera aperture tube and rings on the front shell only in front views", async () => {
    const view = await renderStageHarness();
    const scene: Object3D = lastRenderedScene();
    const aperture = HEADPIECE_CASING.cameraAperture;

    const tubes: Mesh[] = cylinderMeshes(scene, {
      radius: aperture.diameter / 2,
      height: aperture.z.max - aperture.z.min,
      radialSegments: 32,
      openEnded: true,
    });
    const tube: Mesh | undefined = tubes[0];
    if (tube === undefined) {
      throw new Error("missing camera aperture tube");
    }
    const ringLines: Line[] = apertureRings(scene);
    expect(ringLines).toHaveLength(3);
    const solidRings: Line[] = ringLines.filter(
      (line: Line): boolean => !(line.material instanceof LineDashedMaterial),
    );
    const ghostRings: Line[] = ringLines.filter(
      (line: Line): boolean => line.material instanceof LineDashedMaterial,
    );
    expect(solidRings).toHaveLength(2);
    expect(ghostRings).toHaveLength(1);

    const assertFront = (frontFacing: boolean): void => {
      expect(effectiveVisible(tube), "aperture tube").toBe(frontFacing);
      for (const ring of solidRings) {
        expect(effectiveVisible(ring), "aperture ring").toBe(frontFacing);
      }
      for (const ring of ghostRings) {
        expect(effectiveVisible(ring), "aperture ghost ring").toBe(!frontFacing);
      }
    };

    assertFront(true);
    fireEvent.click(view.getByRole("button", { name: "Top" }));
    flush();
    assertFront(true);
    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();
    assertFront(false);
  });

  it("draws both casing shells as filled ghost boxes with dashed outer outlines", async () => {
    await renderStageHarness();
    const rendered: Object3D = lastRenderedScene();

    const shellExpectations: readonly { readonly shell: "front" | "back"; readonly y: HeightRange }[] = [
      { shell: "front", y: HEADPIECE_CASING.frontShell.z },
      { shell: "back", y: HEADPIECE_CASING.backShell.z },
    ];
    for (const expected of shellExpectations) {
      const bounds: CasingStageBounds = casingStageBounds(HEADPIECE_CASING.outerShell);
      const width: number = bounds.x.max - bounds.x.min;
      const depth: number = bounds.z.max - bounds.z.min;
      const height: number = expected.y.max - expected.y.min;
      const center: Vector3 = new Vector3(
        (bounds.x.min + bounds.x.max) / 2,
        (expected.y.min + expected.y.max) / 2,
        (bounds.z.min + bounds.z.max) / 2,
      );
      const mesh: Mesh = boxAt(rendered, width, height, depth, center);
      const material = mesh.material;
      expect(material).toBeInstanceOf(MeshBasicMaterial);
      if (material instanceof MeshBasicMaterial) {
        expect(material.opacity).toBeCloseTo(0.16, 10);
        expect(material.transparent).toBe(true);
      }
    }
  });

  it("draws the two direct USB cable tails separately on their own faces", async () => {
    const view = await renderStageHarness();
    const scene: Object3D = lastRenderedScene();

    const halfWidth: number = HEADPIECE_BOARD.width / 2;
    const leftStart: number = HEADPIECE_CAMERA_CABLE.x.min - halfWidth;
    const leftEnd: number = HEADPIECE_CAMERA_CABLE.x.max - halfWidth;
    const rightStart: number = HEADPIECE_ESP32_CABLE.x.min - halfWidth;
    const rightEnd: number = HEADPIECE_ESP32_CABLE.x.max - halfWidth;
    const leftLength: number = leftEnd - leftStart;
    const rightLength: number = rightEnd - rightStart;
    expect(leftLength).toBeCloseTo(19.5, 10);
    const leftCable: Mesh | undefined = cylinderMeshes(scene, {
      radius: HEADPIECE_CAMERA_CABLE.diameter / 2,
      height: leftLength,
      radialSegments: 16,
    })[0];
    const rightCable: Mesh | undefined = cylinderMeshes(scene, {
      radius: HEADPIECE_ESP32_CABLE.diameter / 2,
      height: rightLength,
      radialSegments: 16,
    })[0];
    expect(leftCable).toBeDefined();
    expect(rightCable).toBeDefined();
    if (leftCable === undefined || rightCable === undefined) {
      return;
    }
    expect(leftCable.position.x).toBeCloseTo((leftStart + leftEnd) / 2, 5);
    expect(rightCable.position.x).toBeCloseTo((rightStart + rightEnd) / 2, 5);
    // Camera cable exits left and is solid on the front; ESP32 cable exits right
    // and is solid only in Back, ghosted in front views.
    expect(effectiveVisible(leftCable)).toBe(true);
    expect(effectiveVisible(rightCable)).toBe(false);
    const rightEdges: LineSegments | undefined = ghostAt(scene, rightCable.position);
    expect(rightEdges).toBeDefined();
    if (rightEdges !== undefined) {
      expect(rightEdges.visible).toBe(true);
    }

    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();

    expect(effectiveVisible(leftCable)).toBe(false);
    expect(effectiveVisible(rightCable)).toBe(true);
  });

  it("shows the front and back USB opening outlines on their own shell only", async () => {
    const view = await renderStageHarness();
    const scene: Object3D = lastRenderedScene();
    const leftX: number = HEADPIECE_CASING.cameraUsbOpening.x.min - HEADPIECE_BOARD.width / 2;
    const rightX: number = HEADPIECE_CASING.esp32UsbOpening.x.max - HEADPIECE_BOARD.width / 2;
    const leftOutlines: Line[] = openingOutlines(scene, leftX);
    const rightOutlines: Line[] = openingOutlines(scene, rightX);
    expect(leftOutlines).toHaveLength(2);
    expect(rightOutlines).toHaveLength(2);

    const assertOpenings = (back: boolean): void => {
      for (const line of leftOutlines) {
        const dashed: boolean = line.material instanceof LineDashedMaterial;
        expect(effectiveVisible(line), `camera USB ${dashed ? "ghost" : "solid"}`).toBe(
          dashed ? back : !back,
        );
      }
      for (const line of rightOutlines) {
        const dashed: boolean = line.material instanceof LineDashedMaterial;
        expect(effectiveVisible(line), `ESP32 USB ${dashed ? "ghost" : "solid"}`).toBe(
          dashed ? !back : back,
        );
      }
    };

    assertOpenings(false);
    fireEvent.click(view.getByRole("button", { name: "Top" }));
    flush();
    assertOpenings(false);
    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();
    assertOpenings(true);
  });

  it("draws the strap keeper loops on Case_Front and keeps them as a ghost silhouette in Back", async () => {
    const view = await renderStageHarness();
    const scene: Object3D = lastRenderedScene();

    const barBox = HEADPIECE_CASING.strapKeepers.left.bar;
    const barWidth: number = barBox.rect.x2 - barBox.rect.x1;
    const barHeight: number = barBox.z.max - barBox.z.min;
    const barDepth: number = barBox.rect.y2 - barBox.rect.y1;
    const leftBar: Mesh = boxAt(scene, barWidth, barHeight, barDepth, casingBoxCenter(barBox));
    const rightBar: Mesh = boxAt(
      scene,
      barWidth,
      barHeight,
      barDepth,
      casingBoxCenter(HEADPIECE_CASING.strapKeepers.right.bar),
    );
    const leftGhostEdges: LineSegments[] = descendantsOf(scene).filter(
      (object: Object3D): object is LineSegments =>
        object instanceof LineSegments &&
        object.material instanceof LineDashedMaterial &&
        object.material.depthTest !== false &&
        object.position.distanceTo(casingBoxCenter(barBox)) < 1e-9,
    );
    expect(leftGhostEdges.length).toBeGreaterThan(0);

    expect(effectiveVisible(leftBar)).toBe(true);
    expect(effectiveVisible(rightBar)).toBe(true);
    for (const ghost of leftGhostEdges) {
      expect(effectiveVisible(ghost)).toBe(false);
    }

    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();

    expect(effectiveVisible(leftBar)).toBe(false);
    expect(effectiveVisible(rightBar)).toBe(false);
    for (const ghost of leftGhostEdges) {
      expect(effectiveVisible(ghost)).toBe(true);
    }
  });

  it("draws H1–H4 hex bolt heads, front nuts and board hole plugs at the mounting holes", async () => {
    const view = await renderStageHarness();
    const scene: Object3D = lastRenderedScene();
    const bolt = HEADPIECE_CASING.fasteners.bolt;
    const nut = HEADPIECE_CASING.fasteners.nut;
    const hexRadius: number = bolt.acrossFlats / Math.sqrt(3);

    const heads: Mesh[] = cylinderMeshes(scene, {
      radius: hexRadius,
      height: bolt.headHeight,
      radialSegments: 6,
    });
    const nuts: Mesh[] = cylinderMeshes(scene, {
      radius: hexRadius,
      height: nut.height,
      radialSegments: 6,
    });
    const bores: Mesh[] = cylinderMeshes(scene, {
      radius: nut.boreDiameter / 2 + 0.05,
      height: nut.height + 0.08,
      radialSegments: 20,
    });
    const plugs: Mesh[] = cylinderMeshes(scene, {
      radius: HEADPIECE_CASING.bosses.throughHole / 2,
      height: HEADPIECE_BOARD.thickness + 0.04,
      radialSegments: 24,
    });
    expect(heads).toHaveLength(4);
    expect(nuts).toHaveLength(4);
    expect(bores).toHaveLength(4);
    expect(plugs).toHaveLength(4);
    for (const hole of HEADPIECE_MOUNTING_HOLES) {
      const center: StagePoint = toStagePoint(hole.origin.x, hole.origin.y, 0);
      const expectedX: number = center.x;
      const expectedZ: number = center.z;
      const atHole = (mesh: Mesh): boolean =>
        Math.abs(mesh.position.x - expectedX) < 1e-9 &&
        Math.abs(mesh.position.z - expectedZ) < 1e-9;
      expect(heads.filter(atHole)).toHaveLength(1);
      expect(nuts.filter(atHole)).toHaveLength(1);
      expect(bores.filter(atHole)).toHaveLength(1);
      expect(plugs.filter(atHole)).toHaveLength(1);
    }
    for (const mesh of heads) {
      expect(effectiveVisible(mesh), "bolt head").toBe(true);
    }
    for (const mesh of plugs) {
      expect(effectiveVisible(mesh), "board hole plug").toBe(true);
    }
    for (const mesh of nuts) {
      expect(effectiveVisible(mesh), "front nut").toBe(true);
    }
    for (const mesh of bores) {
      expect(effectiveVisible(mesh), "front bore").toBe(true);
    }

    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();

    for (const mesh of heads) {
      expect(effectiveVisible(mesh), "bolt head in Back").toBe(true);
    }
    for (const mesh of nuts) {
      expect(effectiveVisible(mesh), "front nut in Back").toBe(false);
    }
    for (const mesh of bores) {
      expect(effectiveVisible(mesh), "front bore in Back").toBe(false);
    }
  });

  it("fills the camera zone on the front and the antenna keep-out on both faces per view", async () => {
    const view = await renderStageHarness();
    const scene: Object3D = lastRenderedScene();
    const cameraFills: Mesh[] = planeFills(scene, stageToken("--stage-front-zone"));
    const keepoutFills: Mesh[] = planeFills(scene, stageToken("--stage-tof-zone"));
    const cameraFill: Mesh | undefined = cameraFills[0];
    if (cameraFill === undefined) {
      throw new Error("missing camera zone fill");
    }
    expect(keepoutFills).toHaveLength(2);
    const keepoutFront: Mesh | undefined = keepoutFills.find(
      (mesh: Mesh): boolean => mesh.position.y > 0,
    );
    const keepoutBack: Mesh | undefined = keepoutFills.find(
      (mesh: Mesh): boolean => mesh.position.y < 0,
    );
    if (keepoutFront === undefined || keepoutBack === undefined) {
      throw new Error("missing keep-out fills");
    }
    const assertZones = (back: boolean): void => {
      expect(effectiveVisible(cameraFill), "camera mount fill").toBe(!back);
      expect(effectiveVisible(keepoutFront), "keep-out front fill").toBe(!back);
      expect(effectiveVisible(keepoutBack), "keep-out back fill").toBe(back);
    };

    assertZones(false);
    fireEvent.click(view.getByRole("button", { name: "Top" }));
    flush();
    assertZones(false);
    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();
    assertZones(true);
  });

  it("hides the grid in Back and keeps it visible in front-facing views", async () => {
    const view = await renderStageHarness();
    const scene: Object3D = lastRenderedScene();
    const grids: GridHelper[] = descendantsOf(scene).filter(
      (object: Object3D): object is GridHelper => object instanceof GridHelper,
    );
    expect(grids).toHaveLength(1);
    const grid: GridHelper | undefined = grids[0];
    if (grid === undefined) {
      return;
    }
    expect(grid.position.y).toBe(-30);
    expect(effectiveVisible(grid)).toBe(true);

    fireEvent.click(view.getByRole("button", { name: "Top" }));
    flush();
    expect(effectiveVisible(grid)).toBe(true);

    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();
    expect(effectiveVisible(grid)).toBe(false);
  });

  it("renders the designed label copy per view", async () => {
    const view = await renderStageHarness();

    expect(view.container.querySelector('[data-label="front:cam1"]')).toHaveTextContent(
      "CAM1 · OV9281",
    );
    expect(view.container.querySelector('[data-label="front:u1-front"]')).toHaveTextContent(
      "U1 ESP32 · back",
    );
    expect(view.container.querySelector('[data-label="front:note-front"]')).toHaveTextContent(
      "no electrical link (CAM1, U1) · two direct USB links, no hub · strap not included",
    );
    expect(view.container.querySelector('[data-label="front:keeper"]')).toHaveTextContent(
      "strap keeper",
    );
    expect(view.container.querySelector('[data-label="front:slot"]')).toHaveTextContent(
      "22 × 4 mm slot",
    );
    expect(view.container.querySelector('[data-label="front:shell-front"]')).toHaveTextContent(
      "Case_Front · 102 × 54 mm",
    );

    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();

    expect(view.container.querySelector('[data-label="front:cam1"]')).toBeNull();
    expect(view.container.querySelector('[data-label="back:cam1-back"]')).toHaveTextContent(
      "CAM1 · front",
    );
    expect(view.container.querySelector('[data-label="back:u1-back"]')).toHaveTextContent(
      "U1 ESP32 DevKit V1",
    );
    expect(view.container.querySelector('[data-label="back:shell-back"]')).toHaveTextContent(
      "Case_Back · 102 × 54 mm",
    );
    expect(view.container.querySelector('[data-label="back:note-back"]')).not.toBeNull();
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
    const scene: Object3D = lastRenderedScene();
    const resolved: SceneResources = sceneResources(scene);
    // Temporary box volumes used only to derive edge outlines are tracked for
    // disposal too, even though they never join the scene graph.
    const expectedGeometries: Set<BufferGeometry> = new Set(resolved.geometries);
    for (const source of rendererState.edgesSources) {
      if (source instanceof BufferGeometry) {
        expectedGeometries.add(source);
      }
    }
    const expected: SceneResources = {
      geometries: expectedGeometries,
      materials: resolved.materials,
    };

    const bossRadius: number = HEADPIECE_CASING.bosses.diameter / 2;
    const bossMeshes: Mesh[] = [
      ...cylinderMeshes(scene, {
        radius: bossRadius,
        height: HEADPIECE_CASING.bosses.frontZ.max - HEADPIECE_CASING.bosses.frontZ.min,
        radialSegments: 24,
      }),
      ...cylinderMeshes(scene, {
        radius: bossRadius,
        height: HEADPIECE_CASING.bosses.backZ.max - HEADPIECE_CASING.bosses.backZ.min,
        radialSegments: 24,
      }),
    ];
    const bolt: CasingBolt = HEADPIECE_CASING.fasteners.bolt;
    const shankMeshes: Mesh[] = cylinderMeshes(scene, {
      radius: bolt.shankDiameter / 2,
      height: bolt.shankZ.max - bolt.shankZ.min,
      radialSegments: 20,
    });
    expect(bossMeshes).toHaveLength(8);
    expect(shankMeshes).toHaveLength(4);
    const bossAndShankResources: {
      readonly geometries: Set<BufferGeometry>;
      readonly materials: Set<Material>;
    } = { geometries: new Set(), materials: new Set() };
    for (const mesh of [...bossMeshes, ...shankMeshes]) {
      bossAndShankResources.geometries.add(mesh.geometry);
      if (mesh.material instanceof Material) {
        bossAndShankResources.materials.add(mesh.material);
      }
      for (const child of mesh.children) {
        if (child instanceof LineSegments) {
          bossAndShankResources.geometries.add(child.geometry);
          if (child.material instanceof Material) {
            bossAndShankResources.materials.add(child.material);
          }
        }
      }
    }
    // Boss ghosts share the boss edge geometries but use their own dashed material.
    const frontY: number = (HEADPIECE_CASING.bosses.frontZ.min + HEADPIECE_CASING.bosses.frontZ.max) / 2;
    const backY: number = (HEADPIECE_CASING.bosses.backZ.min + HEADPIECE_CASING.bosses.backZ.max) / 2;
    for (const hole of HEADPIECE_MOUNTING_HOLES) {
      const center: StagePoint = toStagePoint(hole.origin.x, hole.origin.y, 0);
      for (const y of [frontY, backY]) {
        for (const ghost of dashedLineSegmentsAt(scene, new Vector3(center.x, y, center.z))) {
          bossAndShankResources.geometries.add(ghost.geometry);
          if (ghost.material instanceof Material) {
            bossAndShankResources.materials.add(ghost.material);
          }
        }
      }
    }

    expect(rendererState.instances).toBe(1);
    // The scene really contains a substantial resource set to account for.
    expect(expected.geometries.size).toBeGreaterThan(20);
    expect(expected.materials.size).toBeGreaterThan(10);
    for (const geometry of bossAndShankResources.geometries) {
      expect(expected.geometries.has(geometry), "boss/shank geometry tracked").toBe(true);
    }
    for (const material of bossAndShankResources.materials) {
      expect(expected.materials.has(material), "boss/shank material tracked").toBe(true);
    }

    view.unmount();

    expect(rendererState.disposed).toBe(1);
    expect(rendererState.forced).toBe(1);
    expectDisposedExactlyOnce(audit.geometries, expected.geometries, "geometry");
    expectDisposedExactlyOnce(audit.materials, expected.materials, "material");
    for (const geometry of bossAndShankResources.geometries) {
      expect(audit.geometries.get(geometry), "boss/shank geometry disposed").toBe(1);
    }
    for (const material of bossAndShankResources.materials) {
      expect(audit.materials.get(material), "boss/shank material disposed").toBe(1);
    }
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
    expect(attached.geometries.size).toBeGreaterThan(20);
    expect(attached.materials.size).toBeGreaterThan(10);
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
      expect(view.getByRole("heading", { level: 2, name: "Headpiece model" })).toHaveFocus();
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
      { scenario: "headpiece-stage-views", attribution: false },
    );

    // The capture really ran (meta present, time measured) and saw no diagnostics.
    expect(artifact.scenario).toBe("headpiece-stage-views");
    expect(artifact.attribution).toBeNull();
    expect(artifact.durationMs).toBeGreaterThan(0);
    expect(artifact.diagnostics).toEqual([]);
  });
});
