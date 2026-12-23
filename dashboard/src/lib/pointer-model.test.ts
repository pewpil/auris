import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import type {
  BeamStageGeometry,
  CasingBox,
  CasingStageBounds,
  HeightRange,
  PointerComponent,
  PointerMountingHole,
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
  POINTER_CASING,
  POINTER_CASING_STAGE_BOUNDS,
  POINTER_COMPONENTS,
  POINTER_COMPONENTS_BY_REF,
  POINTER_ERGONOMICS,
  POINTER_MOUNTING_HOLES,
  POINTER_TOF_APERTURE,
  POINTER_USB,
  POINTER_ZONES,
  casingStageBounds,
  pointerBeamStageGeometry,
  pointerComponent,
  pointerShellStageBounds,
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

const LayoutPairSchema = z.tuple([z.number(), z.number()]);

const LayoutMountingHoleSchema = z.object({
  ref: z.string(),
  origin: LayoutPairSchema,
  drill: z.number(),
  type: z.literal("NPTH"),
  purpose: z.string(),
});

const LayoutCasingBoxSchema = z.object({
  x1: z.number(),
  y1: z.number(),
  x2: z.number(),
  y2: z.number(),
  z1: z.number(),
  z2: z.number(),
});

const LayoutCasingShellSchema = z.object({
  z1: z.number(),
  z2: z.number(),
  cavity_z1: z.number(),
  cavity_z2: z.number(),
});

const LayoutTofBeamHoleSchema = z.object({
  center: LayoutPairSchema,
  solidcraft_center: LayoutPairSchema,
  diameter: z.number(),
  z: LayoutPairSchema,
  beam_model: z.object({
    aperture_plane_z: z.number(),
    aperture_radius: z.number(),
    half_angle_deg: z.number(),
    radius_at_wall_inner_face: z.number(),
    radius_at_wall_outer_face: z.number(),
  }),
});

const LayoutUsbOpeningSchema = z.object({
  shell: z.literal("front"),
  wall: z.literal("+x"),
  x: LayoutPairSchema,
  y: LayoutPairSchema,
  z: LayoutPairSchema,
});

const LayoutButtonOpeningSchema = z.object({
  shell: z.literal("front"),
  wall: z.string(),
  center: LayoutPairSchema,
  diameter: z.number(),
  z: LayoutPairSchema,
});

const LayoutButtonPlungerSchema = z.object({
  center: LayoutPairSchema,
  diameter: z.number(),
  z: LayoutPairSchema,
});

const LayoutBossesSchema = z.object({
  count: z.number(),
  refs: z.array(z.string()),
  diameter: z.number(),
  through_hole: z.number(),
  front_z: LayoutPairSchema,
  back_z: LayoutPairSchema,
});

const LayoutFastenersSchema = z.object({
  type: z.literal("hex_bolts"),
  count: z.number(),
  bolt: z.object({
    head_height: z.number(),
    across_flats: z.number(),
    across_corners: z.number(),
    shank_diameter: z.number(),
    length: z.number(),
    shank_needed: z.number(),
    head_face_z: LayoutPairSchema,
  }),
  nut: z.object({
    across_flats: z.number(),
    height: z.number(),
    face_z: LayoutPairSchema,
  }),
});

const LayoutCasingSchema = z.object({
  split_plane_z: z.number(),
  wall_thickness: z.number(),
  board_edge_clearance: z.number(),
  inner_cavity: LayoutCasingBoxSchema,
  outer_shell: LayoutCasingBoxSchema,
  front_shell: LayoutCasingShellSchema,
  back_shell: LayoutCasingShellSchema,
  tof_beam_hole: LayoutTofBeamHoleSchema,
  usb_opening: LayoutUsbOpeningSchema,
  button_opening: LayoutButtonOpeningSchema,
  button_plunger: LayoutButtonPlungerSchema,
  bosses: LayoutBossesSchema,
  fasteners: LayoutFastenersSchema,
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
  mounting_holes: z.array(LayoutMountingHoleSchema),
  casing: LayoutCasingSchema,
});

type LayoutRect = z.infer<typeof LayoutRectSchema>;
type LayoutZone = z.infer<typeof LayoutZoneSchema>;
type LayoutOffsets = z.infer<typeof LayoutOffsetsSchema>;
type LayoutComponent = z.infer<typeof LayoutComponentSchema>;
type LayoutBeam = z.infer<typeof LayoutBeamSchema>;
type LayoutErgonomics = z.infer<typeof LayoutErgonomicsSchema>;
type LayoutMountingHole = z.infer<typeof LayoutMountingHoleSchema>;
type LayoutCasing = z.infer<typeof LayoutCasingSchema>;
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

describe("pointer casing and mounting-hole lockstep with the handheld layout", () => {
  it("matches every canonical mounting hole", () => {
    expect(POINTER_MOUNTING_HOLES.map((hole: PointerMountingHole): string => hole.ref)).toEqual(
      LAYOUT.mounting_holes.map((hole: LayoutMountingHole): string => hole.ref),
    );
    for (const expected of LAYOUT.mounting_holes) {
      const actual: PointerMountingHole = mountingHoleByRef(expected.ref);
      expect(actual.origin, `${expected.ref} origin`).toEqual(pointOf(expected.origin));
      expect(actual.drill, `${expected.ref} drill`).toBe(expected.drill);
      expect(actual.type, `${expected.ref} type`).toBe(expected.type);
      expect(actual.bossDiameter, `${expected.ref} boss envelope`).toBe(
        LAYOUT.casing.bosses.diameter,
      );
      expect(expected.purpose.length, `${expected.ref} purpose`).toBeGreaterThan(0);
    }
  });

  it("keeps every mounting hole inside the board and clear of the others", () => {
    for (const hole of POINTER_MOUNTING_HOLES) {
      const radius: number = hole.drill / 2;
      expect(hole.origin.x, `${hole.ref} x`).toBeGreaterThanOrEqual(radius);
      expect(hole.origin.x, `${hole.ref} x`).toBeLessThanOrEqual(POINTER_BOARD.width - radius);
      expect(hole.origin.y, `${hole.ref} y`).toBeGreaterThanOrEqual(radius);
      expect(hole.origin.y, `${hole.ref} y`).toBeLessThanOrEqual(POINTER_BOARD.height - radius);
      for (const other of POINTER_MOUNTING_HOLES) {
        if (other.ref === hole.ref) {
          continue;
        }
        expect(
          Math.hypot(hole.origin.x - other.origin.x, hole.origin.y - other.origin.y),
          `${hole.ref}/${other.ref} spacing`,
        ).toBeGreaterThan(hole.drill);
      }
    }
  });

  it("matches the canonical casing envelope, split plane and wall", () => {
    const casing: LayoutCasing = LAYOUT.casing;
    expect(POINTER_CASING.splitPlaneZ).toBe(casing.split_plane_z);
    expect(POINTER_CASING.wallThickness).toBe(casing.wall_thickness);
    expect(POINTER_CASING.boardEdgeClearance).toBe(casing.board_edge_clearance);
    expect(POINTER_CASING.innerCavity).toEqual(boxOf(casing.inner_cavity));
    expect(POINTER_CASING.outerShell).toEqual(boxOf(casing.outer_shell));

    // The split is the PCB midplane, and both shells meet there.
    expect(POINTER_CASING.splitPlaneZ).toBe(POINTER_BOARD.thickness / 2);
    expect(POINTER_CASING.frontShell.z.min).toBe(POINTER_CASING.splitPlaneZ);
    expect(POINTER_CASING.backShell.z.max).toBe(POINTER_CASING.splitPlaneZ);
  });

  it("derives the cavity and both shell cavities from the envelope and wall", () => {
    const outer: CasingBox = POINTER_CASING.outerShell;
    const wall: number = POINTER_CASING.wallThickness;
    expect(POINTER_CASING.innerCavity).toEqual({
      rect: {
        x1: outer.rect.x1 + wall,
        y1: outer.rect.y1 + wall,
        x2: outer.rect.x2 - wall,
        y2: outer.rect.y2 - wall,
      },
      z: { min: outer.z.min + wall, max: outer.z.max - wall },
    });
    expect(POINTER_CASING.frontShell.cavityZ).toEqual({
      min: POINTER_CASING.frontShell.z.min,
      max: POINTER_CASING.frontShell.z.max - wall,
    });
    expect(POINTER_CASING.backShell.cavityZ).toEqual({
      min: POINTER_CASING.backShell.z.min + wall,
      max: POINTER_CASING.backShell.z.max,
    });
  });

  it("matches the canonical shell z spans and cavities", () => {
    const casing: LayoutCasing = LAYOUT.casing;
    expect(POINTER_CASING.frontShell).toEqual({
      z: rangeOf([casing.front_shell.z1, casing.front_shell.z2]),
      cavityZ: rangeOf([casing.front_shell.cavity_z1, casing.front_shell.cavity_z2]),
    });
    expect(POINTER_CASING.backShell).toEqual({
      z: rangeOf([casing.back_shell.z1, casing.back_shell.z2]),
      cavityZ: rangeOf([casing.back_shell.cavity_z1, casing.back_shell.cavity_z2]),
    });
  });

  it("matches the canonical ToF beam hole and its beam model", () => {
    const hole = LAYOUT.casing.tof_beam_hole;
    expect(POINTER_CASING.tofBeamHole.center).toEqual(pointOf(hole.center));
    expect(POINTER_CASING.tofBeamHole.solidcraftCenter).toEqual(
      pointOf(hole.solidcraft_center),
    );
    expect(POINTER_CASING.tofBeamHole.diameter).toBe(hole.diameter);
    expect(POINTER_CASING.tofBeamHole.z).toEqual(rangeOf(hole.z));

    // The hole is centred on the ToF aperture's beam axis, and the beam radius
    // at both wall faces follows the aperture-cone formula.
    expect(POINTER_CASING.tofBeamHole.center).toEqual(POINTER_ERGONOMICS.beam.origin);
    expect(hole.beam_model.half_angle_deg).toBe(POINTER_ERGONOMICS.beam.halfAngleDeg);
    const tanHalfAngle: number = Math.tan(
      (hole.beam_model.half_angle_deg * Math.PI) / 180,
    );
    const radiusAt = (z: number): number =>
      hole.beam_model.aperture_radius + (hole.beam_model.aperture_plane_z - z) * tanHalfAngle;
    expect(hole.beam_model.radius_at_wall_inner_face).toBeCloseTo(
      radiusAt(POINTER_CASING.tofBeamHole.z.max),
      3,
    );
    expect(hole.beam_model.radius_at_wall_outer_face).toBeCloseTo(
      radiusAt(POINTER_CASING.tofBeamHole.z.min),
      3,
    );
    // The cone clears the Ø5 hole at its tightest point.
    expect(hole.beam_model.radius_at_wall_outer_face).toBeLessThan(
      POINTER_CASING.tofBeamHole.diameter / 2,
    );

    // SolidCraft frame: X is stage X, Y mirrors the board's downward y.
    expect(POINTER_CASING.tofBeamHole.solidcraftCenter).toEqual({
      x: POINTER_CASING.tofBeamHole.center.x - POINTER_BOARD_CENTER.x,
      y: POINTER_BOARD_CENTER.y - POINTER_CASING.tofBeamHole.center.y,
    });
  });

  it("keeps the rendered beam cone inside the back-shell ToF hole", () => {
    const hole = LAYOUT.casing.tof_beam_hole;
    const geometry: BeamStageGeometry = pointerBeamStageGeometry();
    const beam = POINTER_ERGONOMICS.beam;

    // The rendered cone starts on the casing record's aperture plane, with the
    // record's aperture radius: both records describe the same optical origin.
    expect(POINTER_TOF_APERTURE.height.min).toBe(hole.beam_model.aperture_plane_z);
    expect(geometry.start.y).toBe(hole.beam_model.aperture_plane_z);
    expect(geometry.startRadius).toBe(hole.beam_model.aperture_radius);

    // Cone radius at any stage Y, from the geometry the scene actually renders.
    // The beam points along -Y, so a lower stage Y is further along the cone.
    const tanHalfAngle: number =
      (geometry.endRadius - geometry.startRadius) / beam.length;
    expect(tanHalfAngle).toBeCloseTo(Math.tan((beam.halfAngleDeg * Math.PI) / 180), 12);
    const radiusAtStageY = (stageY: number): number =>
      geometry.startRadius + (geometry.start.y - stageY) * tanHalfAngle;

    // The back wall spans stage Y -12 (outer face) to -10 (inner face); the
    // cone must clear the Ø5 hole at both, and match the casing record's model.
    const holeRadius: number = POINTER_CASING.tofBeamHole.diameter / 2;
    expect(radiusAtStageY(POINTER_CASING.tofBeamHole.z.min)).toBeLessThan(holeRadius);
    expect(radiusAtStageY(POINTER_CASING.tofBeamHole.z.max)).toBeLessThan(holeRadius);
    expect(radiusAtStageY(POINTER_CASING.tofBeamHole.z.min)).toBeCloseTo(
      hole.beam_model.radius_at_wall_outer_face,
      3,
    );
    expect(radiusAtStageY(POINTER_CASING.tofBeamHole.z.max)).toBeCloseTo(
      hole.beam_model.radius_at_wall_inner_face,
      3,
    );
    // The cone narrows toward the aperture: the outer face is the tightest fit.
    expect(radiusAtStageY(POINTER_CASING.tofBeamHole.z.max)).toBeLessThan(
      radiusAtStageY(POINTER_CASING.tofBeamHole.z.min),
    );
  });

  it("matches the canonical USB and button openings and the case plunger", () => {
    const casing: LayoutCasing = LAYOUT.casing;
    expect(POINTER_CASING.usbOpening).toEqual({
      shell: casing.usb_opening.shell,
      wall: casing.usb_opening.wall,
      x: rangeOf(casing.usb_opening.x),
      y: rangeOf(casing.usb_opening.y),
      z: rangeOf(casing.usb_opening.z),
    });
    expect(POINTER_CASING.buttonOpening).toEqual({
      center: pointOf(casing.button_opening.center),
      diameter: casing.button_opening.diameter,
      z: rangeOf(casing.button_opening.z),
    });
    expect(POINTER_CASING.buttonPlunger).toEqual({
      center: pointOf(casing.button_plunger.center),
      diameter: casing.button_plunger.diameter,
      z: rangeOf(casing.button_plunger.z),
    });

    // The openings are sized around the parts they pass: the USB opening is the
    // front +x wall beyond the board edge (the shell reaches the edge), and the
    // plunger runs from the SW1 cap through the button opening, 2.0 mm proud
    // of the front shell outer face (its top level with the nut tops).
    expect(POINTER_CASING.usbOpening.x.min).toBe(POINTER_CASING.innerCavity.rect.x2);
    expect(POINTER_CASING.usbOpening.x.max).toBe(POINTER_CASING.outerShell.rect.x2);
    expect(POINTER_CASING.usbOpening.x.min).toBeGreaterThanOrEqual(POINTER_USB.rect.x2);
    expect(POINTER_CASING.usbOpening.y.min).toBeLessThanOrEqual(POINTER_USB.rect.y1);
    expect(POINTER_CASING.usbOpening.y.max).toBeGreaterThanOrEqual(POINTER_USB.rect.y2);
    expect(POINTER_CASING.usbOpening.z.min).toBeLessThanOrEqual(POINTER_USB.height.min);
    expect(POINTER_CASING.usbOpening.z.max).toBeGreaterThanOrEqual(POINTER_USB.height.max);
    expect(POINTER_CASING.buttonOpening.center).toEqual(componentByRef("SW1").origin);
    expect(POINTER_CASING.buttonPlunger.center).toEqual(POINTER_CASING.buttonOpening.center);
    expect(POINTER_CASING.buttonPlunger.diameter).toBeLessThan(
      POINTER_CASING.buttonOpening.diameter,
    );
    expect(POINTER_CASING.buttonPlunger.z.min).toBe(POINTER_BUTTON_CAP.height.max);
    expect(POINTER_CASING.buttonOpening.z.max).toBe(POINTER_CASING.frontShell.z.max);
    // The cap protrudes strictly beyond the shell, 2.0 mm past its outer face.
    expect(POINTER_CASING.buttonPlunger.z.max).toBe(POINTER_CASING.buttonOpening.z.max + 2.0);
    expect(POINTER_CASING.buttonPlunger.z.max).toBe(POINTER_CASING.outerShell.z.max + 2.0);
    expect(POINTER_CASING.buttonPlunger.z.max).toBeGreaterThan(POINTER_CASING.outerShell.z.max);
    expect(POINTER_CASING.buttonPlunger.z.max).toBe(17.6);
  });

  it("matches the canonical bosses and ties them to the mounting holes", () => {
    const bosses = LAYOUT.casing.bosses;
    expect(POINTER_CASING.bosses).toEqual({
      count: bosses.count,
      refs: bosses.refs,
      diameter: bosses.diameter,
      throughHole: bosses.through_hole,
      frontZ: rangeOf(bosses.front_z),
      backZ: rangeOf(bosses.back_z),
    });
    expect(POINTER_CASING.bosses.count).toBe(POINTER_MOUNTING_HOLES.length);
    expect(POINTER_CASING.bosses.refs).toEqual(
      POINTER_MOUNTING_HOLES.map((hole: PointerMountingHole): string => hole.ref),
    );
    for (const hole of POINTER_MOUNTING_HOLES) {
      expect(hole.drill, `${hole.ref} through hole`).toBe(POINTER_CASING.bosses.throughHole);
      expect(hole.bossDiameter, `${hole.ref} boss`).toBe(POINTER_CASING.bosses.diameter);
    }
    // Each boss runs from a PCB face to its outer wall.
    expect(POINTER_CASING.bosses.frontZ.min).toBe(POINTER_BOARD.thickness);
    expect(POINTER_CASING.bosses.frontZ.max).toBe(POINTER_CASING.outerShell.z.max);
    expect(POINTER_CASING.bosses.backZ.min).toBe(POINTER_CASING.outerShell.z.min);
    expect(POINTER_CASING.bosses.backZ.max).toBe(0);
  });

  it("matches the canonical hex bolts, nuts and their seats", () => {
    const fasteners = LAYOUT.casing.fasteners;
    expect(POINTER_CASING.fasteners).toEqual({
      type: fasteners.type,
      count: fasteners.count,
      bolt: {
        headHeight: fasteners.bolt.head_height,
        acrossFlats: fasteners.bolt.across_flats,
        acrossCorners: fasteners.bolt.across_corners,
        shankDiameter: fasteners.bolt.shank_diameter,
        length: fasteners.bolt.length,
        shankNeeded: fasteners.bolt.shank_needed,
        headFaceZ: rangeOf(fasteners.bolt.head_face_z),
      },
      nut: {
        acrossFlats: fasteners.nut.across_flats,
        height: fasteners.nut.height,
        faceZ: rangeOf(fasteners.nut.face_z),
      },
    });

    const bolt = POINTER_CASING.fasteners.bolt;
    const nut = POINTER_CASING.fasteners.nut;
    expect(POINTER_CASING.fasteners.count).toBe(POINTER_MOUNTING_HOLES.length);
    // Hex geometry: across corners = 2/sqrt(3) * across flats.
    expect(bolt.acrossCorners).toBeCloseTo((bolt.acrossFlats * 2) / Math.sqrt(3), 3);
    expect(nut.acrossFlats).toBe(bolt.acrossFlats);
    // The shank clears the PCB hole and spans back face -> PCB -> front face -> nut.
    expect(bolt.shankDiameter).toBeLessThan(POINTER_CASING.bosses.throughHole);
    expect(bolt.shankNeeded).toBeCloseTo(
      POINTER_CASING.outerShell.z.max - POINTER_CASING.outerShell.z.min + nut.height,
      6,
    );
    expect(bolt.length).toBeGreaterThan(bolt.shankNeeded);
    // The head seats on the back outer face; the nut on the front outer face.
    expect(bolt.headFaceZ.max).toBe(POINTER_CASING.outerShell.z.min);
    expect(nut.faceZ.min).toBe(POINTER_CASING.outerShell.z.max);
  });

  it("maps the casing and fastener extents onto the stage frame", () => {
    const outer: CasingStageBounds = casingStageBounds(POINTER_CASING.outerShell);
    expect(outer).toEqual({
      x: { min: -83, max: 83 },
      y: { min: -12, max: 15.6 },
      z: { min: -30.5, max: 30.5 },
    });

    const hardwareY: HeightRange = {
      min: Math.min(
        outer.y.min,
        POINTER_CASING.fasteners.bolt.headFaceZ.min,
        POINTER_CASING.fasteners.nut.faceZ.min,
        POINTER_CASING.buttonPlunger.z.min,
      ),
      max: Math.max(
        outer.y.max,
        POINTER_CASING.fasteners.bolt.headFaceZ.max,
        POINTER_CASING.fasteners.nut.faceZ.max,
        POINTER_CASING.buttonPlunger.z.max,
      ),
    };
    expect(POINTER_CASING_STAGE_BOUNDS).toEqual({ x: outer.x, y: hardwareY, z: outer.z });
    expect(POINTER_CASING_STAGE_BOUNDS).toEqual({
      x: { min: -83, max: 83 },
      y: { min: -13.6, max: 17.6 },
      z: { min: -30.5, max: 30.5 },
    });

    expect(pointerShellStageBounds("front")).toEqual({
      x: outer.x,
      y: POINTER_CASING.frontShell.z,
      z: outer.z,
    });
    expect(pointerShellStageBounds("back")).toEqual({
      x: outer.x,
      y: POINTER_CASING.backShell.z,
      z: outer.z,
    });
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

function mountingHoleByRef(ref: string): PointerMountingHole {
  const hole: PointerMountingHole | undefined = POINTER_MOUNTING_HOLES.find(
    (candidate) => candidate.ref === ref,
  );
  if (hole === undefined) {
    throw new Error(`missing pointer mounting hole ${ref}`);
  }
  return hole;
}

/** JSON [min, max] pair as the model's HeightRange. */
function rangeOf(pair: readonly [number, number]): HeightRange {
  return { min: pair[0], max: pair[1] };
}

/** JSON [x, y] point as the model's Point2 shape. */
function pointOf(pair: readonly [number, number]): { readonly x: number; readonly y: number } {
  return { x: pair[0], y: pair[1] };
}

/** JSON x/y/z1/z2 box as the model's CasingBox. */
function boxOf(box: z.infer<typeof LayoutCasingBoxSchema>): CasingBox {
  return {
    rect: { x1: box.x1, y1: box.y1, x2: box.x2, y2: box.y2 },
    z: { min: box.z1, max: box.z2 },
  };
}
