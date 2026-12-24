import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import type {
  CasingBox,
  CasingStageBounds,
  CasingStrapKeeper,
  HeadpieceCasing,
  HeadpieceComponent,
  HeadpieceMountingHole,
  HeadpieceSide,
  HeadpieceZone,
  HeadpieceZoneId,
  HeightRange,
  Rect,
  StageDirection,
  StagePoint,
} from "./headpiece-model";
import {
  HEADPIECE_BOARD,
  HEADPIECE_BOARD_CENTER,
  HEADPIECE_CAMERA,
  HEADPIECE_CAMERA_CABLE,
  HEADPIECE_CAMERA_HOLES,
  HEADPIECE_CASING,
  HEADPIECE_CASING_STAGE_BOUNDS,
  HEADPIECE_COMPONENTS,
  HEADPIECE_COMPONENTS_BY_REF,
  HEADPIECE_ESP32_CABLE,
  HEADPIECE_MOUNTING_HOLES,
  HEADPIECE_U1_USB,
  HEADPIECE_ZONES,
  casingStageBounds,
  headpieceComponent,
  headpieceShellStageBounds,
  headpieceWithFastenersStageBounds,
  strapKeeperStageBounds,
  toStageDirection,
  toStagePoint,
} from "./headpiece-model";

// The canonical provisional geometry lives outside the dashboard. Resolve it
// from this module's URL (dashboard/src/lib -> repo root) so the test is
// portable and independent of the process working directory.
const LAYOUT_PATH: URL = new URL(
  "../../../electronics/headpiece/layout/headpiece-layout.json",
  import.meta.url,
);

const LayoutPairSchema = z.tuple([z.number(), z.number()]);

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
  side: z.enum(["F", "B", "both"]),
  purpose: z.string(),
});

const LayoutOffsetsSchema = z.object({
  x: LayoutPairSchema,
  y: LayoutPairSchema,
});

const LayoutHeightSchema = z.object({
  z_min: z.number(),
  z_max: z.number(),
  assumed: z.boolean(),
  basis: z.string(),
});

const LayoutBodyRectSchema = LayoutRectSchema.extend({
  width: z.number(),
  height: z.number(),
  z_range: LayoutPairSchema,
});

const LayoutComponentSchema = z.object({
  ref: z.string(),
  value: z.string(),
  footprint: z.string(),
  side: z.enum(["F", "B"]),
  origin: LayoutPairSchema,
  rotation_deg: z.number(),
  dnp: z.boolean(),
  courtyard_offsets: LayoutOffsetsSchema,
  courtyard: LayoutRectSchema,
  body_rect: LayoutBodyRectSchema.optional(),
  height_mm: LayoutHeightSchema,
  role: z.string(),
});

const LayoutCameraHoleSchema = z.object({
  ref: z.string(),
  origin: LayoutPairSchema,
  drill: z.number(),
  type: z.literal("NPTH"),
});

const LayoutCameraSchema = z.object({
  ref: z.string(),
  value: z.string(),
  footprint: z.string(),
  side: z.enum(["F", "B"]),
  origin: LayoutPairSchema,
  rotation_deg: z.number(),
  outline: LayoutRectSchema.extend({ width: z.number(), height: z.number() }),
  courtyard_offsets: LayoutOffsetsSchema,
  courtyard: LayoutRectSchema,
  mounting_holes: z.array(LayoutCameraHoleSchema),
  mechanics: z.object({
    module_board_z: LayoutPairSchema,
    lens: z.object({
      center: LayoutPairSchema,
      barrel_diameter_mm: z.number(),
      z_range: LayoutPairSchema,
    }),
    usb_connector: z.object({
      center: LayoutPairSchema,
      x_range: LayoutPairSchema,
      y_range: LayoutPairSchema,
      z_range: LayoutPairSchema,
    }),
    blockout: z.object({
      camera_assembly_z: LayoutPairSchema,
      screw_head_z: LayoutPairSchema,
    }),
  }),
});

const LayoutHoleSchema = z.object({
  ref: z.string(),
  origin: LayoutPairSchema,
  drill: z.number(),
  type: z.literal("NPTH"),
  purpose: z.string(),
});

const LayoutBoxSchema = z.object({
  x1: z.number(),
  y1: z.number(),
  x2: z.number(),
  y2: z.number(),
  z1: z.number(),
  z2: z.number(),
});

const LayoutShellSchema = z.object({
  name: z.string(),
  z1: z.number(),
  z2: z.number(),
  cavity_z1: z.number(),
  cavity_z2: z.number(),
});

const LayoutKeeperBoxSchema = z.object({
  x: LayoutPairSchema,
  y: LayoutPairSchema,
  z: LayoutPairSchema,
});

const LayoutKeeperInstanceSchema = z.object({
  layout: z.object({
    bar: LayoutKeeperBoxSchema,
    top_strut: LayoutKeeperBoxSchema,
    bottom_strut: LayoutKeeperBoxSchema,
    opening: LayoutKeeperBoxSchema,
  }),
  solidcraft: z.object({
    bar: LayoutKeeperBoxSchema,
    top_strut: LayoutKeeperBoxSchema,
    bottom_strut: LayoutKeeperBoxSchema,
    opening: LayoutKeeperBoxSchema,
  }),
});

