import type { JSX } from "@solidjs/web";
import type { ParentProps } from "solid-js";
import style from "../styles/components/StagePreset.module.css";

export interface StagePresetProps extends ParentProps {
  /** Set only for the Front/Back/Top toggles; `Reset view` is an action without it. */
  pressed?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

/** One text button inside the pointer stage's labelled preset group. */
export function StagePreset(props: StagePresetProps): JSX.Element {
  return (
    <button
      id={style.stagePreset}
      type="button"
      aria-pressed={props.pressed === undefined ? undefined : props.pressed ? "true" : "false"}
      disabled={props.disabled === true}
      onClick={() => props.onClick?.()}
    >
      {props.children}
    </button>
  );
}
