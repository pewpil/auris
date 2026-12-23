import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { AppFooter } from "../components/AppFooter";
import { AppHeader } from "../components/AppHeader";
import { ModelReadout } from "../components/ModelReadout";
import { PointerStage } from "../components/PointerStage";
import type { PointerStageState } from "../components/PointerStage";
import type { PointerView } from "../lib/pointer-model";
import style from "../styles/pages/pointer.module.css";

/**
 * Public pointer view: no session, no database read. The stage starts in its
 * loading state and reports ready or unavailable once the renderer settles;
 * Try again re-arms the renderer setup.
 */
export default function Pointer(): JSX.Element {
  const [view, setView] = createSignal<PointerView>("front");
  const [stageState, setStageState] = createSignal<PointerStageState>("loading");
  const [attempt, setAttempt] = createSignal<number>(0);

  function handleRetry(): void {
    setStageState("loading");
    setAttempt((current: number) => current + 1);
  }

  return (
    <div id={style.pointerPage}>
      <AppHeader variant="pointer" />
      <main id={style.pointerMain}>
        <header id={style.pageHead}>
          <h1 id={style.pageTitle}>Pointer view</h1>
          <p id={style.pageLede}>
            A provisional model of the handheld pointer. Choose a view to inspect the layout; the
            notes beside it name each part.
          </p>
        </header>
        <div id={style.pointerLayout}>
          <PointerStage
            state={stageState()}
            view={view()}
            attempt={attempt()}
            onView={(next: PointerView) => setView(next)}
            onReset={() => setView("front")}
            onRetry={handleRetry}
            onReady={() => setStageState("ready")}
            onUnavailable={() => setStageState("unavailable")}
          />
          <ModelReadout />
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