const LayoutCasingSchema = z.object({
  split_plane_z: z.number(),
  wall_thickness: z.number(),
  board_edge_clearance: z.number(),
  outer_shell: LayoutBoxSchema.extend({
    width: z.number(),
    height: z.number(),
    depth: z.number(),
  }),
  inner_cavity: LayoutBoxSchema,
  front_shell: LayoutShellSchema,
  back_shell: LayoutShellSchema,
  camera_aperture: z.object({
    center: LayoutPairSchema,
    solidcraft_center: LayoutPairSchema,
    diameter: z.number(),
    radius: z.number(),
    wall: z.literal("front"),
    z: LayoutPairSchema,
  }),
  camera_usb_opening: z.object({
    wall: z.string(),
    x_range: LayoutPairSchema,
    y_range: LayoutPairSchema,
    z_range: LayoutPairSchema,
    solidcraft: z.object({
      x: LayoutPairSchema,
      y: LayoutPairSchema,
      z: LayoutPairSchema,
    }),
  }),
  esp32_usb_opening: z.object({
    wall: z.string(),
    x_range: LayoutPairSchema,
    y_range: LayoutPairSchema,
    z_range: LayoutPairSchema,
  }),
  strap_keepers: z.object({
    integral_with: z.string(),
    integral: z.boolean(),
    strap_modeled: z.boolean(),
    strap: z.object({ width_mm: z.number() }),
    opening_dimensions: z.object({
      depth_x_mm: z.number(),
      height_y_mm: z.number(),
      thickness_z_mm: z.number(),
    }),
    instances: z.object({
      left: LayoutKeeperInstanceSchema,
      right: LayoutKeeperInstanceSchema,
    }),
  }),
  bosses: z.object({
    count: z.number(),
    refs: z.array(z.string()),
    diameter: z.number(),
    through_hole: z.number(),
    positions: z.array(z.object({ ref: z.string(), layout: LayoutPairSchema })),
    front_z: LayoutPairSchema,
    back_z: LayoutPairSchema,
  }),
  fasteners: z.object({
    type: z.literal("hex_bolts"),
    count: z.number(),
    bolt: z.object({
      head_height: z.number(),
      across_flats: z.number(),
      shank_diameter: z.number(),
      head_face_z: LayoutPairSchema,
      shank_z_range: LayoutPairSchema,
    }),
    nut: z.object({
      across_flats: z.number(),
      height: z.number(),
      bore_diameter: z.number(),
      face_z: LayoutPairSchema,
    }),
  }),
});

const HeadpieceLayoutSchema = z.object({
  schema: z.string(),
  status: z.string(),
  units: z.literal("mm"),
  board: LayoutBoardSchema,
  zones: z.object({
    camera_mount: LayoutZoneSchema,
    antenna_keepout: LayoutZoneSchema,
  }),
  components: z.array(LayoutComponentSchema),
  camera: LayoutCameraSchema,
  mounting_holes: z.array(LayoutHoleSchema),
  casing: LayoutCasingSchema,
});

type LayoutZone = z.infer<typeof LayoutZoneSchema>;
type LayoutComponent = z.infer<typeof LayoutComponentSchema>;
type LayoutCameraHole = z.infer<typeof LayoutCameraHoleSchema>;
type LayoutHole = z.infer<typeof LayoutHoleSchema>;
type LayoutKeeperBox = z.infer<typeof LayoutKeeperBoxSchema>;
type LayoutKeeperInstance = z.infer<typeof LayoutKeeperInstanceSchema>;
type LayoutCasing = z.infer<typeof LayoutCasingSchema>;
type HeadpieceLayout = z.infer<typeof HeadpieceLayoutSchema>;

const parsedLayout: unknown = JSON.parse(readFileSync(LAYOUT_PATH, "utf8"));
const LAYOUT: HeadpieceLayout = HeadpieceLayoutSchema.parse(parsedLayout);

// SolidCraft blockout Z extents per reference, from
// electronics/headpiece/layout/solidcraft/README.md and the layout record.
const SOLIDCRAFT_HEIGHTS: Readonly<Record<string, HeightRange>> = {
  U1: { min: -11, max: 0 },
  U2: { min: 1.6, max: 13.1 },
  U3: { min: 1.6, max: 12.1 },
  C1: { min: 1.6, max: 5.6 },
  C2: { min: 1.6, max: 5.6 },
  C3: { min: 1.6, max: 8.6 },
  R1: { min: 1.6, max: 4.9 },
  R2: { min: 1.6, max: 4.9 },
};

function layoutSide(side: "F" | "B"): HeadpieceSide {
  return side === "F" ? "front" : "back";
}

function zoneById(id: HeadpieceZoneId): HeadpieceZone {
  const zone: HeadpieceZone | undefined = HEADPIECE_ZONES.find(
    (candidate: HeadpieceZone): boolean => candidate.id === id,
  );
  if (zone === undefined) {
    throw new Error(`missing headpiece zone ${id}`);
  }
  return zone;
}

function componentByRef(ref: string): HeadpieceComponent {
  const component: HeadpieceComponent | undefined = headpieceComponent(ref);
  if (component === undefined) {
    throw new Error(`missing headpiece component ${ref}`);
  }
  return component;
}

function rectOf(box: LayoutKeeperBox): Rect {
  return { x1: box.x[0], y1: box.y[0], x2: box.x[1], y2: box.y[1] };
}

function zOf(box: LayoutKeeperBox): HeightRange {
  return { min: box.z[0], max: box.z[1] };
}

function assertKeeperBox(actual: CasingBox, expected: LayoutKeeperBox, label: string): void {
  expect(actual.rect, `${label} rect`).toEqual(rectOf(expected));
  expect(actual.z, `${label} z`).toEqual(zOf(expected));
}

