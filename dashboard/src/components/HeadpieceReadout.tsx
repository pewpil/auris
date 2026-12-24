import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import style from "../styles/components/HeadpieceReadout.module.css";

/** The four colour-coded rows sample the stage palette; the rest are text only. */
type SwatchTone = "board" | "tof" | "front";

interface ReadoutRow {
  readonly term: string;
  readonly value: string;
  readonly swatch?: SwatchTone;
}

/** The eight rows are fixed: this readout is the non-3D equivalent of the stage. */
const READOUT_ROWS: readonly ReadoutRow[] = [
  {
    term: "Board",
    value: "96 × 48 × 1.6 mm 2-layer carrier · 102 × 54 × 30.1 mm two-shell casing (provisional)",
    swatch: "board",
  },
  {
    term: "Camera",
    value:
      "CAM1 · OV9281 USB UVC · front left, 25 × 25 mm · Ø10 mm lens behind Ø26 mm front aperture",
    swatch: "front",
  },
  {
    term: "Camera mount",
    value:
      "4× 4.0 mm standoffs, 4× M2 through H5–H8 · screwed only; no electrical connection to ESP32 or carrier",
  },
  {
    term: "Controller",
    value: "U1 · 30-pin ESP32 DevKit V1 · back centre-right, antenna keep-out at −x",
    swatch: "tof",
  },
  {
    term: "Sensors",
    value:
      "U2 MPU6050 head IMU above U3 HMC5883L magnetometer · front centre-right",
    swatch: "front",
  },
  {
    term: "Strap keepers",
    value:
      "Case_Front integral left & right side loops · 22 × 4 mm slots for a ~20 mm strap · strap not included",
  },
  {
    term: "USB links",
    value:
      "Two direct host links, no hub: CAM1 exits left via Case_Front; U1 exits right via Case_Back",
  },
  {
    term: "Passives",
    value: "C1/C2 100 nF · C3 100 µF · R1/R2 4.7 kΩ pull-ups (DNP by default)",
  },
];

function swatchClass(tone: SwatchTone): string | undefined {
  switch (tone) {
    case "board":
      return style.board;
    case "tof":
      return style.tof;
    case "front":
      return style.front;
  }
}

/** Always-visible headpiece model notes beside the stage; never interactive. */
export function HeadpieceReadout(): JSX.Element {
  return (
    <aside id={style.headpieceReadout} aria-labelledby={style.readoutTitle}>
      <h2 id={style.readoutTitle}>Model notes</h2>
      <dl id={style.readoutList}>
        <For each={READOUT_ROWS}>
          {(row: ReadoutRow) => (
            <div class={style.readoutRow}>
              <dt class={style.readoutTerm}>
                {row.swatch === undefined ? undefined : (
                  <span class={[style.readoutSwatch, swatchClass(row.swatch)]} aria-hidden="true" />
                )}
                {row.term}
              </dt>
              <dd class={style.readoutValue}>{row.value}</dd>
            </div>
          )}
        </For>
      </dl>
      <p class={style.readoutNote}>
        Provisional layout, not live hardware data. The two-shell 102 × 54 × 30.1 mm casing (2 mm
        walls) and strap keepers are a provisional blockout, not fabrication authority; no head
        strap is included. Case_Front carries the Ø26 mm camera aperture and left USB-C opening;
        Case_Back carries the right USB opening. Four M2.5 hex bolts close the shells through
        H1–H4. CAM1 is screwed to the front on 4.0 mm standoffs and connects directly to the host
        by its own USB-C cable through the left opening, with no electrical connection to the
        ESP32 or carrier nets. The back-side ESP32 has its own direct USB cable through the right
        opening: two host USB links, no hub. Module sizes, heights and the camera connector edge
        are assumed. Positions can change.
      </p>
    </aside>
  );
}
