/**
 * Headpiece model data for the /headpiece Three.js scene.
 *
 * The single source of truth is the provisional headpiece carrier layout in
 * `electronics/headpiece/layout/headpiece-layout.json` and the casing blockout
 * recorded there and under `electronics/headpiece/layout/solidcraft/`. Those
 * records are PROVISIONAL and not fabrication authority, so nothing here is
 * presented as measured hardware data.
 *
 * Coordinates: component origins, courtyards, camera data, zones and casing
 * stay in the KiCad board frame (x 0..96, y 0..48, z out of the front face).
 * `toStagePoint` converts that frame to the Three.js world used by
 * HeadpieceStage: X right, Y up with the front face at +Y, Z toward the page
 * bottom. The two direct USB cable tails extend beyond the board to layout
 * x = -16 and x = 112 (stage X = -64 / +64).
 */

export type HeadpieceSide = "front" | "back";
export type HeadpieceZoneId = "camera_mount" | "antenna_keepout";
export type HeadpieceView = "front" | "back" | "top";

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

export interface HeadpieceBoard {
  readonly width: number;
  readonly height: number;
  readonly thickness: number;
  readonly layers: number;
  readonly material: string;
  readonly outline: Rect;
}

export interface HeadpieceZone {
  readonly id: HeadpieceZoneId;
  readonly rect: Rect;
  readonly side: HeadpieceSide | "both";
  readonly purpose: string;
}

export interface HeadpieceComponent {
  readonly ref: string;
  readonly value: string;
  readonly footprint: string;
  readonly side: HeadpieceSide;
  readonly origin: Point2;
  readonly rotationDeg: number;
  readonly courtyard: Rect;
  /** SolidCraft blockout body rectangle (the courtyard for all but U1). */
  readonly body: Rect;
  readonly height: HeightRange;
  readonly dnp: boolean;
  readonly role: string;
}

/** A modelled detail that belongs to a component rather than being its own ref. */
export interface HeadpieceFeature {
  readonly id: string;
  readonly rect: Rect;
  readonly height: HeightRange;
}

/** The OV9281 camera module board and lens blockout on the front face. */
export interface HeadpieceCameraLens {
  readonly center: Point2;
  readonly diameter: number;
  readonly height: HeightRange;
}

export interface HeadpieceCameraUsbConnector {
  readonly rect: Rect;
  readonly center: Point2;
  readonly height: HeightRange;
}

export interface HeadpieceCameraStandoff {
  readonly ref: string;
  readonly origin: Point2;
  readonly diameter: number;
  readonly height: HeightRange;
}

export interface HeadpieceCameraScrew {
  readonly ref: string;
  readonly origin: Point2;
  readonly headDiameter: number;
  readonly shankDiameter: number;
  readonly headHeight: number;
  readonly headZ: HeightRange;
  readonly shankZ: HeightRange;
}

export interface HeadpieceCameraAssembly {
  readonly ref: string;
  readonly value: string;
  readonly footprint: string;
  readonly side: HeadpieceSide;
  readonly origin: Point2;
  readonly rotationDeg: number;
  readonly outline: Rect;
  readonly board: HeadpieceFeature;
  readonly lens: HeadpieceCameraLens;
  readonly usbConnector: HeadpieceCameraUsbConnector;
  readonly standoffs: readonly HeadpieceCameraStandoff[];
  readonly screws: readonly HeadpieceCameraScrew[];
}

/** One illustrative direct USB tail: plug block plus Ø3.2 mm cable. */
export interface HeadpieceCableTail {
  readonly id: string;
  readonly side: "left" | "right";
  readonly plug: HeadpieceFeature;
  readonly diameter: number;
  readonly centerZ: number;
  readonly cableHeight: HeightRange;
  /** Board-frame x span of the cable cylinder (ends at the plug face). */
  readonly x: HeightRange;
  /** Where the illustrative tail ends in the stage frame (X = ±64). */
  readonly endStageX: number;
}

