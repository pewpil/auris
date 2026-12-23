import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import type {
  BeamStageGeometry,
  HeightRange,
  PointerComponent,
  PointerSide,
  PointerZone,
  PointerZoneId,
  StageDirection,
  StagePoint,
} from "./pointer-model";
import {
  POINTER_BOARD,
  POINTER_BOARD_CENTER,
  POINTER_BUTTON_CAP,
  POINTER_COMPONENTS,
  POINTER_COMPONENTS_BY_REF,
  POINTER_ERGONOMICS,
  POINTER_TOF_APERTURE,
  POINTER_USB,
  POINTER_ZONES,
  pointerBeamStageGeometry,
  pointerComponent,
  toStageDirection,
  toStagePoint,
} from "./pointer-model";

// The canonical provisional geometry lives outside the dashboard. Resolve it
// from this module's URL (dashboard/src/lib -> repo root) so the test is
// portable and independent of the process working directory.
const LAYOUT_PATH: URL = new URL(
  "../../../electronics/pointer/handheld/handheld-layout.json",
  import.meta.url,
);

// The layout record is an external document, so it enters the test as
// `unknown` and is narrowed with a schema: no direct cast to a domain type.
const LayoutRectSchema = z.object({
  x1: z.number(),
  y1: z.number(),
  x2: z.number(),
  y2: z.number(),
});

const LayoutBoardSchema = z.object({
  outline: LayoutRectSchema.extend({ width: z.number(), height: z.number() }),
  layers: z.number(),
  thickness: z.number(),
  material: z.string(),
});

const LayoutZoneSchema = LayoutRectSchema.extend({
  side: z.enum(["F", "B"]),
  purpose: z.string(),
});

const LayoutOffsetsSchema = z.object({
  x: z.tuple([z.number(), z.number()]),
  y: z.tuple([z.number(), z.number()]),
});

const LayoutComponentSchema = z.object({
  ref: z.string(),
  value: z.string(),
  footprint: z.string(),
  side: z.enum(["F", "B"]),
  origin: z.tuple([z.number(), z.number()]),
  rotation_deg: z.number(),
  dnp: z.boolean(),
  zone: z.enum(["tof_blue", "red"]),
  courtyard_offsets: LayoutOffsetsSchema,
  courtyard: LayoutRectSchema,
  role: z.string(),
});

const LayoutBeamSchema = z.object({
  origin: z.tuple([z.number(), z.number()]),
  origin_face: z.literal("back"),
  direction: z.tuple([z.number(), z.number(), z.number()]),
  half_angle_deg: z.number(),
  length: z.number(),
});

const LayoutErgonomicsSchema = z.object({
  grip: LayoutRectSchema,
  thumb_button_zone: z.object({
    center: z.tuple([z.number(), z.number()]),
    radius: z.number(),
  }),
  clear_below_button: LayoutRectSchema,
  usb_edge: z.object({ edge: z.literal("+x"), x: z.number() }),
  bottom_edge_margin: z.object({ value: z.number() }),
  u1_bottom_edge_margin: z.object({ value: z.number() }),
  button_to_esp32_gap: z.object({ value: z.number() }),
  tof_beam: LayoutBeamSchema,
});

const HandheldLayoutSchema = z.object({
  schema: z.string(),
  board: LayoutBoardSchema,
  zones: z.object({
    tof_blue: LayoutZoneSchema,
    red: LayoutZoneSchema,
    antenna_keepout: LayoutZoneSchema,
  }),
  ergonomics: LayoutErgonomicsSchema,
  components: z.array(LayoutComponentSchema),
});

type LayoutRect = z.infer<typeof LayoutRectSchema>;
type LayoutZone = z.infer<typeof LayoutZoneSchema>;
type LayoutOffsets = z.infer<typeof LayoutOffsetsSchema>;
type LayoutComponent = z.infer<typeof LayoutComponentSchema>;
type LayoutBeam = z.infer<typeof LayoutBeamSchema>;
type LayoutErgonomics = z.infer<typeof LayoutErgonomicsSchema>;
type HandheldLayout = z.infer<typeof HandheldLayoutSchema>;

const parsedLayout: unknown = JSON.parse(readFileSync(LAYOUT_PATH, "utf8"));
const LAYOUT: HandheldLayout = HandheldLayoutSchema.parse(parsedLayout);

