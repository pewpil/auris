import type { JSX } from "@solidjs/web";
import type { ParentProps } from "solid-js";
import style from "../styles/components/LoginCard.module.css";

export interface LoginCardProps extends ParentProps {
  title: string;
  support: string;
  /** True while the sign-in request is in flight; marks the form busy. */
  busy?: boolean;
  onSubmit: (event: SubmitEvent) => void;
}

/** The sign-in surface card and its form. Fields, alerts and the submit are children. */
export function LoginCard(props: LoginCardProps): JSX.Element {
  return (
    <section id={style.loginCard} aria-labelledby="login-card-title">
      <header id={style.cardHead}>
        <h2 id="login-card-title" class={style.cardTitle}>
          {props.title}
        </h2>
        <p id={style.cardSub}>{props.support}</p>
      </header>
      <form
        id={style.loginForm}
        novalidate
        aria-busy={props.busy === true ? "true" : undefined}
        onSubmit={(event) => props.onSubmit(event)}
      >
        {props.children}
      </form>
    </section>
  );
}