/** One mechanical PCB mounting hole; not an electrical component. */
export interface HeadpieceMountingHole {
  readonly ref: string;
  readonly origin: Point2;
  readonly drill: number;
  readonly type: "NPTH";
  /** Boss or standoff envelope around the hole. */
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

/** The camera aperture through the front shell, plus the SolidCraft centre. */
export interface CasingCameraAperture extends CasingRoundOpening {
  readonly wall: "front";
  readonly solidcraftCenter: Point2;
}

/** A rectangular USB through-opening in a shell wall. */
export interface CasingUsbOpening {
  readonly shell: "front" | "back";
  readonly wall: "-x" | "+x";
  readonly x: HeightRange;
  readonly y: HeightRange;
  readonly z: HeightRange;
}

/** One integral C-shaped strap keeper loop on a Case_Front side wall. */
export interface CasingStrapKeeper {
  readonly side: "left" | "right";
  readonly bar: CasingBox;
  readonly topStrut: CasingBox;
  readonly bottomStrut: CasingBox;
  readonly opening: CasingBox;
}

export interface CasingStrapKeepers {
  readonly integralWith: "front";
  readonly barWidth: number;
  readonly height: number;
  readonly thickness: number;
  readonly slotDepth: number;
  readonly slotHeight: number;
  readonly strapWidth: number;
  readonly strapModeled: false;
  readonly left: CasingStrapKeeper;
  readonly right: CasingStrapKeeper;
}

/** Integral shell bosses around the four PCB mounting holes H1–H4. */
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
  readonly headFaceZ: HeightRange;
  readonly shankZ: HeightRange;
}

/** One M2.5 hex nut. */
export interface CasingNut {
  readonly acrossFlats: number;
  readonly height: number;
  readonly boreDiameter: number;
  readonly faceZ: HeightRange;
}

export interface CasingFasteners {
  readonly type: "hex_bolts";
  readonly count: number;
  readonly bolt: CasingBolt;
  readonly nut: CasingNut;
}

/**
 * The canonical provisional two-shell headpiece casing from
 * `electronics/headpiece/layout/headpiece-layout.json` (`casing`). It is a
 * design-assist blockout, not fabrication authority.
 */
