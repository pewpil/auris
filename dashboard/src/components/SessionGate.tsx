import type { JSX } from "@solidjs/web";
import { Button } from "./Button";
import { Icon } from "./Icon";
import style from "../styles/components/SessionGate.module.css";

export interface SessionGateProps {
  title: string;
  body: string;
  actionLabel: string;
  actionHref: string;
}

/** Replaces page content when the session has ended; the shell stays visible. */
export function SessionGate(props: SessionGateProps): JSX.Element {
  return (
    <section id={style.sessionGate} aria-labelledby="gate-title">
      <span id={style.gateMark}>
        <Icon name="clock" size="xl" />
      </span>
      <h2 id="gate-title" class={style.gateTitle}>
        {props.title}
      </h2>
      <p id={style.gateBody}>{props.body}</p>
      <div id={style.gateAction}>
        <Button variant="primary" href={props.actionHref}>
          {props.actionLabel}
        </Button>
      </div>
    </section>
  );
}
