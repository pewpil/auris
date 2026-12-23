import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import style from "../styles/components/ModelReadout.module.css";

/** The four colour-coded rows sample the stage palette; the rest are text only. */
type SwatchTone = "board" | "tof" | "beam" | "front";

interface ReadoutRow {
  readonly term: string;
  readonly value: string;
  readonly swatch?: SwatchTone;
}

/** The eight rows are fixed: this readout is the non-3D equivalent of the stage. */
const READOUT_ROWS: readonly ReadoutRow[] = [
  { term: "Board", value: "160 × 55 mm handheld pointer · 166 × 61 mm casing", swatch: "board" },
  { term: "Beam emitter", value: "U3 · VL53L1X (CJMCU-531) · back left", swatch: "tof" },
  { term: "Beam", value: "Amber cone out the back face (normal) · Ø5 mm case hole", swatch: "beam" },
  { term: "Thumb button", value: "SW1 · left of the ESP32; case plunger and grip below" },
  { term: "Controller", value: "ESP32 DevKit V1 · front right, USB edge" },
  { term: "Sensors", value: "MPU6050 + HMC5883L · front left", swatch: "front" },
  { term: "Passives", value: "C4, R1, R2 top-right above ESP32; C1–C3 near sensors" },
  { term: "Zones", value: "Blue: ToF back side · Red: front side" },
];

function swatchClass(tone: SwatchTone): string | undefined {
  switch (tone) {
    case "board":
      return style.board;
    case "tof":
      return style.tof;
    case "beam":
      return style.beam;
    case "front":
      return style.front;
  }
}

/** Always-visible model notes beside the stage; never interactive. */
export function ModelReadout(): JSX.Element {
  return (
    <aside id={style.modelReadout} aria-labelledby={style.readoutTitle}>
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
        Provisional layout, not live hardware data. SW1 sits within thumb reach of the right-hand grip,
        with clear board below for support. Two bolted shells (4× M2.5 hex bolts) enclose the board;
        the ToF beam exits through a Ø5 mm hole in the back shell. Positions can change.
      </p>
    </aside>
  );
}