function assertKeeper(actual: CasingStrapKeeper, expected: LayoutKeeperInstance): void {
  assertKeeperBox(actual.bar, expected.layout.bar, `${actual.side} bar`);
  assertKeeperBox(actual.topStrut, expected.layout.top_strut, `${actual.side} top strut`);
  assertKeeperBox(actual.bottomStrut, expected.layout.bottom_strut, `${actual.side} bottom strut`);
  assertKeeperBox(actual.opening, expected.layout.opening, `${actual.side} opening`);
}

describe("headpiece model lockstep with the carrier layout", () => {
  it("reads the provisional canonical layout record", () => {
    expect(LAYOUT.schema).toBe("auris.headpiece.layout/1");
    expect(LAYOUT.status).toContain("PROVISIONAL");
    expect(LAYOUT.units).toBe("mm");
    expect(LAYOUT.components).toHaveLength(8);
    expect(LAYOUT.mounting_holes).toHaveLength(4);
  });

  it("matches the canonical board outline and stack-up", () => {
    expect(HEADPIECE_BOARD.width).toBe(LAYOUT.board.outline.width);
    expect(HEADPIECE_BOARD.height).toBe(LAYOUT.board.outline.height);
    expect(HEADPIECE_BOARD.thickness).toBe(LAYOUT.board.thickness);
    expect(HEADPIECE_BOARD.layers).toBe(LAYOUT.board.layers);
    expect(HEADPIECE_BOARD.material).toBe(LAYOUT.board.material);
    expect(HEADPIECE_BOARD.outline).toEqual({
      x1: LAYOUT.board.outline.x1,
      y1: LAYOUT.board.outline.y1,
      x2: LAYOUT.board.outline.x2,
      y2: LAYOUT.board.outline.y2,
    });
    expect(HEADPIECE_BOARD_CENTER).toEqual({
      x: LAYOUT.board.outline.width / 2,
      y: LAYOUT.board.outline.height / 2,
    });
  });

  it("matches the two canonical zones and their sides", () => {
    expect(HEADPIECE_ZONES.map((zone: HeadpieceZone): HeadpieceZoneId => zone.id)).toEqual([
      "camera_mount",
      "antenna_keepout",
    ]);

    const pairs: readonly (readonly [HeadpieceZoneId, LayoutZone])[] = [
      ["camera_mount", LAYOUT.zones.camera_mount],
      ["antenna_keepout", LAYOUT.zones.antenna_keepout],
    ];
    for (const [id, expected] of pairs) {
      const actual: HeadpieceZone = zoneById(id);
      expect(actual.rect, `${id} rect`).toEqual({
        x1: expected.x1,
        y1: expected.y1,
        x2: expected.x2,
        y2: expected.y2,
      });
      expect(actual.side, `${id} side`).toBe(expected.side === "both" ? "both" : layoutSide(expected.side));
      expect(actual.purpose.length, `${id} purpose`).toBeGreaterThan(0);
    }
  });

  it("matches every canonical component field for all eight parts", () => {
    expect(HEADPIECE_COMPONENTS.map((component: HeadpieceComponent): string => component.ref)).toEqual(
      LAYOUT.components.map((component: LayoutComponent): string => component.ref),
    );

    for (const expected of LAYOUT.components) {
      const actual: HeadpieceComponent = componentByRef(expected.ref);
      expect(actual.value, `${expected.ref} value`).toBe(expected.value);
      expect(actual.footprint, `${expected.ref} footprint`).toBe(expected.footprint);
      expect(actual.side, `${expected.ref} side`).toBe(layoutSide(expected.side));
      expect(actual.origin, `${expected.ref} origin`).toEqual({
        x: expected.origin[0],
        y: expected.origin[1],
      });
      expect(actual.rotationDeg, `${expected.ref} rotation`).toBe(expected.rotation_deg);
      expect(actual.dnp, `${expected.ref} dnp`).toBe(expected.dnp);
      expect(actual.courtyard, `${expected.ref} courtyard`).toEqual({
        x1: expected.courtyard.x1,
        y1: expected.courtyard.y1,
        x2: expected.courtyard.x2,
        y2: expected.courtyard.y2,
      });
      expect(actual.role.length, `${expected.ref} role`).toBeGreaterThan(0);
    }
  });

  it("derives every courtyard and body rect from the layout offsets", () => {
    for (const expected of LAYOUT.components) {
      const actual: HeadpieceComponent = componentByRef(expected.ref);
      const [originX, originY] = expected.origin;
      expect(actual.courtyard.x1, `${expected.ref} courtyard x1`).toBeCloseTo(
        originX + expected.courtyard_offsets.x[0],
        6,
      );
      expect(actual.courtyard.y1, `${expected.ref} courtyard y1`).toBeCloseTo(
        originY + expected.courtyard_offsets.y[0],
        6,
      );
      expect(actual.courtyard.x2, `${expected.ref} courtyard x2`).toBeCloseTo(
        originX + expected.courtyard_offsets.x[1],
        6,
      );
      expect(actual.courtyard.y2, `${expected.ref} courtyard y2`).toBeCloseTo(
        originY + expected.courtyard_offsets.y[1],
        6,
      );
      if (expected.body_rect !== undefined) {
        expect(actual.body, `${expected.ref} body rect`).toEqual({
          x1: expected.body_rect.x1,
          y1: expected.body_rect.y1,
          x2: expected.body_rect.x2,
          y2: expected.body_rect.y2,
        });
        expect(expected.body_rect.width, `${expected.ref} body width`).toBeCloseTo(
          actual.body.x2 - actual.body.x1,
          6,
        );
        expect(expected.body_rect.height, `${expected.ref} body height`).toBeCloseTo(
          actual.body.y2 - actual.body.y1,
          6,
        );
        expect(actual.height, `${expected.ref} body z range`).toEqual({
          min: expected.body_rect.z_range[0],
          max: expected.body_rect.z_range[1],
        });
      } else {
        expect(actual.body, `${expected.ref} body equals courtyard`).toEqual(actual.courtyard);
      }
    }
  });

  it("matches the SolidCraft blockout height ranges per reference", () => {
    for (const component of HEADPIECE_COMPONENTS) {
      const expected: HeightRange | undefined = SOLIDCRAFT_HEIGHTS[component.ref];
      if (expected === undefined) {
        throw new Error(`missing SolidCraft height for ${component.ref}`);
      }
      expect(component.height, `${component.ref} height`).toEqual(expected);
      const layoutComponent: LayoutComponent | undefined = LAYOUT.components.find(
        (candidate: LayoutComponent): boolean => candidate.ref === component.ref,
      );
      if (layoutComponent === undefined) {
        throw new Error(`missing layout component ${component.ref}`);
      }
      expect(component.height, `${component.ref} layout height`).toEqual({
        min: layoutComponent.height_mm.z_min,
        max: layoutComponent.height_mm.z_max,
      });
    }
  });

  it("keeps each height range on the component's own face", () => {
    for (const component of HEADPIECE_COMPONENTS) {
      if (component.side === "back") {
        expect(component.height.max, `${component.ref} back`).toBeLessThanOrEqual(0);
        expect(component.height.min, `${component.ref} back`).toBeLessThan(0);
      } else {
        expect(component.height.min, `${component.ref} front`).toBe(HEADPIECE_BOARD.thickness);
        expect(component.height.max, `${component.ref} front`).toBeGreaterThan(
          HEADPIECE_BOARD.thickness,
        );
      }
    }
  });

  it("marks only the two pull-up resistors as DNP", () => {
    const dnpRefs: string[] = HEADPIECE_COMPONENTS.filter(
      (component: HeadpieceComponent): boolean => component.dnp,
    ).map((component: HeadpieceComponent): string => component.ref);
    expect(dnpRefs).toEqual(["R1", "R2"]);
    expect(componentByRef("U1").role).toContain("Back");
  });

  it("indexes every component by reference, including the DNP resistors", () => {
    expect(HEADPIECE_COMPONENTS_BY_REF.size).toBe(HEADPIECE_COMPONENTS.length);
    expect(HEADPIECE_COMPONENTS_BY_REF.has("R1")).toBe(true);
    expect(HEADPIECE_COMPONENTS_BY_REF.has("R2")).toBe(true);
    expect(headpieceComponent("missing")).toBeUndefined();
  });

  it("matches the OV9281 camera assembly and its mechanical-only mounting", () => {
    expect(HEADPIECE_CAMERA.ref).toBe(LAYOUT.camera.ref);
    expect(HEADPIECE_CAMERA.value).toBe(LAYOUT.camera.value);
    expect(HEADPIECE_CAMERA.footprint).toBe(LAYOUT.camera.footprint);
    expect(HEADPIECE_CAMERA.side).toBe(layoutSide(LAYOUT.camera.side));
    expect(HEADPIECE_CAMERA.origin).toEqual({
      x: LAYOUT.camera.origin[0],
      y: LAYOUT.camera.origin[1],
    });
    expect(HEADPIECE_CAMERA.rotationDeg).toBe(LAYOUT.camera.rotation_deg);
    expect(HEADPIECE_CAMERA.outline).toEqual({
      x1: LAYOUT.camera.outline.x1,
      y1: LAYOUT.camera.outline.y1,
      x2: LAYOUT.camera.outline.x2,
      y2: LAYOUT.camera.outline.y2,
    });
    expect(HEADPIECE_CAMERA.board.rect).toEqual(HEADPIECE_CAMERA.outline);
    expect(HEADPIECE_CAMERA.board.height).toEqual({
      min: LAYOUT.camera.mechanics.module_board_z[0],
      max: LAYOUT.camera.mechanics.module_board_z[1],
    });
    expect(HEADPIECE_CAMERA.lens.center).toEqual({
      x: LAYOUT.camera.mechanics.lens.center[0],
      y: LAYOUT.camera.mechanics.lens.center[1],
    });
    expect(HEADPIECE_CAMERA.lens.diameter).toBe(LAYOUT.camera.mechanics.lens.barrel_diameter_mm);
    expect(HEADPIECE_CAMERA.lens.height).toEqual({
      min: LAYOUT.camera.mechanics.lens.z_range[0],
      max: LAYOUT.camera.mechanics.lens.z_range[1],
    });
    expect(HEADPIECE_CAMERA.usbConnector.center).toEqual({
      x: LAYOUT.camera.mechanics.usb_connector.center[0],
      y: LAYOUT.camera.mechanics.usb_connector.center[1],
    });
    expect(HEADPIECE_CAMERA.usbConnector.rect).toEqual({
      x1: LAYOUT.camera.mechanics.usb_connector.x_range[0],
      y1: LAYOUT.camera.mechanics.usb_connector.y_range[0],
      x2: LAYOUT.camera.mechanics.usb_connector.x_range[1],
      y2: LAYOUT.camera.mechanics.usb_connector.y_range[1],
    });
    expect(HEADPIECE_CAMERA.usbConnector.height).toEqual({
      min: LAYOUT.camera.mechanics.usb_connector.z_range[0],
      max: LAYOUT.camera.mechanics.usb_connector.z_range[1],
    });
    expect(HEADPIECE_CAMERA.standoffs).toHaveLength(LAYOUT.camera.mounting_holes.length);
  });

  it("anchors the camera standoffs and back-side screws to H5–H8", () => {
    const holes: readonly LayoutCameraHole[] = LAYOUT.camera.mounting_holes;
    for (const hole of holes) {
      const standoff = HEADPIECE_CAMERA.standoffs.find(
        (candidate): boolean => candidate.ref === hole.ref,
      );
      const screw = HEADPIECE_CAMERA.screws.find((candidate): boolean => candidate.ref === hole.ref);
      if (standoff === undefined || screw === undefined) {
        throw new Error(`missing camera hardware for ${hole.ref}`);
      }
      expect(standoff.origin).toEqual({ x: hole.origin[0], y: hole.origin[1] });
      expect(standoff.height.min).toBe(HEADPIECE_BOARD.thickness);
      expect(standoff.height.max).toBe(HEADPIECE_CAMERA.board.height.min);
      expect(screw.origin).toEqual(standoff.origin);
      expect(screw.headZ).toEqual({
        min: LAYOUT.camera.mechanics.blockout.screw_head_z[0],
        max: LAYOUT.camera.mechanics.blockout.screw_head_z[1],
      });
      expect(screw.headZ.max).toBe(0);
      expect(screw.headZ.max).toBe(screw.shankZ.min);
      expect(screw.shankZ).toEqual({
        min: 0,
        max: HEADPIECE_BOARD.thickness,
      });
      expect(screw.headZ.max - screw.headZ.min).toBe(screw.headHeight);
    }
  });

  it("builds U1 from its 52 × 29 mm body rect flush with the USB shell", () => {
    const u1: HeadpieceComponent = componentByRef("U1");
    expect(u1.body).toEqual({ x1: 40, y1: 9.5, x2: 92, y2: 38.5 });
    expect(u1.body.x2 - u1.body.x1).toBe(52);
    expect(u1.body.y2 - u1.body.y1).toBe(29);
    expect(u1.body.x2).toBe(HEADPIECE_U1_USB.rect.x1);
    // The placement courtyard is larger than the 3D body; the body is used for
    // blockouts and must not be replaced by the courtyard.
    expect(u1.body).not.toEqual(u1.courtyard);
    expect(u1.courtyard.x1).toBeLessThan(u1.body.x1);
    expect(u1.courtyard.y1).toBeLessThan(u1.body.y1);
    expect(u1.courtyard.x2).toBeGreaterThan(u1.body.x2);
    expect(u1.courtyard.y2).toBeGreaterThan(u1.body.y2);
    expect(u1.height).toEqual({ min: -11, max: 0 });
  });

  it("matches the U1 USB feature and the two direct cable tails", () => {
    expect(HEADPIECE_U1_USB.rect).toEqual({ x1: 92, y1: 20, x2: 94, y2: 28 });
    expect(HEADPIECE_U1_USB.height).toEqual({ min: -9.9, max: -7.3 });
    expect(HEADPIECE_CAMERA_CABLE.side).toBe("left");
    expect(HEADPIECE_CAMERA_CABLE.x).toEqual({ min: -16, max: 3.5 });
    expect(HEADPIECE_CAMERA_CABLE.plug.rect.x2).toBe(HEADPIECE_CAMERA.usbConnector.rect.x1);
    expect(HEADPIECE_CAMERA_CABLE.centerZ).toBeGreaterThan(0);
    expect(HEADPIECE_CAMERA_CABLE.endStageX).toBe(-64);
    expect(HEADPIECE_ESP32_CABLE.side).toBe("right");
    expect(HEADPIECE_ESP32_CABLE.x).toEqual({ min: 96, max: 112 });
    expect(HEADPIECE_ESP32_CABLE.plug.rect.x2).toBe(HEADPIECE_BOARD.width);
    expect(HEADPIECE_ESP32_CABLE.centerZ).toBeLessThan(0);
    expect(HEADPIECE_ESP32_CABLE.endStageX).toBe(64);
    expect(HEADPIECE_CAMERA_CABLE.diameter).toBe(HEADPIECE_ESP32_CABLE.diameter);
  });

  it("maps the KiCad board frame onto the stage with the front face up", () => {
    const origin: StagePoint = toStagePoint(0, 0, 0);
    expect(origin).toEqual({ x: -48, y: 0, z: -24 });
    const corner: StagePoint = toStagePoint(96, 48, 1.6);
    expect(corner).toEqual({ x: 48, y: 1.6, z: 24 });
    const centre: StagePoint = toStagePoint(48, 24, 0.8);
    expect(centre).toEqual({ x: 0, y: 0.8, z: 0 });
    const frontDir: StageDirection = toStageDirection(0, 0, 1);
    expect(frontDir).toEqual({ x: 0, y: 1, z: 0 });
    const xDir: StageDirection = toStageDirection(1, 0, 0);
    expect(xDir).toEqual({ x: 1, y: 0, z: 0 });
    const yDir: StageDirection = toStageDirection(0, 1, 0);
    expect(yDir).toEqual({ x: 0, y: 0, z: 1 });
  });
});

