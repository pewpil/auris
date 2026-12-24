import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { AppFooter } from "../components/AppFooter";
import { AppHeader } from "../components/AppHeader";
import { HeadpieceReadout } from "../components/HeadpieceReadout";
import { HeadpieceStage } from "../components/HeadpieceStage";
import type { HeadpieceStageState } from "../components/HeadpieceStage";
import type { HeadpieceView } from "../lib/headpiece-model";
import style from "../styles/pages/headpiece.module.css";

/**
 * Public headpiece view: no session, no database read. The stage starts in its
 * loading state and reports ready or unavailable once the renderer settles;
 * Try again re-arms the renderer setup.
 */
export default function Headpiece(): JSX.Element {
  const [view, setView] = createSignal<HeadpieceView>("front");
  const [stageState, setStageState] = createSignal<HeadpieceStageState>("loading");
  const [attempt, setAttempt] = createSignal<number>(0);

  function handleRetry(): void {
    setStageState("loading");
    setAttempt((current: number) => current + 1);
  }

  return (
    <div id={style.headpiecePage}>
      <AppHeader variant="headpiece" />
      <main id={style.headpieceMain}>
        <header id={style.pageHead}>
          <h1 id={style.pageTitle}>Headpiece view</h1>
          <p id={style.pageLede}>
            A provisional model of the headpiece carrier. Choose a view to inspect the camera,
            sensors and ESP32; the notes beside it name each part.
          </p>
        </header>
        <div id={style.headpieceLayout}>
          <HeadpieceStage
            state={stageState()}
            view={view()}
            attempt={attempt()}
            onView={(next: HeadpieceView) => setView(next)}
            onReset={() => setView("front")}
            onRetry={handleRetry}
            onReady={() => setStageState("ready")}
            onUnavailable={() => setStageState("unavailable")}
          />
          <HeadpieceReadout />
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
