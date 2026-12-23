import { describe, expect, it } from "vitest";
import { render } from "@solidjs/testing-library";
import { ModelReadout } from "./ModelReadout";
import { POINTER_BOARD, POINTER_CASING } from "../lib/pointer-model";

const ROWS: readonly (readonly [string, string])[] = [
  ["Board", "160 × 55 mm handheld pointer · 166 × 61 mm casing"],
  ["Beam emitter", "U3 · VL53L1X (CJMCU-531) · back left"],
  ["Beam", "Amber cone out the back face (normal) · Ø5 mm case hole"],
  ["Thumb button", "SW1 · left of the ESP32; case plunger and grip below"],
  ["Controller", "ESP32 DevKit V1 · front right, USB edge"],
  ["Sensors", "MPU6050 + HMC5883L · front left"],
  ["Passives", "C4, R1, R2 top-right above ESP32; C1–C3 near sensors"],
  ["Zones", "Blue: ToF back side · Red: front side"],
];

const NOTE: string =
  "Provisional layout, not live hardware data. SW1 sits within thumb reach of the right-hand grip, with clear board below for support. Two bolted shells (4× M2.5 hex bolts) enclose the board; the ToF beam exits through a Ø5 mm hole in the back shell. Positions can change.";

describe("ModelReadout", () => {
  it("renders the eight fixed model rows in order", () => {
    const { getByRole, container } = render(() => <ModelReadout />);

    expect(getByRole("complementary", { name: "Model notes" })).toBeInTheDocument();
    expect(getByRole("heading", { level: 2, name: "Model notes" })).toBeInTheDocument();
    const terms = [...container.querySelectorAll("dt")].map((term: HTMLElement): string => term.textContent ?? "");
    const values = [...container.querySelectorAll("dd")].map((value: HTMLElement): string => value.textContent ?? "");
    expect(terms).toEqual(ROWS.map(([term]) => term));
    expect(values).toEqual(ROWS.map(([, value]) => value));
  });

  it("marks only the four colour-coded swatches decorative and distinct", () => {
    const { container } = render(() => <ModelReadout />);
    const swatches = [...container.querySelectorAll("dt span")];

    expect(swatches).toHaveLength(4);
    for (const swatch of swatches) {
      expect(swatch).toHaveAttribute("aria-hidden", "true");
    }
    expect(new Set(swatches.map((swatch: Element): string => swatch.className)).size).toBe(4);
    const termsWithSwatch = [...container.querySelectorAll("dt")]
      .filter((term: HTMLElement): boolean => term.querySelector("span") !== null)
      .map((term: HTMLElement): string => term.textContent ?? "");
    expect(termsWithSwatch).toEqual(["Board", "Beam emitter", "Beam", "Sensors"]);
  });

  it("always renders the provisional note and no interactive controls", () => {
    const { getByText, queryByRole } = render(() => <ModelReadout />);

    expect(getByText(NOTE)).toBeInTheDocument();
    expect(queryByRole("button")).toBeNull();
    expect(queryByRole("link")).toBeNull();
  });

  it("keeps the board, beam, button and note copy in lockstep with the pointer model", () => {
    const { getByText } = render(() => <ModelReadout />);
    const casingWidth: number =
      POINTER_CASING.outerShell.rect.x2 - POINTER_CASING.outerShell.rect.x1;
    const casingHeight: number =
      POINTER_CASING.outerShell.rect.y2 - POINTER_CASING.outerShell.rect.y1;

    expect(
      getByText(
        `${POINTER_BOARD.width} × ${POINTER_BOARD.height} mm handheld pointer · ${casingWidth} × ${casingHeight} mm casing`,
      ),
    ).toBeInTheDocument();
    expect(
      getByText(new RegExp(`Ø${POINTER_CASING.tofBeamHole.diameter} mm case hole`)),
    ).toBeInTheDocument();
    expect(getByText(/case plunger and grip below/)).toBeInTheDocument();
    expect(
      getByText(new RegExp(`${POINTER_CASING.fasteners.count}× M2\\.5 hex bolts`)),
    ).toBeInTheDocument();
    expect(
      getByText(new RegExp(`Ø${POINTER_CASING.tofBeamHole.diameter} mm hole in the back shell`)),
    ).toBeInTheDocument();
  });
});
