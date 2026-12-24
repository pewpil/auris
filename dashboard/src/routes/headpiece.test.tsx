import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, waitFor, within } from "@solidjs/testing-library";
import { createRouter, memoryHistory } from "@solidjs/router";
import { flush } from "solid-js";
import Headpiece from "./headpiece";

// The route test mounts the real HeadpieceStage. jsdom has no WebGL, so only the
// Three.js renderer is replaced: every geometry, material and camera stays real
// and the stage's ready/unavailable wiring runs for real.
const rendererState = vi.hoisted(() => ({ fail: false }));

vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<typeof import("three")>();
  class TestWebGLRenderer {
    readonly domElement: HTMLCanvasElement = document.createElement("canvas");
    outputColorSpace: string = "";

    constructor() {
      if (rendererState.fail) {
        throw new Error("WebGL is unavailable in this test");
      }
    }

    setPixelRatio(): void {}
    setClearColor(): void {}
    setSize(): void {}
    render(): void {}
    dispose(): void {}
    forceContextLoss(): void {}
  }
  return { ...actual, WebGLRenderer: TestWebGLRenderer };
});

vi.mock("../lib/auth", () => ({
  getCurrentUser: vi.fn(() => Promise.resolve(null)),
  signIn: vi.fn(),
  signOut: vi.fn(() => Promise.resolve()),
  listTestSessions: vi.fn(),
}));

import { getCurrentUser, listTestSessions } from "../lib/auth";

const getCurrentUserMock = vi.mocked(getCurrentUser);
const listTestSessionsMock = vi.mocked(listTestSessions);

class TestResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

const STAGE_TOKENS: Readonly<Record<string, string>> = {
  "--stage-bg": "#0e1412",
  "--stage-panel": "#161f1b",
  "--stage-border": "#5e6e64",
  "--stage-line": "#2e3a34",
  "--stage-grid": "#1b2521",
  "--stage-text": "#e9ede8",
  "--stage-muted": "#a9b4ac",
  "--stage-board": "#1d2722",
  "--stage-board-edge": "#55655b",
  "--stage-module": "#2b3630",
  "--stage-beam": "#e8a94c",
  "--stage-tof": "#7fb0cc",
  "--stage-tof-zone": "#14232b",
  "--stage-front": "#c08475",
  "--stage-front-zone": "#261b18",
};

function applyStageTokens(): void {
  const root: HTMLElement = document.documentElement;
  for (const [name, value] of Object.entries(STAGE_TOKENS)) {
    root.style.setProperty(name, value);
  }
}

function renderHeadpiece(): ReturnType<typeof render> {
  return render(() => {
    const TestRouter = createRouter({
      routes: [
        { path: "/", component: () => <p>Dashboard destination</p> },
        { path: "/pointer", component: () => <p>Pointer destination</p> },
        { path: "/headpiece", component: Headpiece },
      ],
      history: memoryHistory("/headpiece"),
    });
    return <TestRouter>{(props) => props.children}</TestRouter>;
  });
}