export interface HeadpieceCasing {
  readonly splitPlaneZ: number;
  readonly wallThickness: number;
  readonly boardEdgeClearance: number;
  readonly innerCavity: CasingBox;
  readonly outerShell: CasingBox;
  readonly frontShell: CasingShell;
  readonly backShell: CasingShell;
  readonly cameraAperture: CasingCameraAperture;
  readonly cameraUsbOpening: CasingUsbOpening;
  readonly esp32UsbOpening: CasingUsbOpening;
  readonly strapKeepers: CasingStrapKeepers;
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

export const HEADPIECE_BOARD: HeadpieceBoard = {
  width: 96,
  height: 48,
  thickness: 1.6,
  layers: 2,
  material: "FR4",
  outline: { x1: 0, y1: 0, x2: 96, y2: 48 },
};

export const HEADPIECE_BOARD_CENTER: Point2 = {
  x: HEADPIECE_BOARD.width / 2,
  y: HEADPIECE_BOARD.height / 2,
};

export const HEADPIECE_ZONES: readonly HeadpieceZone[] = [
  {
    id: "camera_mount",
    rect: { x1: 7.5, y1: 11.5, x2: 32.5, y2: 36.5 },
    side: "front",
    purpose:
      "Camera mechanical mount only: CAM1 25x25 mm outline and its four NPTH camera holes H5-H8. No electrical component pads or nets; no tracks or vias.",
  },
  {
    id: "antenna_keepout",
    rect: { x1: 37, y1: 10, x2: 46.5, y2: 38 },
    side: "both",
    purpose:
      "ESP32 PCB antenna keep-out at U1's -x end. KiCad rule area bans copper pour, tracks, vias and pads on F.Cu and B.Cu; the keep-out is blank copper on both layers.",
  },
];

/**
 * Every fitted layout component, in layout order, with the SolidCraft blockout
 * height assumptions: front parts start at the front face (1.6) and grow; U1
 * hangs behind the back face (0) down to -11.
 */
export const HEADPIECE_COMPONENTS: readonly HeadpieceComponent[] = [
  {
    ref: "U1",
    value: "ESP32_DevKit_V1_30pin",
    footprint: "ESP32_DevKit_V1_30pin",
    side: "back",
    origin: { x: 66, y: 24 },
    rotationDeg: 0,
    courtyard: { x1: 39.725, y1: 9.225, x2: 92.275, y2: 38.775 },
    body: { x1: 40, y1: 9.5, x2: 92, y2: 38.5 },
    height: { min: -11, max: 0 },
    dnp: false,
    role: "MCU and USB-UART. Back (head) side, centre-right; USB connector at the +x board end for power, serial telemetry and flashing; antenna at the -x end over the keep-out.",
  },
  {
    ref: "U2",
    value: "GY-521 (MPU6050)",
    footprint: "GY521_MPU6050_Module",
    side: "front",
    origin: { x: 58, y: 13.5 },
    rotationDeg: 0,
    courtyard: { x1: 47.225, y1: 5.225, x2: 68.775, y2: 21.775 },
    body: { x1: 47.225, y1: 5.225, x2: 68.775, y2: 21.775 },
    height: { min: 1.6, max: 13.1 },
    dnp: false,
    role: "Head inertial measurement unit. Front side, centre-right top; AD0 grounded for I2C 0x68. Decoupled by C1.",
  },
  {
    ref: "U3",
    value: "GY-271 (HMC5883L)",
    footprint: "GY271_HMC5883L_Module",
    side: "front",
    origin: { x: 58, y: 34.5 },
    rotationDeg: 0,
    courtyard: { x1: 47.225, y1: 26.725, x2: 68.775, y2: 42.275 },
    body: { x1: 47.225, y1: 26.725, x2: 68.775, y2: 42.275 },
    height: { min: 1.6, max: 12.1 },
    dnp: false,
    role: "Head magnetometer (heading reference). Front side, centre-right bottom, below U2; decoupled by C2.",
  },
  {
    ref: "C1",
    value: "100nF",
    footprint: "C_Disc_D3.8mm_W2.6mm_P2.50mm",
    side: "front",
    origin: { x: 49.11, y: 24.25 },
    rotationDeg: 0,
    courtyard: { x1: 48.035, y1: 22.675, x2: 52.685, y2: 25.825 },
    body: { x1: 48.035, y1: 22.675, x2: 52.685, y2: 25.825 },
    height: { min: 1.6, max: 5.6 },
    dnp: false,
    role: "100 nF decoupling at U2 VCC/GND, in the gap between U2 and U3.",
  },
  {
    ref: "C2",
    value: "100nF",
    footprint: "C_Disc_D3.8mm_W2.6mm_P2.50mm",
    side: "front",
    origin: { x: 52.92, y: 45.5 },
    rotationDeg: 0,
    courtyard: { x1: 51.845, y1: 43.925, x2: 56.495, y2: 47.075 },
    body: { x1: 51.845, y1: 43.925, x2: 56.495, y2: 47.075 },
    height: { min: 1.6, max: 5.6 },
    dnp: false,
    role: "100 nF decoupling at U3 VCC/GND, just below U3.",
  },
  {
    ref: "C3",
    value: "100uF",
    footprint: "CP_Radial_D5.0mm_P2.00mm",
    side: "front",
    origin: { x: 41, y: 6 },
    rotationDeg: 0,
    courtyard: { x1: 39.225, y1: 3.225, x2: 44.775, y2: 8.775 },
    body: { x1: 39.225, y1: 3.225, x2: 44.775, y2: 8.775 },
    height: { min: 1.6, max: 8.6 },
    dnp: false,
    role: "100 uF bulk electrolytic across +3V3/GND near the U1 3V3 feed, above the antenna keep-out.",
  },
  {
    ref: "R1",
    value: "4.7k",
    footprint: "R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal",
    side: "front",
    origin: { x: 72, y: 3.5 },
    rotationDeg: 0,
    courtyard: { x1: 70.925, y1: 1.975, x2: 80.695, y2: 5.025 },
    body: { x1: 70.925, y1: 1.975, x2: 80.695, y2: 5.025 },
    height: { min: 1.6, max: 4.9 },
    dnp: true,
    role: "I2C_SDA 4.7 kOhm pull-up to +3V3. DNP by default; populate only after the module pull-up audit.",
  },
  {
    ref: "R2",
    value: "4.7k",
    footprint: "R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal",
    side: "front",
    origin: { x: 72, y: 7.5 },
    rotationDeg: 0,
    courtyard: { x1: 70.925, y1: 5.975, x2: 80.695, y2: 9.025 },
    body: { x1: 70.925, y1: 5.975, x2: 80.695, y2: 9.025 },
    height: { min: 1.6, max: 4.9 },
    dnp: true,
    role: "I2C_SCL 4.7 kOhm pull-up to +3V3. DNP by default; populate only after the module pull-up audit.",
  },
];

/** U1's USB connector shell at the +x board edge, from the SolidCraft U1_USB body. */
export const HEADPIECE_U1_USB: HeadpieceFeature = {
  id: "U1 USB",
  rect: { x1: 92, y1: 20, x2: 94, y2: 28 },
  height: { min: -9.9, max: -7.3 },
};

/** The OV9281 camera module on four 4.0 mm standoffs, screwed from the back. */
export const HEADPIECE_CAMERA: HeadpieceCameraAssembly = {
  ref: "CAM1",
  value: "OV9281 USB Camera",
  footprint: "OV9281_USB_Camera_Module",
  side: "front",
  origin: { x: 20, y: 24 },
  rotationDeg: 0,
  outline: { x1: 7.5, y1: 11.5, x2: 32.5, y2: 36.5 },
  board: {
    id: "CAM1 board",
    rect: { x1: 7.5, y1: 11.5, x2: 32.5, y2: 36.5 },
    height: { min: 5.6, max: 7.2 },
  },
  lens: {
    center: { x: 20, y: 24 },
    diameter: 10,
    height: { min: 7.2, max: 12.2 },
  },
  usbConnector: {
    rect: { x1: 7.5, y1: 19.5, x2: 11, y2: 28.5 },
    center: { x: 9.25, y: 24 },
    height: { min: 7.2, max: 10.4 },
  },
  standoffs: [
    { ref: "H5", origin: { x: 10, y: 14 }, diameter: 4, height: { min: 1.6, max: 5.6 } },
    { ref: "H6", origin: { x: 30, y: 14 }, diameter: 4, height: { min: 1.6, max: 5.6 } },
    { ref: "H7", origin: { x: 10, y: 34 }, diameter: 4, height: { min: 1.6, max: 5.6 } },
    { ref: "H8", origin: { x: 30, y: 34 }, diameter: 4, height: { min: 1.6, max: 5.6 } },
  ],
  screws: [
    {
      ref: "H5",
      origin: { x: 10, y: 14 },
      headDiameter: 3.8,
      shankDiameter: 2,
      headHeight: 1.5,
      headZ: { min: -1.5, max: 0 },
      shankZ: { min: 0, max: 1.6 },
    },
    {
      ref: "H6",
      origin: { x: 30, y: 14 },
      headDiameter: 3.8,
      shankDiameter: 2,
      headHeight: 1.5,
      headZ: { min: -1.5, max: 0 },
      shankZ: { min: 0, max: 1.6 },
    },
    {
      ref: "H7",
      origin: { x: 10, y: 34 },
      headDiameter: 3.8,
      shankDiameter: 2,
      headHeight: 1.5,
      headZ: { min: -1.5, max: 0 },
      shankZ: { min: 0, max: 1.6 },
    },
    {
      ref: "H8",
      origin: { x: 30, y: 34 },
      headDiameter: 3.8,
      shankDiameter: 2,
      headHeight: 1.5,
      headZ: { min: -1.5, max: 0 },
      shankZ: { min: 0, max: 1.6 },
    },
  ],
};

/** CAM1's own direct USB tail, exiting left through the Case_Front opening. */
export const HEADPIECE_CAMERA_CABLE: HeadpieceCableTail = {
  id: "CAM1 USB cable",
  side: "left",
  plug: {
    id: "CAM1 USB plug",
    rect: { x1: 3.5, y1: 20, x2: 7.5, y2: 28 },
    height: { min: 7.4, max: 10.2 },
  },
  diameter: 3.2,
  centerZ: 8.8,
  cableHeight: { min: 7.2, max: 10.4 },
  x: { min: -16, max: 3.5 },
  endStageX: -64,
};

/** U1's own direct USB tail, exiting right through the Case_Back opening. */
export const HEADPIECE_ESP32_CABLE: HeadpieceCableTail = {
  id: "U1 USB cable",
  side: "right",
  plug: {
    id: "U1 USB plug",
    rect: { x1: 94, y1: 20.5, x2: 96, y2: 27.5 },
    height: { min: -9.5, max: -7.8 },
  },
  diameter: 3.2,
  centerZ: -8.6,
  cableHeight: { min: -10.2, max: -7 },
  x: { min: 96, max: 112 },
  endStageX: 64,
};

/** The four casing/board M2.5 mounting holes H1–H4 with Ø4.4 bosses. */
export const HEADPIECE_MOUNTING_HOLES: readonly HeadpieceMountingHole[] = [
  { ref: "H1", origin: { x: 5, y: 5 }, drill: 2.8, type: "NPTH", bossDiameter: 4.4 },
  { ref: "H2", origin: { x: 91, y: 5 }, drill: 2.8, type: "NPTH", bossDiameter: 4.4 },
  { ref: "H3", origin: { x: 5, y: 43 }, drill: 2.8, type: "NPTH", bossDiameter: 4.4 },
  { ref: "H4", origin: { x: 91, y: 43 }, drill: 2.8, type: "NPTH", bossDiameter: 4.4 },
];

/** The four camera module mounting holes H5–H8 with Ø4.0 standoffs. */
export const HEADPIECE_CAMERA_HOLES: readonly HeadpieceMountingHole[] = [
  { ref: "H5", origin: { x: 10, y: 14 }, drill: 2.2, type: "NPTH", bossDiameter: 4 },
  { ref: "H6", origin: { x: 30, y: 14 }, drill: 2.2, type: "NPTH", bossDiameter: 4 },
  { ref: "H7", origin: { x: 10, y: 34 }, drill: 2.2, type: "NPTH", bossDiameter: 4 },
  { ref: "H8", origin: { x: 30, y: 34 }, drill: 2.2, type: "NPTH", bossDiameter: 4 },
];

const KEEPER_LEFT: CasingStrapKeeper = {
  side: "left",
  bar: { rect: { x1: -9, y1: -6, x2: -7, y2: 20 }, z: { min: 2, max: 6 } },
  topStrut: { rect: { x1: -9, y1: -6, x2: -3, y2: -4 }, z: { min: 2, max: 6 } },
  bottomStrut: { rect: { x1: -9, y1: 18, x2: -3, y2: 20 }, z: { min: 2, max: 6 } },
  opening: { rect: { x1: -7, y1: -4, x2: -3, y2: 18 }, z: { min: 2, max: 6 } },
};

const KEEPER_RIGHT: CasingStrapKeeper = {
  side: "right",
  bar: { rect: { x1: 103, y1: -6, x2: 105, y2: 20 }, z: { min: 2, max: 6 } },
  topStrut: { rect: { x1: 99, y1: -6, x2: 105, y2: -4 }, z: { min: 2, max: 6 } },
  bottomStrut: { rect: { x1: 99, y1: 18, x2: 105, y2: 20 }, z: { min: 2, max: 6 } },
  opening: { rect: { x1: 99, y1: -4, x2: 103, y2: 18 }, z: { min: 2, max: 6 } },
};

/** The canonical provisional two-shell casing; the PCB midplane is the split. */
export const HEADPIECE_CASING: HeadpieceCasing = {
  splitPlaneZ: 0.8,
  wallThickness: 2,
  boardEdgeClearance: 1,
  innerCavity: {
    rect: { x1: -1, y1: -1, x2: 97, y2: 49 },
    z: { min: -12, max: 14.1 },
  },
  outerShell: {
    rect: { x1: -3, y1: -3, x2: 99, y2: 51 },
    z: { min: -14, max: 16.1 },
  },
  frontShell: { z: { min: 0.8, max: 16.1 }, cavityZ: { min: 0.8, max: 14.1 } },
  backShell: { z: { min: -14, max: 0.8 }, cavityZ: { min: -12, max: 0.8 } },
  cameraAperture: {
    center: { x: 20, y: 24 },
    solidcraftCenter: { x: -28, y: 0 },
    diameter: 26,
    wall: "front",
    z: { min: 14.1, max: 16.1 },
  },
  cameraUsbOpening: {
    shell: "front",
    wall: "-x",
    x: { min: -3, max: -1 },
    y: { min: 19, max: 29 },
    z: { min: 6.5, max: 11 },
  },
  esp32UsbOpening: {
    shell: "back",
    wall: "+x",
    x: { min: 97, max: 99 },
    y: { min: 19, max: 29 },
    z: { min: -10.8, max: -6.5 },
  },
  strapKeepers: {
    integralWith: "front",
    barWidth: 2,
    height: 26,
    thickness: 4,
    slotDepth: 4,
    slotHeight: 22,
    strapWidth: 20,
    strapModeled: false,
    left: KEEPER_LEFT,
    right: KEEPER_RIGHT,
  },
  bosses: {
    count: 4,
    refs: ["H1", "H2", "H3", "H4"],
    diameter: 4.4,
    throughHole: 2.8,
    frontZ: { min: 1.6, max: 14.1 },
    backZ: { min: -12, max: 0 },
  },
  fasteners: {
    type: "hex_bolts",
    count: 4,
    bolt: {
      headHeight: 1.6,
      acrossFlats: 4,
      acrossCorners: (4 * 2) / Math.sqrt(3),
      shankDiameter: 2.5,
      headFaceZ: { min: -15.6, max: -14 },
      shankZ: { min: -14, max: 18.1 },
    },
    nut: {
      acrossFlats: 4,
      height: 2,
      boreDiameter: 2.6,
      faceZ: { min: 16.1, max: 18.1 },
    },
  },
};

function indexComponents(): ReadonlyMap<string, HeadpieceComponent> {
  const index: Map<string, HeadpieceComponent> = new Map<string, HeadpieceComponent>();
  for (const component of HEADPIECE_COMPONENTS) {
    index.set(component.ref, component);
  }
  return index;
}

/** Every layout component keyed by its reference; R1/R2 are still present when DNP. */
export const HEADPIECE_COMPONENTS_BY_REF: ReadonlyMap<string, HeadpieceComponent> =
  indexComponents();

/** Looks up one layout component by reference; R1/R2 are still returned when DNP. */
export function headpieceComponent(ref: string): HeadpieceComponent | undefined {
  return HEADPIECE_COMPONENTS_BY_REF.get(ref);
}

/**
 * Converts a board-frame point to the Three.js stage:
 * X = layout x - 48, Y = SolidCraft z (front face up), Z = layout y - 24.
 */
export function toStagePoint(layoutX: number, layoutY: number, solidZ: number): StagePoint {
  return {
    x: layoutX - HEADPIECE_BOARD_CENTER.x,
    y: solidZ,
    z: layoutY - HEADPIECE_BOARD_CENTER.y,
  };
}

/** Converts a board-frame direction to the stage frame (front +z becomes up +y). */
export function toStageDirection(
  layoutX: number,
  layoutY: number,
  layoutZ: number,
): StageDirection {
  return { x: layoutX, y: layoutZ, z: layoutY };
}

/** Maps a casing volume to the stage frame (X = x - 48, Y = z, Z = y - 24). */
export function casingStageBounds(box: CasingBox): CasingStageBounds {
  return {
    x: {
      min: box.rect.x1 - HEADPIECE_BOARD_CENTER.x,
      max: box.rect.x2 - HEADPIECE_BOARD_CENTER.x,
    },
    y: { min: box.z.min, max: box.z.max },
    z: {
      min: box.rect.y1 - HEADPIECE_BOARD_CENTER.y,
      max: box.rect.y2 - HEADPIECE_BOARD_CENTER.y,
    },
  };
}

/** Stage extents of one shell envelope: the full outer footprint between its z faces. */
export function headpieceShellStageBounds(shell: "front" | "back"): CasingStageBounds {
  const outer: CasingStageBounds = casingStageBounds(HEADPIECE_CASING.outerShell);
  const z: HeightRange =
    shell === "front" ? HEADPIECE_CASING.frontShell.z : HEADPIECE_CASING.backShell.z;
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

function unionStageBounds(bounds: readonly CasingStageBounds[]): CasingStageBounds {
  const first: CasingStageBounds | undefined = bounds[0];
  if (first === undefined) {
    throw new Error("cannot union an empty set of stage bounds");
  }
  let x: StageExtent = first.x;
  let y: StageExtent = first.y;
  let z: StageExtent = first.z;
  for (const bound of bounds.slice(1)) {
    x = unionExtent(x, [bound.x]);
    y = unionExtent(y, [bound.y]);
    z = unionExtent(z, [bound.z]);
  }
  return { x, y, z };
}

/** Stage extents of one integral strap keeper's bar and struts. */
export function strapKeeperStageBounds(side: "left" | "right"): CasingStageBounds {
  const keeper: CasingStrapKeeper =
    side === "left" ? HEADPIECE_CASING.strapKeepers.left : HEADPIECE_CASING.strapKeepers.right;
  return unionStageBounds([
    casingStageBounds(keeper.bar),
    casingStageBounds(keeper.topStrut),
    casingStageBounds(keeper.bottomStrut),
  ]);
}

/** Outer shell extents unioned with the integral strap keepers and fasteners. */
function casingHardwareStageBounds(): CasingStageBounds {
  const shell: CasingStageBounds = casingStageBounds(HEADPIECE_CASING.outerShell);
  const keepers: CasingStageBounds = unionStageBounds([
    strapKeeperStageBounds("left"),
    strapKeeperStageBounds("right"),
  ]);
  return {
    x: unionExtent(shell.x, [keepers.x]),
    y: unionExtent(shell.y, [
      HEADPIECE_CASING.fasteners.bolt.headFaceZ,
      HEADPIECE_CASING.fasteners.nut.faceZ,
    ]),
    z: unionExtent(shell.z, [keepers.z]),
  };
}

/** Stage-frame extents of the casing, keepers and fasteners, for camera fitting. */
export const HEADPIECE_CASING_STAGE_BOUNDS: CasingStageBounds = casingHardwareStageBounds();

/** Stage-frame extents of the casing envelope plus keepers and fasteners. */
export function headpieceWithFastenersStageBounds(): CasingStageBounds {
  return {
    x: HEADPIECE_CASING_STAGE_BOUNDS.x,
    y: HEADPIECE_CASING_STAGE_BOUNDS.y,
    z: HEADPIECE_CASING_STAGE_BOUNDS.z,
  };
}