// SolidCraft blockout Z extents per reference, from
// electronics/pointer/handheld/solidcraft/README.md ("Bodies and assumed heights").
const SOLIDCRAFT_HEIGHTS: Readonly<Record<string, HeightRange>> = {
  U3: { min: -8, max: 0 },
  U1: { min: 1.6, max: 11.7 },
  SW1: { min: 1.6, max: 6.6 },
  U4: { min: 1.6, max: 9.6 },
  U2: { min: 1.6, max: 9.6 },
  C3: { min: 1.6, max: 5.6 },
  C1: { min: 1.6, max: 5.6 },
  C2: { min: 1.6, max: 5.6 },
  C4: { min: 1.6, max: 12.6 },
  R1: { min: 1.6, max: 4.1 },
  R2: { min: 1.6, max: 4.1 },
};

function layoutSide(side: "F" | "B"): PointerSide {
  return side === "F" ? "front" : "back";
}

function layoutZone(zone: "tof_blue" | "red"): Exclude<PointerZoneId, "antenna"> {
  return zone === "tof_blue" ? "tof" : "front";
}

function zoneById(id: PointerZoneId): PointerZone {
  const zone: PointerZone | undefined = POINTER_ZONES.find((candidate) => candidate.id === id);
  if (zone === undefined) {
    throw new Error(`missing pointer zone ${id}`);
  }
  return zone;
}

function componentByRef(ref: string): PointerComponent {
  const component: PointerComponent | undefined = pointerComponent(ref);
  if (component === undefined) {
    throw new Error(`missing pointer component ${ref}`);
  }
  return component;
}