describe("headpiece casing and fasteners lockstep with the carrier layout", () => {
  it("matches every canonical mounting hole", () => {
    expect(HEADPIECE_MOUNTING_HOLES.map((hole: HeadpieceMountingHole): string => hole.ref)).toEqual(
      LAYOUT.mounting_holes.map((hole: LayoutHole): string => hole.ref),
    );
    for (const expected of LAYOUT.mounting_holes) {
      const actual = HEADPIECE_MOUNTING_HOLES.find(
        (candidate: HeadpieceMountingHole): boolean => candidate.ref === expected.ref,
      );
      if (actual === undefined) {
        throw new Error(`missing mounting hole ${expected.ref}`);
      }
      expect(actual.origin).toEqual({ x: expected.origin[0], y: expected.origin[1] });
      expect(actual.drill).toBe(expected.drill);
      expect(actual.type).toBe(expected.type);
      expect(actual.bossDiameter).toBe(HEADPIECE_CASING.bosses.diameter);
    }
  });

  it("matches the canonical camera mounting holes H5–H8", () => {
    expect(HEADPIECE_CAMERA_HOLES).toHaveLength(LAYOUT.camera.mounting_holes.length);
    for (const expected of LAYOUT.camera.mounting_holes) {
      const actual = HEADPIECE_CAMERA_HOLES.find(
        (candidate: HeadpieceMountingHole): boolean => candidate.ref === expected.ref,
      );
      if (actual === undefined) {
        throw new Error(`missing camera hole ${expected.ref}`);
      }
      expect(actual.origin).toEqual({ x: expected.origin[0], y: expected.origin[1] });
      expect(actual.drill).toBe(expected.drill);
      expect(actual.type).toBe(expected.type);
    }
  });

  it("matches the canonical casing envelope, split plane and wall", () => {
    const casing: HeadpieceCasing = HEADPIECE_CASING;
    const layout: LayoutCasing = LAYOUT.casing;
    expect(casing.splitPlaneZ).toBe(layout.split_plane_z);
    expect(casing.wallThickness).toBe(layout.wall_thickness);
    expect(casing.boardEdgeClearance).toBe(layout.board_edge_clearance);
    expect(casing.outerShell.rect).toEqual({
      x1: layout.outer_shell.x1,
      y1: layout.outer_shell.y1,
      x2: layout.outer_shell.x2,
      y2: layout.outer_shell.y2,
    });
    expect(casing.outerShell.z).toEqual({
      min: layout.outer_shell.z1,
      max: layout.outer_shell.z2,
    });
    expect(casing.innerCavity.rect).toEqual({
      x1: layout.inner_cavity.x1,
      y1: layout.inner_cavity.y1,
      x2: layout.inner_cavity.x2,
      y2: layout.inner_cavity.y2,
    });
    expect(casing.innerCavity.z).toEqual({
      min: layout.inner_cavity.z1,
      max: layout.inner_cavity.z2,
    });
  });

  it("derives the cavity and both shell cavities from the envelope and wall", () => {
    const casing: HeadpieceCasing = HEADPIECE_CASING;
    const outer: Rect = casing.outerShell.rect;
    const cavity: Rect = casing.innerCavity.rect;
    expect(cavity.x1).toBe(outer.x1 + casing.wallThickness);
    expect(cavity.y1).toBe(outer.y1 + casing.wallThickness);
    expect(cavity.x2).toBe(outer.x2 - casing.wallThickness);
    expect(cavity.y2).toBe(outer.y2 - casing.wallThickness);
    expect(cavity.x1).toBe(HEADPIECE_BOARD.outline.x1 - casing.boardEdgeClearance);
    expect(cavity.x2).toBe(HEADPIECE_BOARD.outline.x2 + casing.boardEdgeClearance);
    expect(casing.frontShell.z).toEqual({ min: casing.splitPlaneZ, max: casing.outerShell.z.max });
    expect(casing.frontShell.cavityZ).toEqual({
      min: casing.splitPlaneZ,
      max: casing.innerCavity.z.max,
    });
    expect(casing.backShell.z).toEqual({ min: casing.outerShell.z.min, max: casing.splitPlaneZ });
    expect(casing.backShell.cavityZ).toEqual({
      min: casing.innerCavity.z.min,
      max: casing.splitPlaneZ,
    });
  });

  it("matches the canonical shell z spans and cavities", () => {
    const casing: HeadpieceCasing = HEADPIECE_CASING;
    const layout: LayoutCasing = LAYOUT.casing;
    expect(casing.frontShell.z).toEqual({
      min: layout.front_shell.z1,
      max: layout.front_shell.z2,
    });
    expect(casing.frontShell.cavityZ).toEqual({
      min: layout.front_shell.cavity_z1,
      max: layout.front_shell.cavity_z2,
    });
    expect(casing.backShell.z).toEqual({
      min: layout.back_shell.z1,
      max: layout.back_shell.z2,
    });
    expect(casing.backShell.cavityZ).toEqual({
      min: layout.back_shell.cavity_z1,
      max: layout.back_shell.cavity_z2,
    });
  });

  it("keeps the tallest assumed parts clear of both cavities", () => {
    const frontTop: number = Math.max(
      HEADPIECE_CAMERA.lens.height.max,
      ...HEADPIECE_COMPONENTS.filter(
        (component: HeadpieceComponent): boolean => component.side === "front",
      ).map((component: HeadpieceComponent): number => component.height.max),
    );
    expect(frontTop).toBeLessThan(HEADPIECE_CASING.frontShell.cavityZ.max);
    const backBottom: number = Math.min(
      ...HEADPIECE_COMPONENTS.filter(
        (component: HeadpieceComponent): boolean => component.side === "back",
      ).map((component: HeadpieceComponent): number => component.height.min),
    );
    expect(backBottom).toBeGreaterThan(HEADPIECE_CASING.backShell.cavityZ.min);
  });

  it("matches the canonical camera aperture and its wall", () => {
    const aperture = HEADPIECE_CASING.cameraAperture;
    const layout = LAYOUT.casing.camera_aperture;
    expect(aperture.center).toEqual({ x: layout.center[0], y: layout.center[1] });
    expect(aperture.solidcraftCenter).toEqual({
      x: layout.solidcraft_center[0],
      y: layout.solidcraft_center[1],
    });
    expect(aperture.diameter).toBe(layout.diameter);
    expect(aperture.wall).toBe(layout.wall);
    expect(aperture.z).toEqual({ min: layout.z[0], max: layout.z[1] });
    expect(aperture.diameter / 2).toBe(layout.radius);
    expect(aperture.center).toEqual(HEADPIECE_CAMERA.lens.center);
    expect(aperture.z).toEqual({
      min: HEADPIECE_CASING.frontShell.cavityZ.max,
      max: HEADPIECE_CASING.frontShell.z.max,
    });
    expect(aperture.diameter).toBeGreaterThan(HEADPIECE_CAMERA.lens.diameter);
  });

  it("matches the two direct USB openings and clears both cable tails", () => {
    const cameraOpening = HEADPIECE_CASING.cameraUsbOpening;
    const cameraLayout = LAYOUT.casing.camera_usb_opening;
    expect(cameraOpening.shell).toBe("front");
    expect(cameraOpening.wall).toBe("-x");
    expect(cameraOpening.x).toEqual({ min: cameraLayout.x_range[0], max: cameraLayout.x_range[1] });
    expect(cameraOpening.y).toEqual({ min: cameraLayout.y_range[0], max: cameraLayout.y_range[1] });
    expect(cameraOpening.z).toEqual({ min: cameraLayout.z_range[0], max: cameraLayout.z_range[1] });
    expect(cameraOpening.x.min).toBe(HEADPIECE_CASING.outerShell.rect.x1);
    expect(cameraOpening.x.max).toBe(
      HEADPIECE_CASING.outerShell.rect.x1 + HEADPIECE_CASING.wallThickness,
    );
    expect(cameraOpening.z.min).toBeLessThan(HEADPIECE_CAMERA_CABLE.cableHeight.min);
    expect(cameraOpening.z.max).toBeGreaterThan(HEADPIECE_CAMERA_CABLE.cableHeight.max);
    expect(cameraOpening.y.min).toBeLessThan(HEADPIECE_CAMERA_CABLE.plug.rect.y1);
    expect(cameraOpening.y.max).toBeGreaterThan(HEADPIECE_CAMERA_CABLE.plug.rect.y2);

    const esp32Opening = HEADPIECE_CASING.esp32UsbOpening;
    const esp32Layout = LAYOUT.casing.esp32_usb_opening;
    expect(esp32Opening.shell).toBe("back");
    expect(esp32Opening.wall).toBe("+x");
    expect(esp32Opening.x).toEqual({ min: esp32Layout.x_range[0], max: esp32Layout.x_range[1] });
    expect(esp32Opening.y).toEqual({ min: esp32Layout.y_range[0], max: esp32Layout.y_range[1] });
    expect(esp32Opening.z).toEqual({ min: esp32Layout.z_range[0], max: esp32Layout.z_range[1] });
    expect(esp32Opening.x.min).toBe(
      HEADPIECE_CASING.outerShell.rect.x2 - HEADPIECE_CASING.wallThickness,
    );
    expect(esp32Opening.x.max).toBe(HEADPIECE_CASING.outerShell.rect.x2);
    expect(esp32Opening.z.min).toBeLessThan(HEADPIECE_ESP32_CABLE.cableHeight.min);
    expect(esp32Opening.z.max).toBeGreaterThan(HEADPIECE_ESP32_CABLE.cableHeight.max);
    expect(esp32Opening.y.min).toBeLessThan(HEADPIECE_ESP32_CABLE.plug.rect.y1);
    expect(esp32Opening.y.max).toBeGreaterThan(HEADPIECE_ESP32_CABLE.plug.rect.y2);
  });

  it("matches the integral strap keepers and their unmodelled strap", () => {
    const keepers = HEADPIECE_CASING.strapKeepers;
    const layout = LAYOUT.casing.strap_keepers;
    expect(keepers.integralWith).toBe("front");
    expect(keepers.strapModeled).toBe(false);
    expect(keepers.strapWidth).toBe(layout.strap.width_mm);
    expect(keepers.slotDepth).toBe(layout.opening_dimensions.depth_x_mm);
    expect(keepers.slotHeight).toBe(layout.opening_dimensions.height_y_mm);
    expect(keepers.thickness).toBe(layout.opening_dimensions.thickness_z_mm);
    assertKeeper(keepers.left, layout.instances.left);
    assertKeeper(keepers.right, layout.instances.right);

    // The SolidCraft mirror about layout x=48 matches the layout-provided boxes.
    expect(keepers.right.bar.rect.x1 - 48).toBe(48 - keepers.left.bar.rect.x2);
    expect(keepers.right.opening.rect.x1 - 48).toBe(48 - keepers.left.opening.rect.x2);
    expect(keepers.left.bar.rect.x1).toBeGreaterThanOrEqual(keepers.left.topStrut.rect.x1);
  });

  it("matches the bosses and ties them to H1–H4", () => {
    const bosses = HEADPIECE_CASING.bosses;
    const layout = LAYOUT.casing.bosses;
    expect(bosses.count).toBe(layout.count);
    expect(bosses.refs).toEqual(layout.refs);
    expect(bosses.diameter).toBe(layout.diameter);
    expect(bosses.throughHole).toBe(layout.through_hole);
    expect(bosses.frontZ).toEqual({ min: layout.front_z[0], max: layout.front_z[1] });
    expect(bosses.backZ).toEqual({ min: layout.back_z[0], max: layout.back_z[1] });
    expect(bosses.frontZ.min).toBe(HEADPIECE_BOARD.thickness);
    expect(bosses.frontZ.max).toBe(HEADPIECE_CASING.frontShell.cavityZ.max);
    expect(bosses.backZ.min).toBe(HEADPIECE_CASING.backShell.cavityZ.min);
    expect(bosses.backZ.max).toBe(0);
    for (const position of layout.positions) {
      const hole = HEADPIECE_MOUNTING_HOLES.find(
        (candidate: HeadpieceMountingHole): boolean => candidate.ref === position.ref,
      );
      if (hole === undefined) {
        throw new Error(`missing boss mounting hole ${position.ref}`);
      }
      expect(hole.origin).toEqual({ x: position.layout[0], y: position.layout[1] });
      expect(hole.drill).toBe(bosses.throughHole);
      expect(bosses.diameter).toBeGreaterThan(hole.drill);
    }
  });

  it("matches the canonical hex bolts, nuts and their seats", () => {
    const fasteners = HEADPIECE_CASING.fasteners;
    const layout = LAYOUT.casing.fasteners;
    expect(fasteners.type).toBe(layout.type);
    expect(fasteners.count).toBe(layout.count);
    expect(fasteners.bolt.headHeight).toBe(layout.bolt.head_height);
    expect(fasteners.bolt.acrossFlats).toBe(layout.bolt.across_flats);
    expect(fasteners.bolt.acrossCorners).toBeCloseTo(
      (layout.bolt.across_flats * 2) / Math.sqrt(3),
      10,
    );
    expect(fasteners.bolt.shankDiameter).toBe(layout.bolt.shank_diameter);
    expect(fasteners.bolt.headFaceZ).toEqual({
      min: layout.bolt.head_face_z[0],
      max: layout.bolt.head_face_z[1],
    });
    expect(fasteners.bolt.shankZ).toEqual({
      min: layout.bolt.shank_z_range[0],
      max: layout.bolt.shank_z_range[1],
    });
    expect(fasteners.nut.acrossFlats).toBe(layout.nut.across_flats);
    expect(fasteners.nut.height).toBe(layout.nut.height);
    expect(fasteners.nut.boreDiameter).toBe(layout.nut.bore_diameter);
    expect(fasteners.nut.faceZ).toEqual({
      min: layout.nut.face_z[0],
      max: layout.nut.face_z[1],
    });
    expect(fasteners.bolt.headFaceZ.max).toBe(HEADPIECE_CASING.outerShell.z.min);
    expect(fasteners.nut.faceZ.min).toBe(HEADPIECE_CASING.outerShell.z.max);
    expect(fasteners.bolt.shankZ.max).toBe(fasteners.nut.faceZ.max);
    expect(fasteners.nut.boreDiameter).toBeGreaterThan(fasteners.bolt.shankDiameter);
    expect(fasteners.bolt.acrossFlats).toBeLessThan(HEADPIECE_CASING.bosses.diameter);
  });

  it("maps casing volumes and both shells onto the stage frame", () => {
    const outer: CasingStageBounds = casingStageBounds(HEADPIECE_CASING.outerShell);
    expect(outer.x).toEqual({ min: -51, max: 51 });
    expect(outer.y).toEqual({ min: -14, max: 16.1 });
    expect(outer.z).toEqual({ min: -27, max: 27 });

    const frontShell: CasingStageBounds = headpieceShellStageBounds("front");
    expect(frontShell.x).toEqual(outer.x);
    expect(frontShell.z).toEqual(outer.z);
    expect(frontShell.y).toEqual(HEADPIECE_CASING.frontShell.z);

    const backShell: CasingStageBounds = headpieceShellStageBounds("back");
    expect(backShell.x).toEqual(outer.x);
    expect(backShell.z).toEqual(outer.z);
    expect(backShell.y).toEqual(HEADPIECE_CASING.backShell.z);
  });

  it("unions the keepers, shells and fasteners into the fit bounds", () => {
    const bounds: CasingStageBounds = HEADPIECE_CASING_STAGE_BOUNDS;
    expect(bounds.x).toEqual({ min: -57, max: 57 });
    expect(bounds.y).toEqual({ min: -15.6, max: 18.1 });
    expect(bounds.z).toEqual({ min: -30, max: 27 });

    const left: CasingStageBounds = strapKeeperStageBounds("left");
    expect(left.x).toEqual({ min: -57, max: -51 });
    expect(left.y).toEqual({ min: 2, max: 6 });
    expect(left.z).toEqual({ min: -30, max: -4 });

    const right: CasingStageBounds = strapKeeperStageBounds("right");
    expect(right.x).toEqual({ min: 51, max: 57 });
    expect(right.y).toEqual({ min: 2, max: 6 });
    expect(right.z).toEqual({ min: -30, max: -4 });

    const withFasteners: CasingStageBounds = headpieceWithFastenersStageBounds();
    expect(withFasteners).toEqual(bounds);

    // Every printed and purchased extent recorded in the layout fits the bounds.
    const envelopes = LAYOUT.casing.outer_shell;
    expect(envelopes.x1 - HEADPIECE_BOARD_CENTER.x).toBe(bounds.x.min + 6);
    expect(envelopes.y2 - HEADPIECE_BOARD_CENTER.y).toBe(bounds.z.max);
  });
});
