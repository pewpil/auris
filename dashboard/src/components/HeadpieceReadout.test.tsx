import { describe, expect, it } from "vitest";
import { render } from "@solidjs/testing-library";
import { HeadpieceReadout } from "./HeadpieceReadout";

const ROWS: readonly (readonly [string, string])[] = [
  [
    "Board",
    "96 × 48 × 1.6 mm 2-layer carrier · 102 × 54 × 30.1 mm two-shell casing (provisional)",
  ],
  [
    "Camera",
    "CAM1 · OV9281 USB UVC · front left, 25 × 25 mm · Ø10 mm lens behind Ø26 mm front aperture",
  ],
  [
    "Camera mount",
    "4× 4.0 mm standoffs, 4× M2 through H5–H8 · screwed only; no electrical connection to ESP32 or carrier",
  ],
  [
    "Controller",
    "U1 · 30-pin ESP32 DevKit V1 · back centre-right, antenna keep-out at −x",
  ],
  [
    "Sensors",
    "U2 MPU6050 head IMU above U3 HMC5883L magnetometer · front centre-right",
  ],
  [
    "Strap keepers",
    "Case_Front integral left & right side loops · 22 × 4 mm slots for a ~20 mm strap · strap not included",
  ],
  [
    "USB links",
    "Two direct host links, no hub: CAM1 exits left via Case_Front; U1 exits right via Case_Back",
  ],
  [
    "Passives",
    "C1/C2 100 nF · C3 100 µF · R1/R2 4.7 kΩ pull-ups (DNP by default)",
  ],
];

const NOTE: string =
  "Provisional layout, not live hardware data. The two-shell 102 × 54 × 30.1 mm casing (2 mm walls) and strap keepers are a provisional blockout, not fabrication authority; no head strap is included. Case_Front carries the Ø26 mm camera aperture and left USB-C opening; Case_Back carries the right USB opening. Four M2.5 hex bolts close the shells through H1–H4. CAM1 is screwed to the front on 4.0 mm standoffs and connects directly to the host by its own USB-C cable through the left opening, with no electrical connection to the ESP32 or carrier nets. The back-side ESP32 has its own direct USB cable through the right opening: two host USB links, no hub. Module sizes, heights and the camera connector edge are assumed. Positions can change.";

describe("HeadpieceReadout", () => {
  it("renders the eight fixed model rows in order", () => {
    const { getByRole, container } = render(() => <HeadpieceReadout />);

    expect(getByRole("complementary", { name: "Model notes" })).toBeInTheDocument();
    expect(getByRole("heading", { level: 2, name: "Model notes" })).toBeInTheDocument();
    const terms = [...container.querySelectorAll("dt")].map(
      (term: HTMLElement): string => term.textContent ?? "",
    );
    const values = [...container.querySelectorAll("dd")].map(
      (value: HTMLElement): string => value.textContent ?? "",
    );
    expect(terms).toEqual(ROWS.map(([term]) => term));
    expect(values).toEqual(ROWS.map(([, value]) => value));
    expect(terms).toHaveLength(8);
  });

  it("marks only the four colour-coded swatches decorative and distinct", () => {
    const { container } = render(() => <HeadpieceReadout />);
    const swatches = [...container.querySelectorAll("dt span")];

    expect(swatches).toHaveLength(4);
    for (const swatch of swatches) {
      expect(swatch).toHaveAttribute("aria-hidden", "true");
    }
    // Board, Camera/Sensors (front) and Controller (tof) sample the stage palette.
    expect(new Set(swatches.map((swatch: Element): string => swatch.className)).size).toBe(3);
    const termsWithSwatch = [...container.querySelectorAll("dt")]
      .filter((term: HTMLElement): boolean => term.querySelector("span") !== null)
      .map((term: HTMLElement): string => term.textContent ?? "");
    expect(termsWithSwatch).toEqual(["Board", "Camera", "Controller", "Sensors"]);
  });

  it("always renders the provisional note and no interactive controls", () => {
    const { getByText, queryByRole } = render(() => <HeadpieceReadout />);

    expect(getByText(NOTE)).toBeInTheDocument();
    expect(queryByRole("button")).toBeNull();
    expect(queryByRole("link")).toBeNull();
    expect(queryByRole("textbox")).toBeNull();
  });

  it("keeps the casing, aperture, strap and USB facts verbatim in the readout", () => {
    const { getByText } = render(() => <HeadpieceReadout />);

    expect(getByText(/96 × 48 × 1\.6 mm 2-layer carrier/)).toBeInTheDocument();
    expect(getByText(/102 × 54 × 30\.1 mm two-shell casing \(provisional\)/)).toBeInTheDocument();
    expect(getByText(/Ø10 mm lens behind Ø26 mm front aperture/)).toBeInTheDocument();
    expect(getByText(/22 × 4 mm slots for a ~20 mm strap/)).toBeInTheDocument();
    expect(getByText(/Two direct host links, no hub/)).toBeInTheDocument();
    expect(getByText(/no electrical connection to ESP32 or carrier/)).toBeInTheDocument();
    expect(getByText(/not fabrication authority; no head strap is included/)).toBeInTheDocument();
  });
});