describe("pointer model lockstep with the handheld layout", () => {
  it("reads the canonical layout record", () => {
    expect(LAYOUT.schema).toBe("auris.pointer.handheld-layout/1");
    expect(LAYOUT.components).toHaveLength(11);
  });

  it("matches the canonical board outline and stack-up", () => {
    expect(POINTER_BOARD.width).toBe(LAYOUT.board.outline.width);
    expect(POINTER_BOARD.height).toBe(LAYOUT.board.outline.height);
    expect(POINTER_BOARD.thickness).toBe(LAYOUT.board.thickness);
    expect(POINTER_BOARD.layers).toBe(LAYOUT.board.layers);
    expect(POINTER_BOARD.material).toBe(LAYOUT.board.material);
    expect(POINTER_BOARD.outline).toEqual({
      x1: LAYOUT.board.outline.x1,
      y1: LAYOUT.board.outline.y1,
      x2: LAYOUT.board.outline.x2,
      y2: LAYOUT.board.outline.y2,
    });
    expect(POINTER_BOARD_CENTER).toEqual({
      x: LAYOUT.board.outline.width / 2,
      y: LAYOUT.board.outline.height / 2,
    });
  });

  it("matches the three canonical zones and their sides", () => {
    expect(POINTER_ZONES.map((zone: PointerZone): PointerZoneId => zone.id)).toEqual(expectedZoneIds());

    const pairs: readonly (readonly [PointerZoneId, LayoutZone])[] = [
      ["tof", LAYOUT.zones.tof_blue],
      ["front", LAYOUT.zones.red],
      ["antenna", LAYOUT.zones.antenna_keepout],
    ];
    for (const [id, expected] of pairs) {
      const actual: PointerZone = zoneById(id);
      expect(actual.rect, `${id} rect`).toEqual({
        x1: expected.x1,
        y1: expected.y1,
        x2: expected.x2,
        y2: expected.y2,
      });
      expect(actual.side, `${id} side`).toBe(layoutSide(expected.side));
      expect(actual.purpose.length, `${id} purpose`).toBeGreaterThan(0);
    }
  });

  it("matches every canonical component field for all eleven parts", () => {
    expect(POINTER_COMPONENTS.map((component: PointerComponent): string => component.ref)).toEqual(
      LAYOUT.components.map((component: LayoutComponent): string => component.ref),
    );

    for (const expected of LAYOUT.components) {
      const actual: PointerComponent = componentByRef(expected.ref);
      expect(actual.value, `${expected.ref} value`).toBe(expected.value);
      expect(actual.footprint, `${expected.ref} footprint`).toBe(expected.footprint);
      expect(actual.side, `${expected.ref} side`).toBe(layoutSide(expected.side));
      expect(actual.origin, `${expected.ref} origin`).toEqual({
        x: expected.origin[0],
        y: expected.origin[1],
      });
      expect(actual.rotationDeg, `${expected.ref} rotation`).toBe(expected.rotation_deg);
      expect(actual.courtyard, `${expected.ref} courtyard`).toEqual({
        x1: expected.courtyard.x1,
        y1: expected.courtyard.y1,
        x2: expected.courtyard.x2,
        y2: expected.courtyard.y2,
      });
      expect(actual.dnp, `${expected.ref} dnp`).toBe(expected.dnp);
      expect(actual.zone, `${expected.ref} zone`).toBe(layoutZone(expected.zone));
      expect(actual.role.length, `${expected.ref} role`).toBeGreaterThan(0);
    }
  });

  it("derives every courtyard from its offsets, rotation and origin", () => {
    for (const expected of LAYOUT.components) {
      const derived: LayoutRect = courtyardFromOffsets(
        expected.origin,
        expected.courtyard_offsets,
        expected.rotation_deg,
      );
      expectRectClose(derived, expected.courtyard, `${expected.ref} stored courtyard`);
      expectRectClose(
        componentByRef(expected.ref).courtyard,
        derived,
        `${expected.ref} model courtyard`,
      );
    }

    // U3 mounts the ToF module rotated 180 degrees: its +x/+y offset corner
    // lands on the courtyard's -x/-y corner only when the rotation is applied.
    const u3: LayoutComponent | undefined = LAYOUT.components.find(
      (component: LayoutComponent): boolean => component.ref === "U3",
    );
    if (u3 === undefined) {
      throw new Error("missing U3 in the layout");
    }
    expect(u3.rotation_deg).toBe(180);
    const corner: { readonly x: number; readonly y: number } = rotateOffset(
      u3.courtyard_offsets.x[1],
      u3.courtyard_offsets.y[1],
      u3.rotation_deg,
    );
    expect(u3.origin[0] + corner.x).toBeCloseTo(u3.courtyard.x1, 9);
    expect(u3.origin[1] + corner.y).toBeCloseTo(u3.courtyard.y1, 9);
  });

  it("matches the SolidCraft blockout height ranges per reference", () => {
    expect(
      POINTER_COMPONENTS.map((component: PointerComponent): string => component.ref).sort(),
    ).toEqual(Object.keys(SOLIDCRAFT_HEIGHTS).sort());
    for (const [ref, expected] of Object.entries(SOLIDCRAFT_HEIGHTS)) {
      expect(componentByRef(ref).height, `${ref} SolidCraft height`).toEqual(expected);
    }
  });

  it("keeps the modelled height ranges on the correct face", () => {
    expect(POINTER_COMPONENTS.filter((component) => component.side === "back").map((component) => component.ref)).toEqual(
      LAYOUT.components
        .filter((component) => component.side === "B")
        .map((component) => component.ref),
    );
    for (const component of POINTER_COMPONENTS) {
      expect(component.height.min, `${component.ref} height min`).toBeLessThan(component.height.max);
      if (component.side === "front") {
        expect(component.height.min, `${component.ref} sits on the front face`).toBe(
          POINTER_BOARD.thickness,
        );
      } else {
        expect(component.height.max, `${component.ref} sits behind the back face`).toBe(0);
      }
    }
  });

  it("matches the ergonomic regions, clearances and thumb zone", () => {
    const ergonomics: LayoutErgonomics = LAYOUT.ergonomics;
    // The JSON rectangles also carry prose descriptions; compare geometry only.
    expect(POINTER_ERGONOMICS.grip).toEqual(rectOf(ergonomics.grip));
    expect(POINTER_ERGONOMICS.thumbZone).toEqual({
      center: { x: ergonomics.thumb_button_zone.center[0], y: ergonomics.thumb_button_zone.center[1] },
      radius: ergonomics.thumb_button_zone.radius,
    });
    expect(POINTER_ERGONOMICS.clearBelowButton).toEqual(rectOf(ergonomics.clear_below_button));
    expect(POINTER_ERGONOMICS.usbEdge).toEqual({
      edge: ergonomics.usb_edge.edge,
      x: ergonomics.usb_edge.x,
    });
    expect(POINTER_ERGONOMICS.bottomEdgeMargin).toBe(ergonomics.bottom_edge_margin.value);
    expect(POINTER_ERGONOMICS.u1BottomEdgeMargin).toBe(ergonomics.u1_bottom_edge_margin.value);
    expect(POINTER_ERGONOMICS.buttonToEsp32Gap).toBe(ergonomics.button_to_esp32_gap.value);
  });

  it("derives the ergonomic numbers from the placed courtyards", () => {
    const button: PointerComponent = componentByRef("SW1");
    const controller: PointerComponent = componentByRef("U1");

    expect(POINTER_ERGONOMICS.thumbZone.center).toEqual(button.origin);
    expect(POINTER_ERGONOMICS.clearBelowButton).toEqual({
      x1: button.courtyard.x1,
      y1: button.courtyard.y2,
      x2: button.courtyard.x2,
      y2: POINTER_BOARD.height,
    });
    expect(POINTER_ERGONOMICS.bottomEdgeMargin).toBeCloseTo(
      POINTER_BOARD.height - button.courtyard.y2,
      12,
    );
    expect(POINTER_ERGONOMICS.u1BottomEdgeMargin).toBeCloseTo(
      POINTER_BOARD.height - controller.courtyard.y2,
      12,
    );
    expect(POINTER_ERGONOMICS.buttonToEsp32Gap).toBeCloseTo(
      controller.courtyard.x1 - button.courtyard.x2,
      12,
    );
    expect(POINTER_ERGONOMICS.usbEdge.x).toBe(POINTER_BOARD.width);
  });

  it("matches the back-face ToF beam and its optical aperture", () => {
    const expected: LayoutBeam = LAYOUT.ergonomics.tof_beam;
    const beam = POINTER_ERGONOMICS.beam;
    const tof: PointerComponent = componentByRef("U3");

    expect(beam.origin).toEqual({ x: expected.origin[0], y: expected.origin[1] });
    expect(beam.originFace).toBe(expected.origin_face);
    expect(beam.direction).toEqual(expected.direction);
    expect(beam.halfAngleDeg).toBe(expected.half_angle_deg);
    expect(beam.length).toBe(expected.length);
    expect(beam.origin).toEqual(tof.origin);
    expect(tof.side).toBe("back");
    expect(tof.zone).toBe("tof");
    expect(Math.hypot(...beam.direction)).toBeCloseTo(1, 12);
    expect(beam.direction[2]).toBeLessThan(0);
  });

  it("anchors the modelled details to their owning components", () => {
    const button: PointerComponent = componentByRef("SW1");
    const tof: PointerComponent = componentByRef("U3");
    const controller: PointerComponent = componentByRef("U1");

    expect(centerOf(POINTER_BUTTON_CAP.rect)).toEqual(button.origin);
    expect(POINTER_BUTTON_CAP.height.min).toBe(button.height.max);
    expect(centerOf(POINTER_TOF_APERTURE.rect)).toEqual(tof.origin);
    expect(POINTER_TOF_APERTURE.height.max).toBe(tof.height.min);
    expect(POINTER_USB.rect.x2).toBe(POINTER_BOARD.width);
    expect(centerOf(POINTER_USB.rect).y).toBe(controller.origin.y);
    expect(POINTER_USB.rect.y1).toBeGreaterThanOrEqual(controller.courtyard.y1);
    expect(POINTER_USB.rect.y2).toBeLessThanOrEqual(controller.courtyard.y2);
  });

  it("indexes every component by reference, including the DNP resistors", () => {
    expect(POINTER_COMPONENTS_BY_REF.size).toBe(LAYOUT.components.length);
    for (const expected of LAYOUT.components) {
      expect(POINTER_COMPONENTS_BY_REF.get(expected.ref)).toBe(pointerComponent(expected.ref));
    }
    expect(pointerComponent("R1")?.dnp).toBe(true);
    expect(pointerComponent("R2")?.dnp).toBe(true);
    expect(pointerComponent("not-a-ref")).toBeUndefined();
  });

  it("maps the KiCad board frame onto the stage with the front face up", () => {
    expect(toStagePoint(0, 0, 0)).toEqual({ x: -80, y: 0, z: -27.5 });
    expect(toStagePoint(160, 55, 1.6)).toEqual({ x: 80, y: 1.6, z: 27.5 });
    expect(toStagePoint(80, 27.5, 0.8)).toEqual({ x: 0, y: 0.8, z: 0 });

    // +z in the board frame is out of the front face; it becomes stage +y.
    expect(toStageDirection(0, 0, 1)).toEqual({ x: 0, y: 1, z: 0 });
    // The ToF beam leaves the back face along -z, so it points at stage -y.
    expect(toStageDirection(0, 0, -1)).toEqual({ x: 0, y: -1, z: 0 });
    expect(toStageDirection(1, 0, 0)).toEqual({ x: 1, y: 0, z: 0 });
    expect(toStageDirection(0, 1, 0)).toEqual({ x: 0, y: 0, z: 1 });
  });

  it("builds the truncated ToF cone from the back aperture along the back normal", () => {
    const beam = POINTER_ERGONOMICS.beam;
    const geometry: BeamStageGeometry = pointerBeamStageGeometry();
    const halfAngleRad: number = (beam.halfAngleDeg * Math.PI) / 180;
    const expectedStart: StagePoint = toStagePoint(
      beam.origin.x,
      beam.origin.y,
      POINTER_TOF_APERTURE.height.min,
    );
    const expectedDirection: StageDirection = toStageDirection(...beam.direction);
    const expectedEndRadius: number = 1 + Math.tan(halfAngleRad) * beam.length;

    // The cone starts at the back-side optical aperture: its x/z centre on the
    // aperture's outer face, not at the board centre or the front face.
    expect(geometry.start).toEqual(expectedStart);
    expect(geometry.start).toEqual(
      toStagePoint(
        (POINTER_TOF_APERTURE.rect.x1 + POINTER_TOF_APERTURE.rect.x2) / 2,
        (POINTER_TOF_APERTURE.rect.y1 + POINTER_TOF_APERTURE.rect.y2) / 2,
        POINTER_TOF_APERTURE.height.min,
      ),
    );
    expect(geometry.start).toEqual({ x: -57, y: -9, z: -0.5 });

    // The beam leaves the back face along the board normal: stage -Y, no drift.
    expect(geometry.direction).toEqual(expectedDirection);
    expect(geometry.direction).toEqual({ x: 0, y: -1, z: 0 });
    expect(geometry.end).toEqual({
      x: expectedStart.x + expectedDirection.x * beam.length,
      y: expectedStart.y + expectedDirection.y * beam.length,
      z: expectedStart.z + expectedDirection.z * beam.length,
    });
    expect(geometry.end).toEqual({ x: -57, y: -39, z: -0.5 });
    expect(geometry.end.y).toBeLessThan(geometry.start.y);

    // Truncated cone: 1 mm at the aperture, widening by tan(half angle) * length.
    expect(geometry.startRadius).toBe(1);
    expect(geometry.endRadius).toBeCloseTo(expectedEndRadius, 12);
    expect(geometry.endRadius).toBeCloseTo(7.65084, 5);
    expect(geometry.endRadius).toBeGreaterThan(geometry.startRadius);
  });
});

