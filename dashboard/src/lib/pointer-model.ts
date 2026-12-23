/**
 * Pointer handheld model data for the /pointer Three.js scene.
 *
 * The single source of truth is the wiring-driven handheld layout in
 * `electronics/pointer/handheld/handheld-layout.json` (explained in
 * `handheld-layout.md`); component heights are the representative blockout
 * values from `electronics/pointer/handheld/solidcraft/README.md`, not
 * datasheet dimensions. The layout is PROVISIONAL and not fabrication
 * authority, so nothing here is presented as measured hardware data.
 *
 * Coordinates: component origins, courtyards and zones stay in the KiCad board
 * frame (x 0..160 right toward USB, y 0..55 down the page, z out of the front
 * face; the ToF beam leaves the back face along -z). `toStagePoint` converts
 * that frame to the Three.js world used by PointerStage: X right, Y up with the
 * front face at +Y, Z toward the page bottom.
 *
 * Component boxes use the pre-rotated axis-aligned `courtyard` rectangles from
 * the layout; `rotationDeg` is retained for lockstep and is 0 or 180 degrees for
 * every current part (both are symmetric for these rectangular courtyards).
 */

export type PointerSide = "front" | "back";
export type PointerZoneId = "tof" | "front" | "antenna";
export type PointerView = "front" | "back" | "top";

export interface Point2 {
  readonly x: number;
  readonly y: number;
}