beforeEach(() => {
  rendererState.fail = false;
  vi.stubGlobal("ResizeObserver", TestResizeObserver);
  applyStageTokens();
  getCurrentUserMock.mockClear();
  listTestSessionsMock.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("/headpiece", () => {
  it("renders the public headpiece shell with the pointer and dashboard actions and model notes", () => {
    const view = renderHeadpiece();

    expect(view.getByRole("heading", { level: 1, name: "Headpiece view" })).toBeInTheDocument();
    expect(
      view.getByText(
        "A provisional model of the headpiece carrier. Choose a view to inspect the camera, sensors and ESP32; the notes beside it name each part.",
      ),
    ).toBeInTheDocument();
    const header = view.container.querySelector("header");
    if (!(header instanceof HTMLElement)) {
      throw new Error("missing app header");
    }
    const links = within(header).getAllByRole("link");
    expect(links.map((link: HTMLElement): string => link.textContent ?? "")).toEqual([
      "Pointer view",
      "Dashboard",
    ]);
    expect(links[0]).toHaveAttribute("href", "/pointer");
    expect(links[1]).toHaveAttribute("href", "/");
    expect(view.getByRole("heading", { level: 2, name: "Model notes" })).toBeInTheDocument();
    expect(view.getByText("Auris dashboard")).toBeInTheDocument();
    expect(view.getByText("Local network only")).toBeInTheDocument();
    expect(view.queryByRole("button", { name: "Sign out" })).toBeNull();
    expect(view.queryByRole("link", { name: "Sign in" })).toBeNull();
  });

  it("does not read the session or the test-session list", () => {
    renderHeadpiece();

    expect(getCurrentUserMock).not.toHaveBeenCalled();
    expect(listTestSessionsMock).not.toHaveBeenCalled();
  });

  it("starts the stage in loading with the front view and no retry yet", () => {
    const view = renderHeadpiece();

    expect(view.getByRole("status")).toHaveTextContent("Preparing the headpiece model…");
    expect(view.getByRole("region", { name: "Headpiece model" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(view.getByRole("button", { name: "Front" })).toHaveAttribute("aria-pressed", "true");
    expect(view.getByText("Starting the 3D view")).toBeInTheDocument();
  });

  it("moves to ready when the scene starts", async () => {
    const view = renderHeadpiece();

    await waitFor(() => {
      expect(view.getByRole("button", { name: "Front" })).toBeEnabled();
    });

    expect(view.queryByRole("status")).toBeNull();
    expect(view.getByRole("region", { name: "Headpiece model" })).not.toHaveAttribute(
      "aria-busy",
    );
    const canvas = view.container.querySelector("canvas");
    expect(canvas).not.toBeNull();
    expect(canvas).not.toHaveAttribute("hidden");
    expect(canvas).toHaveAttribute("role", "img");
    expect(view.getByText("Front view · provisional headpiece layout")).toBeInTheDocument();
    // The initial load never steals focus from the page.
    expect(document.activeElement).toBe(document.body);
  });

  it("forwards view changes and resets to the front view", async () => {
    const view = renderHeadpiece();
    await waitFor(() => {
      expect(view.getByRole("button", { name: "Back" })).toBeEnabled();
    });

    fireEvent.click(view.getByRole("button", { name: "Back" }));
    flush();

    expect(view.getByRole("button", { name: "Back" })).toHaveAttribute("aria-pressed", "true");
    expect(view.getByRole("button", { name: "Front" })).toHaveAttribute("aria-pressed", "false");
    expect(view.getByText("Back view · provisional headpiece layout")).toBeInTheDocument();
    const backCanvas = view.container.querySelector("canvas");
    const backDescriptionId = backCanvas?.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(backDescriptionId)).toHaveTextContent(
      "shown from the back or head side",
    );

    fireEvent.click(view.getByRole("button", { name: "Top" }));
    flush();

    expect(view.getByRole("button", { name: "Top" })).toHaveAttribute("aria-pressed", "true");
    expect(view.getByText("Top view · provisional headpiece layout")).toBeInTheDocument();
    const topCanvas = view.container.querySelector("canvas");
    const topDescriptionId = topCanvas?.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(topDescriptionId)).toHaveTextContent("seen in plan");

    fireEvent.click(view.getByRole("button", { name: "Reset view" }));
    flush();

    expect(view.getByRole("button", { name: "Front" })).toHaveAttribute("aria-pressed", "true");
    expect(view.getByText("Front view · provisional headpiece layout")).toBeInTheDocument();
  });

  it("falls back to unavailable and retries into ready", async () => {
    rendererState.fail = true;
    const view = renderHeadpiece();

    await waitFor(() => {
      expect(view.getByRole("alert")).toBeInTheDocument();
    });
    expect(
      view.getByRole("heading", { level: 2, name: "3D view unavailable" }),
    ).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Front" })).toBeDisabled();
    expect(
      view.getByText("Static summary · provisional headpiece layout"),
    ).toBeInTheDocument();

    rendererState.fail = false;
    fireEvent.click(view.getByRole("button", { name: "Try again" }));
    flush();

    expect(view.getByRole("status")).toHaveTextContent("Preparing the headpiece model…");
    await waitFor(() => {
      expect(view.getByRole("button", { name: "Front" })).toBeEnabled();
    });
    expect(view.queryByRole("alert")).toBeNull();
    expect(view.getByText("Front view · provisional headpiece layout")).toBeInTheDocument();
    // A successful retry moves focus to the stage heading so the new state is announced.
    expect(view.getByRole("heading", { level: 2, name: "Headpiece model" })).toHaveFocus();
  });

  it("returns to the dashboard from the header action", async () => {
    const view = renderHeadpiece();

    fireEvent.click(view.getByRole("link", { name: "Dashboard" }));

    expect(await view.findByText("Dashboard destination")).toBeInTheDocument();
  });

  it("navigates to the pointer view from the header action", async () => {
    const view = renderHeadpiece();

    fireEvent.click(view.getByRole("link", { name: "Pointer view" }));

    expect(await view.findByText("Pointer destination")).toBeInTheDocument();
  });
});
