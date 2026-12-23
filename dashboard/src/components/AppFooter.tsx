import type { JSX } from "@solidjs/web";
import style from "../styles/components/AppFooter.module.css";

/** Environment facts in mono type; nothing here is a control. */
export function AppFooter(): JSX.Element {
  return (
    <footer id={style.appFooter}>
      <span>Auris dashboard</span>
      <span>Local network only</span>
    </footer>
  );
}
