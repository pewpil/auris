import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Wordmark } from "./Wordmark";
import style from "../styles/components/AppHeader.module.css";

/** `home` carries the session actions; `pointer` is the /pointer header with one Dashboard link. */
export type AppHeaderVariant = "home" | "pointer";

export interface AppHeaderProps {
  /** Home variant: an active session shows "Sign out"; an ended session shows "Sign in". */
  signedIn?: boolean;
  onSignOut?: () => void;
  /** Defaults to the home header. */
  variant?: AppHeaderVariant;
}

export function AppHeader(props: AppHeaderProps): JSX.Element {
  return (
    <header id={style.appHeader}>
      <div id={style.appHeaderBrand}>
        <Wordmark />
        <span id={style.appHeaderDescriptor}>Test administration</span>
      </div>
      <div id={style.appHeaderActions}>
        <Show
          when={props.variant === "pointer"}
          fallback={
            <>
              <Button variant="quiet" href="/pointer" icon={<Icon name="pointer" />}>
                Pointer view
              </Button>
              <Show
                when={props.signedIn === true}
                fallback={
                  <Button variant="quiet" href="/login" icon={<Icon name="signOut" />}>
                    Sign in
                  </Button>
                }
              >
                <Button variant="quiet" icon={<Icon name="signOut" />} onClick={() => props.onSignOut?.()}>
                  Sign out
                </Button>
              </Show>
            </>
          }
        >
          <Button variant="quiet" href="/" icon={<Icon name="arrowLeft" />}>
            Dashboard
          </Button>
        </Show>
      </div>
    </header>
  );
}
