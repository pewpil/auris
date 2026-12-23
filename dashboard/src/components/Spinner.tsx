import type { JSX } from "@solidjs/web";
import style from "../styles/components/Spinner.module.css";

/** Decorative pending mark; the surrounding label carries the state. */
export function Spinner(): JSX.Element {
  return <span id={style.spinner} aria-hidden="true" />;
}