export interface Rect {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/** Vertical extent in the board frame: 0 is the back face, 1.6 the front face. */
export interface HeightRange {
  readonly min: number;
  readonly max: number;
}

export interface PointerBoard {
  readonly width: number;
  readonly height: number;
  readonly thickness: number;
  readonly layers: number;
  readonly material: string;
  readonly outline: Rect;
}

export interface PointerZone {
  readonly id: PointerZoneId;
  readonly rect: Rect;
  readonly side: PointerSide;
  readonly purpose: string;
}

export interface PointerComponent {
  readonly ref: string;
  readonly value: string;
  readonly footprint: string;
  readonly side: PointerSide;
  readonly origin: Point2;
  readonly rotationDeg: number;
  readonly courtyard: Rect;
  readonly height: HeightRange;
  readonly dnp: boolean;
  readonly zone: Exclude<PointerZoneId, "antenna">;
  readonly role: string;
}

/** A modelled detail that belongs to a component rather than being its own ref. */
export interface PointerFeature {
  readonly id: string;
  readonly rect: Rect;
  readonly height: HeightRange;
}

export interface PointerBeam {
  readonly origin: Point2;
  readonly originFace: "back";
  readonly direction: readonly [number, number, number];
  readonly halfAngleDeg: number;
  readonly length: number;
}

export interface ThumbZone {
  readonly center: Point2;
  readonly radius: number;
}

export interface PointerErgonomics {
  readonly grip: Rect;
  readonly thumbZone: ThumbZone;
  readonly clearBelowButton: Rect;
  readonly usbEdge: { readonly edge: "+x"; readonly x: number };
  readonly bottomEdgeMargin: number;
  readonly u1BottomEdgeMargin: number;
  readonly buttonToEsp32Gap: number;
  readonly beam: PointerBeam;
}

/** One mechanical PCB mounting hole; not an electrical component. */
export interface PointerMountingHole {
  readonly ref: string;
  readonly origin: Point2;
  readonly drill: number;
  readonly type: "NPTH";
  /** Casing boss envelope around the hole (the footprint courtyard). */
  readonly bossDiameter: number;
}

/** A casing volume: its x/y footprint in the board frame and its z range. */
export interface CasingBox {
  readonly rect: Rect;
  readonly z: HeightRange;
}

/** One shell's board-frame z span and the z span of its inner cavity. */
export interface CasingShell {
  readonly z: HeightRange;
  readonly cavityZ: HeightRange;
}

/** A round opening through a casing wall, centred in the board frame. */
export interface CasingRoundOpening {
  readonly center: Point2;
  readonly diameter: number;
  readonly z: HeightRange;
}

/** The ToF beam hole, plus the same centre in the SolidCraft frame. */
export interface CasingTofBeamHole extends CasingRoundOpening {
  readonly solidcraftCenter: Point2;
}

/** The rectangular USB through-opening in the front shell's +x wall. */
export interface CasingUsbOpening {
  readonly shell: "front";
  readonly wall: "+x";
  readonly x: HeightRange;
  readonly y: HeightRange;
  readonly z: HeightRange;
}

/** Integral shell bosses around the four PCB mounting holes. */
export interface CasingBosses {
  readonly count: number;
  readonly refs: readonly string[];
  readonly diameter: number;
  readonly throughHole: number;
  readonly frontZ: HeightRange;
  readonly backZ: HeightRange;
}

/** One M2.5 hex-head bolt. */
export interface CasingBolt {
  readonly headHeight: number;
  readonly acrossFlats: number;
  readonly acrossCorners: number;
  readonly shankDiameter: number;
  readonly length: number;
  readonly shankNeeded: number;
  readonly headFaceZ: HeightRange;
}

/** One M2.5 hex nut. */
export interface CasingNut {
  readonly acrossFlats: number;
  readonly height: number;
  readonly faceZ: HeightRange;
}

export interface CasingFasteners {
  readonly type: "hex_bolts";
  readonly count: number;
  readonly bolt: CasingBolt;
  readonly nut: CasingNut;
}

/**
 * The canonical provisional two-shell casing from
 * `electronics/pointer/handheld/handheld-layout.json` (`casing`). It is a
 * design-assist model, not fabrication authority.
 */
export interface PointerCasing {
  readonly splitPlaneZ: number;
  readonly wallThickness: number;
  readonly boardEdgeClearance: number;
  readonly innerCavity: CasingBox;
  readonly outerShell: CasingBox;
  readonly frontShell: CasingShell;
  readonly backShell: CasingShell;
  readonly tofBeamHole: CasingTofBeamHole;
  readonly usbOpening: CasingUsbOpening;
  readonly buttonOpening: CasingRoundOpening;
  readonly buttonPlunger: CasingRoundOpening;
  readonly bosses: CasingBosses;
  readonly fasteners: CasingFasteners;
}

/** A closed interval on one stage axis. */
export interface StageExtent {
  readonly min: number;
  readonly max: number;
}

/** Stage-frame extents (X right, Y up, Z page-down) of a casing volume. */
export interface CasingStageBounds {
  readonly x: StageExtent;
  readonly y: StageExtent;
  readonly z: StageExtent;
}

export interface StagePoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface StageDirection {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface BeamStageGeometry {
  readonly start: StagePoint;
  readonly end: StagePoint;
  readonly direction: StageDirection;
  /** Cone radius at the back-side aperture start (1.0 mm, per SolidCraft). */
  readonly startRadius: number;
  /** Cone radius at the far end: startRadius + tan(halfAngle) * length. */
  readonly endRadius: number;
}

export const POINTER_BOARD: PointerBoard = {
  width: 160,
  height: 55,
  thickness: 1.6,
  layers: 2,
  material: "FR4",
  outline: { x1: 0, y1: 0, x2: 160, y2: 55 },
};

export const POINTER_BOARD_CENTER: Point2 = { x: POINTER_BOARD.width / 2, y: POINTER_BOARD.height / 2 };

export const POINTER_ZONES: readonly PointerZone[] = [
  {
    id: "tof",
    rect: { x1: 10, y1: 18, x2: 36, y2: 36 },
    side: "back",
    purpose: "Time-of-flight sensor only; U3 sits here on the back side, optical face away from the hand.",
  },
  {
    id: "front",
    rect: { x1: 38, y1: 2, x2: 157, y2: 53 },
    side: "front",
    purpose: "Every non-ToF component, on the front side facing the user's hand.",
  },
  {
    id: "antenna",
    rect: { x1: 101, y1: 21, x2: 110.5, y2: 49 },
    side: "front",
    purpose: "ESP32 PCB antenna keep-out at U1's -x end (F.Cu and B.Cu pour keep-out); no other component may sit in it.",
  },
];

/**
 * Every fitted part from the layout, in its order, with the SolidCraft blockout
 * height assumptions: front parts start at the front face (1.6) and grow; U3
 * hangs behind the back face (0) down to -8.
 */
export const POINTER_COMPONENTS: readonly PointerComponent[] = [
  {
    ref: "U3",
    value: "CJMCU-531 (VL53L1X)",
    footprint: "CJMCU531_VL53L1X_Module",
    side: "back",
    origin: { x: 23, y: 27 },
    rotationDeg: 180,
    courtyard: { x1: 12.725, y1: 20.225, x2: 33.275, y2: 33.775 },
    height: { min: -8, max: 0 },
    dnp: false,
    zone: "tof",
    role: "Time-of-flight range sensor on the back side, far left; the beam leaves its aperture along the back normal.",
  },
  {
    ref: "U1",
    value: "ESP32 DevKit V1 (30-pin)",
    footprint: "ESP32_DevKit_V1_30pin",
    side: "front",
    origin: { x: 130, y: 35 },
    rotationDeg: 0,
    courtyard: { x1: 103.725, y1: 20.225, x2: 156.275, y2: 49.775 },
    height: { min: 1.6, max: 11.7 },
    dnp: false,
    zone: "front",
    role: "Controller in the right-end grip, right of the button; USB connector at the +x board edge.",
  },
  {
    ref: "SW1",
    value: "Tactile push button 12 mm 4-leg",
    footprint: "SW_Push_4Leg_12mm",
    side: "front",
    origin: { x: 83, y: 35 },
    rotationDeg: 0,
    courtyard: { x1: 76.725, y1: 28.725, x2: 89.275, y2: 41.275 },
    height: { min: 1.6, max: 6.6 },
    dnp: false,
    zone: "front",
    role: "Thumb button left of the ESP32 (14.45 mm courtyard gap); clear board below it for hand support.",
  },
  {
    ref: "U4",
    value: "GY-271 (HMC5883L)",
    footprint: "GY271_HMC5883L_Module",
    side: "front",
    origin: { x: 56.5, y: 10 },
    rotationDeg: 0,
    courtyard: { x1: 45.725, y1: 2.225, x2: 67.275, y2: 17.775 },
    height: { min: 1.6, max: 9.6 },
    dnp: false,
    zone: "front",
    role: "Magnetometer breakout, upper-left of the front zone.",
  },
  {
    ref: "U2",
    value: "GY-521 (MPU6050)",
    footprint: "GY521_MPU6050_Module",
    side: "front",
    origin: { x: 56.5, y: 33.5 },
    rotationDeg: 0,
    courtyard: { x1: 45.725, y1: 25.225, x2: 67.275, y2: 41.775 },
    height: { min: 1.6, max: 9.6 },
    dnp: false,
    zone: "front",
    role: "IMU breakout, lower-left of the front zone.",
  },
  {
    ref: "C3",
    value: "100nF",
    footprint: "C_Disc_D3.8mm_W2.6mm_P2.50mm",
    side: "front",
    origin: { x: 51.42, y: 23 },
    rotationDeg: 0,
    courtyard: { x1: 50.345, y1: 21.425, x2: 54.995, y2: 24.575 },
    height: { min: 1.6, max: 5.6 },
    dnp: false,
    zone: "front",
    role: "100 nF decoupling between U4 and U2.",
  },
  {
    ref: "C1",
    value: "100nF",
    footprint: "C_Disc_D3.8mm_W2.6mm_P2.50mm",
    side: "front",
    origin: { x: 47.61, y: 46.5 },
    rotationDeg: 0,
    courtyard: { x1: 46.535, y1: 44.925, x2: 51.185, y2: 48.075 },
    height: { min: 1.6, max: 5.6 },
    dnp: false,
    zone: "front",
    role: "100 nF decoupling near U2.",
  },
  {
    ref: "C2",
    value: "100nF",
    footprint: "C_Disc_D3.8mm_W2.6mm_P2.50mm",
    side: "front",
    origin: { x: 39.2, y: 38 },
    rotationDeg: 0,
    courtyard: { x1: 38.125, y1: 36.425, x2: 42.775, y2: 39.575 },
    height: { min: 1.6, max: 5.6 },
    dnp: false,
    zone: "front",
    role: "ToF supply decoupling at the front zone's left edge, below the ToF zone.",
  },
  {
    ref: "C4",
    value: "100uF 50V",
    footprint: "CP_Radial_D5.0mm_P2.00mm",
    side: "front",
    origin: { x: 112, y: 6 },
    rotationDeg: 0,
    courtyard: { x1: 110.225, y1: 3.225, x2: 115.775, y2: 8.775 },
    height: { min: 1.6, max: 12.6 },
    dnp: false,
    zone: "front",
    role: "Bulk electrolytic in the top-right strip above the ESP32.",
  },
  {
    ref: "R1",
    value: "4.7k",
    footprint: "R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal",
    side: "front",
    origin: { x: 112, y: 12 },
    rotationDeg: 0,
    courtyard: { x1: 110.925, y1: 10.475, x2: 120.695, y2: 13.525 },
    height: { min: 1.6, max: 4.1 },
    dnp: true,
    zone: "front",
    role: "SDA pull-up, DNP by default, in the top-right strip above the ESP32.",
  },
  {
    ref: "R2",
    value: "4.7k",
    footprint: "R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal",
    side: "front",
    origin: { x: 112, y: 17 },
    rotationDeg: 0,
    courtyard: { x1: 110.925, y1: 15.475, x2: 120.695, y2: 18.525 },
    height: { min: 1.6, max: 4.1 },
    dnp: true,
    zone: "front",
    role: "SCL pull-up, DNP by default, in the top-right strip above the ESP32.",
  },
];

/** U1's micro-USB-class shell at the +x edge, from the SolidCraft U1_USB body. */
export const POINTER_USB: PointerFeature = {
  id: "U1 USB",
  rect: { x1: 156.275, y1: 31.5, x2: 160, y2: 38.5 },
  height: { min: 8.9, max: 11.5 },
};

/** Raised thumb cap on SW1 (Ø6 at the button origin), from the SolidCraft SW1_Cap. */
export const POINTER_BUTTON_CAP: PointerFeature = {
  id: "SW1 cap",
  rect: { x1: 80, y1: 32, x2: 86, y2: 38 },
  height: { min: 6.6, max: 8.1 },
};

/** Optical window on U3's outer face (Ø5 at the ToF origin), from SolidCraft. */
export const POINTER_TOF_APERTURE: PointerFeature = {
  id: "U3 aperture",
  rect: { x1: 20.5, y1: 24.5, x2: 25.5, y2: 29.5 },
  height: { min: -9, max: -8 },
};

/**
 * The four mechanical NPTH mounting holes (M2.5 bolt clearance) in the board
 * frame, each with the Ø4.4 casing boss envelope from the layout.
 */
export const POINTER_MOUNTING_HOLES: readonly PointerMountingHole[] = [
  { ref: "H1", origin: { x: 10, y: 10 }, drill: 2.8, type: "NPTH", bossDiameter: 4.4 },
  { ref: "H2", origin: { x: 150, y: 10 }, drill: 2.8, type: "NPTH", bossDiameter: 4.4 },
  { ref: "H3", origin: { x: 10, y: 45 }, drill: 2.8, type: "NPTH", bossDiameter: 4.4 },
  { ref: "H4", origin: { x: 157.2, y: 52.2 }, drill: 2.8, type: "NPTH", bossDiameter: 4.4 },
];

/** The canonical provisional two-shell casing; the PCB midplane is the split. */
export const POINTER_CASING: PointerCasing = {
  splitPlaneZ: 0.8,
  wallThickness: 2,
  boardEdgeClearance: 1,
  innerCavity: {
    rect: { x1: -1, y1: -1, x2: 161, y2: 56 },
    z: { min: -10, max: 13.6 },
  },
  outerShell: {
    rect: { x1: -3, y1: -3, x2: 163, y2: 58 },
    z: { min: -12, max: 15.6 },
  },
  frontShell: { z: { min: 0.8, max: 15.6 }, cavityZ: { min: 0.8, max: 13.6 } },
  backShell: { z: { min: -12, max: 0.8 }, cavityZ: { min: -10, max: 0.8 } },
  tofBeamHole: {
    center: { x: 23, y: 27 },
    solidcraftCenter: { x: -57, y: 0.5 },
    diameter: 5,
    z: { min: -12, max: -10 },
  },
  usbOpening: {
    shell: "front",
    wall: "+x",
    x: { min: 161, max: 163 },
    y: { min: 31, max: 39 },
    z: { min: 8.4, max: 12 },
  },
  buttonOpening: {
    center: { x: 83, y: 35 },
    diameter: 7,
    z: { min: 13.6, max: 15.6 },
  },
  buttonPlunger: {
    center: { x: 83, y: 35 },
    diameter: 5.5,
    z: { min: 8.1, max: 17.6 },
  },
  bosses: {
    count: 4,
    refs: ["H1", "H2", "H3", "H4"],
    diameter: 4.4,
    throughHole: 2.8,
    frontZ: { min: 1.6, max: 15.6 },
    backZ: { min: -12, max: 0 },
  },
  fasteners: {
    type: "hex_bolts",
    count: 4,
    bolt: {
      headHeight: 1.6,
      acrossFlats: 4,
      acrossCorners: 4.619,
      shankDiameter: 2.5,
      length: 30,
      shankNeeded: 29.6,
      headFaceZ: { min: -13.6, max: -12 },
    },
    nut: {
      acrossFlats: 4,
      height: 2,
      faceZ: { min: 15.6, max: 17.6 },
    },
  },
};

/** Stage-frame extents of the casing and its fasteners, for camera fitting. */
export const POINTER_CASING_STAGE_BOUNDS: CasingStageBounds = casingHardwareStageBounds();

export const POINTER_ERGONOMICS: PointerErgonomics = {
  grip: { x1: 75, y1: 18, x2: 160, y2: 55 },
  thumbZone: { center: { x: 83, y: 35 }, radius: 13 },
  clearBelowButton: { x1: 76.725, y1: 41.275, x2: 89.275, y2: 55 },
  usbEdge: { edge: "+x", x: 160 },
  bottomEdgeMargin: 13.725,
  u1BottomEdgeMargin: 5.225,
  buttonToEsp32Gap: 14.45,
  beam: {
    origin: { x: 23, y: 27 },
    originFace: "back",
    direction: [0, 0, -1],
    halfAngleDeg: 12.5,
    length: 30,
  },
};

function indexComponents(): ReadonlyMap<string, PointerComponent> {
  const index: Map<string, PointerComponent> = new Map<string, PointerComponent>();
  for (const component of POINTER_COMPONENTS) {
    index.set(component.ref, component);
  }
  return index;
}

/** Every layout component keyed by its reference; R1/R2 are still present when DNP. */
export const POINTER_COMPONENTS_BY_REF: ReadonlyMap<string, PointerComponent> = indexComponents();

/** Looks up one layout component by reference; R1/R2 are still returned when DNP. */
export function pointerComponent(ref: string): PointerComponent | undefined {
  return POINTER_COMPONENTS_BY_REF.get(ref);
}

/**
 * Converts a board-frame point to the Three.js stage:
 * X = layout x - 80, Y = SolidCraft z (front face up), Z = layout y - 27.5.
 */
export function toStagePoint(layoutX: number, layoutY: number, solidZ: number): StagePoint {
  return { x: layoutX - POINTER_BOARD_CENTER.x, y: solidZ, z: layoutY - POINTER_BOARD_CENTER.y };
}

/** Converts a board-frame direction to the stage frame (front +z becomes up +y). */
export function toStageDirection(layoutX: number, layoutY: number, layoutZ: number): StageDirection {
  return { x: layoutX, y: layoutZ, z: layoutY };
}

/** Maps a casing volume to the stage frame (X = x - 80, Y = z, Z = y - 27.5). */
export function casingStageBounds(box: CasingBox): CasingStageBounds {
  return {
    x: { min: box.rect.x1 - POINTER_BOARD_CENTER.x, max: box.rect.x2 - POINTER_BOARD_CENTER.x },
    y: { min: box.z.min, max: box.z.max },
    z: { min: box.rect.y1 - POINTER_BOARD_CENTER.y, max: box.rect.y2 - POINTER_BOARD_CENTER.y },
  };
}

/** Stage extents of one shell envelope: the full outer footprint between its z faces. */
export function pointerShellStageBounds(shell: "front" | "back"): CasingStageBounds {
  const outer: CasingStageBounds = casingStageBounds(POINTER_CASING.outerShell);
  const z: HeightRange =
    shell === "front" ? POINTER_CASING.frontShell.z : POINTER_CASING.backShell.z;
  return { x: outer.x, y: z, z: outer.z };
}

function unionExtent(first: StageExtent, rest: readonly StageExtent[]): StageExtent {
  let min: number = first.min;
  let max: number = first.max;
  for (const extent of rest) {
    min = Math.min(min, extent.min);
    max = Math.max(max, extent.max);
  }
  return { min, max };
}

/** Outer shell extents unioned with the bolt heads, nuts and button plunger. */
function casingHardwareStageBounds(): CasingStageBounds {
  const shell: CasingStageBounds = casingStageBounds(POINTER_CASING.outerShell);
  return {
    x: shell.x,
    y: unionExtent(shell.y, [
      POINTER_CASING.fasteners.bolt.headFaceZ,
      POINTER_CASING.fasteners.nut.faceZ,
      POINTER_CASING.buttonPlunger.z,
    ]),
    z: shell.z,
  };
}

/**
 * The truncated ToF cone in stage coordinates, matching the SolidCraft
 * `ToF_Beam` body: it starts at the back-side optical aperture with a 1.0 mm
 * base radius and expands along the board normal (-Y in the stage frame), half
 * angle 12.5 degrees over 30 mm, so the far radius is 1.0 + tan(12.5 deg) * 30
 * = 7.6508... mm.
 */
export function pointerBeamStageGeometry(): BeamStageGeometry {
  const beam: PointerBeam = POINTER_ERGONOMICS.beam;
  const start: StagePoint = toStagePoint(beam.origin.x, beam.origin.y, POINTER_TOF_APERTURE.height.min);
  const direction: StageDirection = toStageDirection(beam.direction[0], beam.direction[1], beam.direction[2]);
  const startRadius: number = 1.0;
  const endRadius: number =
    startRadius + Math.tan((beam.halfAngleDeg * Math.PI) / 180) * beam.length;
  return {
    start,
    end: {
      x: start.x + direction.x * beam.length,
      y: start.y + direction.y * beam.length,
      z: start.z + direction.z * beam.length,
    },
    direction,
    startRadius,
    endRadius,
  };
}
