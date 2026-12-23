import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Wordmark } from "./Wordmark";
import style from "../styles/components/AppHeader.module.css";

export interface AppHeaderProps {
  /** Active session shows "Sign out"; an ended session shows "Sign in". */
  signedIn: boolean;
  onSignOut: () => void;
}

export function AppHeader(props: AppHeaderProps): JSX.Element {
  return (
    <header id={style.appHeader}>
      <div id={style.appHeaderBrand}>
        <Wordmark />
        <span id={style.appHeaderDescriptor}>Test administration</span>
      </div>
      <Show
        when={props.signedIn}
        fallback={
          <Button variant="quiet" href="/login" icon={<Icon name="signOut" />}>
            Sign in
          </Button>
        }
      >
        <Button variant="quiet" icon={<Icon name="signOut" />} onClick={() => props.onSignOut()}>
          Sign out
        </Button>
      </Show>
    </header>
  );
}
