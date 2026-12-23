import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";
import style from "../styles/components/Alert.module.css";

export type AlertTone = "danger" | "success" | "info";

export interface AlertProps {
  tone: AlertTone;
  text: string;
  title?: string;
  /** Larger page-level padding and a serif title. */
  panel?: boolean;
  /** Optional action rendered under the text (for example "Try again"). */
  action?: JSX.Element;
}

function toneIcon(tone: AlertTone): IconName {
  switch (tone) {
    case "danger":
      return "alert";
    case "success":
      return "check";
    case "info":
      return "info";
  }
}

/** Inline or page-level message. Errors are `role="alert"`, success and info are `role="status"`. */
export function Alert(props: AlertProps): JSX.Element {
  return (
    <div
      id={style.alert}
      class={[
        props.tone === "danger" ? style.danger : undefined,
        props.tone === "success" ? style.success : undefined,
        props.tone === "info" ? style.info : undefined,
        props.panel === true ? style.panel : undefined,
      ]}
      role={props.tone === "danger" ? "alert" : "status"}
    >
      <Icon name={toneIcon(props.tone)} />
      <div id={style.alertBody}>
        <Show when={props.title}>{(title) => <p id={style.alertTitle}>{title()}</p>}</Show>
        <p id={style.alertText}>{props.text}</p>
        <Show when={props.action}>{(action) => <div id={style.alertAction}>{action()}</div>}</Show>
      </div>
    </div>
  );
}
