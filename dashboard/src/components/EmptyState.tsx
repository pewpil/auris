import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { Icon } from "./Icon";
import style from "../styles/components/EmptyState.module.css";

export interface EmptyStateProps {
  title: string;
  body: string;
  /** Optional real action; only render one when an action actually exists. */
  action?: JSX.Element;
}

/** A quiet "no data yet" surface: decorative dial mark, serif title, support copy. */
export function EmptyState(props: EmptyStateProps): JSX.Element {
  return (
    <section id={style.emptyState}>
      <span id={style.emptyMark}>
        <Icon name="dialEmpty" size="fill" />
      </span>
      <div id={style.emptyCopy}>
        <h2 id={style.emptyTitle}>{props.title}</h2>
        <p id={style.emptyBody}>{props.body}</p>
        <Show when={props.action}>{(action) => <div id={style.emptyAction}>{action()}</div>}</Show>
      </div>
    </section>
  );
}
