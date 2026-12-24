import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, within } from "@solidjs/testing-library";
import { createRouter, memoryHistory } from "@solidjs/router";
import { flush } from "solid-js";
import type { TestSessionsResult } from "../lib/contracts";
import Home from "./index";

vi.mock("../lib/auth", () => ({
  getCurrentUser: vi.fn(() => Promise.resolve(null)),
  signIn: vi.fn(),
  signOut: vi.fn(() => Promise.resolve()),
  listTestSessions: vi.fn(),
}));

import { listTestSessions, signOut } from "../lib/auth";

const listTestSessionsMock = vi.mocked(listTestSessions);
const signOutMock = vi.mocked(signOut);

function renderHome(): ReturnType<typeof render> {
  return render(() => {
    const TestRouter = createRouter({
      routes: [
        { path: "/", component: Home },
        { path: "/login", component: () => <p>Sign-in destination</p> },
      ],
      history: memoryHistory("/"),
    });
    return <TestRouter>{(props) => props.children}</TestRouter>;
  });
}

function headerOf(view: ReturnType<typeof render>): HTMLElement {
  const header: Element | null = view.container.querySelector("header");
  if (!(header instanceof HTMLElement)) {
    throw new Error("missing page header");
  }
  return header;
}

function deferredSessions(): {
  promise: Promise<TestSessionsResult>;
  resolve: (value: TestSessionsResult) => void;
} {
  let resolve: (value: TestSessionsResult) => void = () => undefined;
  const promise = new Promise<TestSessionsResult>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

beforeEach(() => {
  listTestSessionsMock.mockReset();
  signOutMock.mockReset();
  signOutMock.mockResolvedValue(undefined);
});

describe("/", () => {
  it("shows the loading skeleton while the session list is pending", async () => {
    const pending = deferredSessions();
    listTestSessionsMock.mockReturnValue(pending.promise);
    const view = renderHome();

    expect(view.getByRole("heading", { level: 1, name: "Test sessions" })).toBeInTheDocument();
    expect(view.getByRole("status")).toHaveTextContent("Loading test sessions");
    expect(view.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    const main = view.getByRole("main");
    expect(main.querySelectorAll("[aria-busy='true']")).toHaveLength(1);
    // Each state owns its announcement (role status/alert), so there is no
    // live region wrapper to announce a message twice.
    expect(main.querySelector("[aria-live]")).toBeNull();

    pending.resolve({ ok: true, sessions: [] });

    expect(await view.findByText("No test sessions yet")).toBeInTheDocument();
  });

  it("renders the empty state when there are no test sessions", async () => {
    listTestSessionsMock.mockResolvedValue({ ok: true, sessions: [] });
    const view = renderHome();

    expect(await view.findByText("No test sessions yet")).toBeInTheDocument();
    expect(
      view.getByText("Sessions you run from this dashboard will appear here."),
    ).toBeInTheDocument();
    expect(view.getByText("Auris dashboard")).toBeInTheDocument();
    expect(view.getByText("Local network only")).toBeInTheDocument();
    expect(view.getByRole("link", { name: "Pointer view" })).toHaveAttribute("href", "/pointer");
    expect(view.getByRole("link", { name: "Headpiece view" })).toHaveAttribute(
      "href",
      "/headpiece",
    );
  });

  it("keeps the view links ahead of the session action in the header", async () => {
    listTestSessionsMock.mockResolvedValue({ ok: true, sessions: [] });
    const view = renderHome();
    await view.findByText("No test sessions yet");

    const header = headerOf(view);
    const links = within(header).getAllByRole("link");
    expect(links.map((link: HTMLElement): string => link.textContent ?? "")).toEqual([
      "Pointer view",
      "Headpiece view",
    ]);
    expect(within(header).getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("keeps a populated result on the authenticated empty surface", async () => {
    listTestSessionsMock.mockResolvedValue({
      ok: true,
      sessions: [
        { id: "s-1", title: "Pilot A", status: "ready" },
        { id: "s-2", title: "Pilot B", status: "running" },
      ],
    });
    const view = renderHome();

    // No list state is designed yet: a populated read still shows the empty
    // surface instead of an undesigned list.
    expect(await view.findByText("No test sessions yet")).toBeInTheDocument();
    expect(view.queryByText("Pilot A")).toBeNull();
    expect(view.queryByText("Pilot B")).toBeNull();
  });

  it("shows the error panel with a working retry when the service is unavailable", async () => {
    listTestSessionsMock.mockResolvedValueOnce({ ok: false, reason: "unavailable" });
    listTestSessionsMock.mockResolvedValueOnce({ ok: true, sessions: [] });
    const view = renderHome();

    const alert = await view.findByRole("alert");
    expect(alert).toHaveTextContent("Can't load test sessions");
    expect(alert).toHaveTextContent(
      "The dashboard service didn't answer. Check that it's running on this network, then try again.",
    );
    // Sign out is still available next to the error.
    expect(view.getByRole("button", { name: "Sign out" })).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Try again" }));
    flush();

    expect(await view.findByText("No test sessions yet")).toBeInTheDocument();
    expect(listTestSessionsMock).toHaveBeenCalledTimes(2);
  });

  it("shows loading on retry and refocuses Try again when the retry fails", async () => {
    listTestSessionsMock.mockResolvedValueOnce({ ok: false, reason: "unavailable" });
    const retryRead = deferredSessions();
    listTestSessionsMock.mockReturnValueOnce(retryRead.promise);
    const view = renderHome();

    await view.findByRole("alert");

    fireEvent.click(view.getByRole("button", { name: "Try again" }));
    flush();

    expect(view.getByRole("status")).toHaveTextContent("Loading test sessions");
    expect(view.getByRole("main").querySelectorAll("[aria-busy='true']")).toHaveLength(1);

    retryRead.resolve({ ok: false, reason: "unavailable" });

    expect(await view.findByRole("alert")).toHaveTextContent("Can't load test sessions");
    expect(view.getByRole("button", { name: "Try again" })).toHaveFocus();
  });

  it("shows the error panel when the read throws", async () => {
    listTestSessionsMock.mockRejectedValueOnce(new Error("connection refused"));
    const view = renderHome();

    expect(await view.findByRole("alert")).toHaveTextContent("Can't load test sessions");
  });

  it("gates the page and swaps the header action when the session ended", async () => {
    listTestSessionsMock.mockResolvedValue({ ok: false, reason: "unauthenticated" });
    const view = renderHome();

    const gate = await view.findByRole("region", { name: "Your session ended" });
    expect(within(gate).getByRole("heading", { level: 2, name: "Your session ended" })).toBeInTheDocument();
    expect(within(gate).getByText("Sign in again to continue.")).toBeInTheDocument();
    expect(within(gate).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    const headerLinks = within(headerOf(view)).getAllByRole("link");
    expect(headerLinks.map((link: HTMLElement): string => link.textContent ?? "")).toEqual([
      "Pointer view",
      "Headpiece view",
      "Sign in",
    ]);
    const signInLinks = view.getAllByRole("link", { name: "Sign in" });
    expect(signInLinks).toHaveLength(2);
    for (const link of signInLinks) {
      expect(link).toHaveAttribute("href", "/login");
    }
    expect(view.queryByRole("button", { name: "Sign out" })).toBeNull();
  });

  it("navigates to sign in from the session gate", async () => {
    listTestSessionsMock.mockResolvedValue({ ok: false, reason: "unauthenticated" });
    const view = renderHome();
    const gate = await view.findByRole("region", { name: "Your session ended" });

    fireEvent.click(within(gate).getByRole("link", { name: "Sign in" }));

    expect(await view.findByText("Sign-in destination")).toBeInTheDocument();
  });

  it("signs out and returns to the sign-in route", async () => {
    listTestSessionsMock.mockResolvedValue({ ok: true, sessions: [] });
    const view = renderHome();
    await view.findByText("No test sessions yet");

    fireEvent.click(view.getByRole("button", { name: "Sign out" }));

    expect(await view.findByText("Sign-in destination")).toBeInTheDocument();
    expect(signOutMock).toHaveBeenCalledTimes(1);
  });

  it("returns to the sign-in route even when the sign-out request fails", async () => {
    signOutMock.mockRejectedValue(new Error("connection refused"));
    listTestSessionsMock.mockResolvedValue({ ok: true, sessions: [] });
    const view = renderHome();
    await view.findByText("No test sessions yet");

    fireEvent.click(view.getByRole("button", { name: "Sign out" }));

    expect(await view.findByText("Sign-in destination")).toBeInTheDocument();
  });
});
