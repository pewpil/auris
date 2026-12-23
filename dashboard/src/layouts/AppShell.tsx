import type { JSX } from "@solidjs/web";
import type { ParentProps } from "solid-js";
import { AppFooter } from "../components/AppFooter";
import { AppHeader } from "../components/AppHeader";
import style from "../styles/layouts/AppShell.module.css";

export interface AppShellProps extends ParentProps {
  /** Active session shows "Sign out"; an ended session shows "Sign in". */
  signedIn: boolean;
  onSignOut: () => void;
}

/** Header, flexible main column and footer; the shell is always at least one viewport tall. */
export function AppShell(props: AppShellProps): JSX.Element {
  return (
    <div id={style.appShell}>
      <AppHeader signedIn={props.signedIn} onSignOut={props.onSignOut} />
      <main id={style.appMain}>{props.children}</main>
      <AppFooter />
    </div>
  );
}