function expectedZoneIds(): readonly PointerZoneId[] {
  return ["tof", "front", "antenna"];
}

function centerOf(rect: LayoutRect): { readonly x: number; readonly y: number } {
  return { x: (rect.x1 + rect.x2) / 2, y: (rect.y1 + rect.y2) / 2 };
}

function rectOf(rect: LayoutRect): LayoutRect {
  return { x1: rect.x1, y1: rect.y1, x2: rect.x2, y2: rect.y2 };
}

/** Rotates a courtyard offset about the component origin (KiCad degrees, CCW). */
function rotateOffset(
  offsetX: number,
  offsetY: number,
  rotationDeg: number,
): { readonly x: number; readonly y: number } {
  const angle: number = (rotationDeg * Math.PI) / 180;
  const cos: number = Math.cos(angle);
  const sin: number = Math.sin(angle);
  return { x: offsetX * cos - offsetY * sin, y: offsetX * sin + offsetY * cos };
}

/** The axis-aligned courtyard implied by origin, rotated offsets, and rotation. */
function courtyardFromOffsets(
  origin: readonly [number, number],
  offsets: LayoutOffsets,
  rotationDeg: number,
): LayoutRect {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const offsetX of offsets.x) {
    for (const offsetY of offsets.y) {
      const rotated: { readonly x: number; readonly y: number } = rotateOffset(
        offsetX,
        offsetY,
        rotationDeg,
      );
      xs.push(origin[0] + rotated.x);
      ys.push(origin[1] + rotated.y);
    }
  }
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
}

/** Compares mm geometry with a tolerance for floating-point rotation. */
function expectRectClose(actual: LayoutRect, expected: LayoutRect, label: string): void {
  expect(actual.x1, `${label} x1`).toBeCloseTo(expected.x1, 9);
  expect(actual.y1, `${label} y1`).toBeCloseTo(expected.y1, 9);
  expect(actual.x2, `${label} x2`).toBeCloseTo(expected.x2, 9);
  expect(actual.y2, `${label} y2`).toBeCloseTo(expected.y2, 9);
}
