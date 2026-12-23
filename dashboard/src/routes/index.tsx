import type { JSX } from "@solidjs/web";
import type { ParentProps } from "solid-js";
import {
  Errored,
  Loading,
  Match,
  Repeat,
  Show,
  Switch,
  createEffect,
  createMemo,
  createSignal,
} from "solid-js";
import { revalidate, useNavigate } from "@solidjs/router";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { SessionGate } from "../components/SessionGate";
import { Skeleton } from "../components/Skeleton";
import { AppShell } from "../layouts/AppShell";
import { listTestSessions, signOut } from "../lib/auth";
import type { TestSessionsResult } from "../lib/auth";
import style from "../styles/pages/home.module.css";

type HomeState = "expired" | "unavailable" | "empty";

interface HomeFrameProps extends ParentProps {
  signedIn: boolean;
  busy?: boolean;
  onSignOut: () => void;
}

/** Shared shell for every home state: header, page heading, content region, footer. */
function HomeFrame(props: HomeFrameProps): JSX.Element {
  return (
    <AppShell signedIn={props.signedIn} onSignOut={props.onSignOut}>
      <section id={style.homePage}>
        <header id={style.pageHead}>
          <h1 id={style.pageTitle}>Test sessions</h1>
          <p id={style.pageLede}>Administer Auris navigation tests from this dashboard.</p>
        </header>
        {/* No aria-live here: each state owns its announcement (role status or
            alert) so a message is never announced twice. */}
        <section id={style.homeContent} aria-busy={props.busy === true ? "true" : undefined}>
          {props.children}
        </section>
      </section>
    </AppShell>
  );
}

function HomeLoading(): JSX.Element {
  return (
    <div id={style.loadingState}>
      <p id={style.loadingStatus} role="status">
        Loading test sessions
      </p>
      <div id={style.skeletonList} aria-hidden="true">
        <Repeat count={3}>
          {(index: number) => (
            <div>
              <Skeleton shape="dot" />
              <div>
                <Skeleton shape="line" length={index === 1 ? "long" : "medium"} />
                <Skeleton shape="line" length="short" />
              </div>
            </div>
          )}
        </Repeat>
      </div>
    </div>
  );
}

interface HomeErrorProps {
  onRetry: () => void;
  /** True when this error follows a retry, so focus should move to the retry control. */
  focusOnMount?: boolean;
}

function HomeError(props: HomeErrorProps): JSX.Element {
  let retryButton: HTMLButtonElement | undefined;

  createEffect(
    () => props.focusOnMount,
    (focusOnMount: boolean | undefined) => {
      if (focusOnMount === true) {
        retryButton?.focus();
      }
    },
  );

  return (
    <Alert
      tone="danger"
      panel
      title="Can't load test sessions"
      text="The dashboard service didn't answer. Check that it's running on this network, then try again."
      action={
        <Button
          variant="secondary"
          buttonRef={(element) => {
            retryButton = element;
          }}
          onClick={() => props.onRetry()}
        >
          Try again
        </Button>
      }
    />
  );
}

export default function Home(): JSX.Element {
  const navigate = useNavigate();
  const [attempt, setAttempt] = createSignal<number>(0);

  const sessions: () => TestSessionsResult = createMemo<TestSessionsResult>(() => {
    // Re-arms the read when "Try again" is pressed.
    attempt();
    return listTestSessions();
  });

  const homeState: () => HomeState = createMemo<HomeState>(() => {
    const result: TestSessionsResult = sessions();
    if (!result.ok) {
      return result.reason === "unauthenticated" ? "expired" : "unavailable";
    }
    // The backend returns an empty list in this slice. A populated result has
    // no designed state yet, so it stays on the authenticated empty surface
    // until the design adds a list.
    return "empty";
  });

  async function handleSignOut(): Promise<void> {
    // Whether or not the service answers, the operator lands where they can sign in again.
    await signOut().catch(() => undefined);
    // The session cookie changed: drop the cached identity so the sign-in
    // route's redirect check does not bounce back on a stale signed-in user.
    revalidate("current-user");
    navigate("/login", { replace: true });
  }

  const handleSignOutClick: () => void = () => {
    void handleSignOut();
  };

  function retry(): void {
    setAttempt((current: number) => current + 1);
  }

  return (
    <Loading
      on={attempt()}
      fallback={
        <HomeFrame signedIn busy onSignOut={handleSignOutClick}>
          <HomeLoading />
        </HomeFrame>
      }
    >
      <Errored
        fallback={(_error, reset) => (
          <HomeFrame signedIn onSignOut={handleSignOutClick}>
            <HomeError
              focusOnMount={attempt() > 0}
              onRetry={() => {
                reset();
                retry();
              }}
            />
          </HomeFrame>
        )}
      >
        <Show
          when={homeState() !== "expired"}
          fallback={
            <HomeFrame signedIn={false} onSignOut={handleSignOutClick}>
              <SessionGate
                title="Your session ended"
                body="Sign in again to continue."
                actionLabel="Sign in"
                actionHref="/login"
              />
            </HomeFrame>
          }
        >
          <HomeFrame signedIn onSignOut={handleSignOutClick}>
            <Switch>
              <Match when={homeState() === "unavailable"}>
                <HomeError focusOnMount={attempt() > 0} onRetry={retry} />
              </Match>
              <Match when={homeState() === "empty"}>
                <EmptyState
                  title="No test sessions yet"
                  body="Sessions you run from this dashboard will appear here."
                />
              </Match>
            </Switch>
          </HomeFrame>
        </Show>
      </Errored>
    </Loading>
  );
}
