import type { JSX } from "@solidjs/web";
import style from "../styles/components/Wordmark.module.css";

/** The product wordmark: plain serif text, no invented logo. */
export function Wordmark(): JSX.Element {
  return <span id={style.wordmark}>Auris</span>;
}
