import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@solidjs/testing-library";
import { createRouter, memoryHistory } from "@solidjs/router";
import { flush } from "solid-js";
import type { CurrentUser, SignInResult } from "../lib/contracts";
import Login from "./login";

vi.mock("../lib/auth", () => ({
  getCurrentUser: vi.fn(() => Promise.resolve(null)),
  signIn: vi.fn(),
  signOut: vi.fn(() => Promise.resolve()),
  listTestSessions: vi.fn(),
}));

import { getCurrentUser, signIn } from "../lib/auth";

const signInMock = vi.mocked(signIn);
const getCurrentUserMock = vi.mocked(getCurrentUser);

const ADMIN: CurrentUser = {
  id: "user-1",
  email: "admin@example.com",
  displayName: "Auris Admin",
  role: "ADMIN",
};

function renderLogin(): ReturnType<typeof render> {
  return render(() => {
    const TestRouter = createRouter({
      routes: [
        { path: "/login", component: Login },
        { path: "/", component: () => <p>Dashboard destination</p> },
      ],
      history: memoryHistory("/login"),
    });
    return <TestRouter>{(props) => props.children}</TestRouter>;
  });
}

function fillCredentials(view: ReturnType<typeof render>, username: string, password: string): void {
  fireEvent.input(view.getByLabelText("Username"), { target: { value: username } });
  fireEvent.input(view.getByLabelText("Password"), { target: { value: password } });
  // Solid 2 applies writes on the next flush: without this the submit
  // handler would read the pre-typing values.
  flush();
}

function submit(view: ReturnType<typeof render>): void {
  fireEvent.click(view.getByRole("button", { name: "Sign in" }));
  flush();
}

function deferred(): { promise: Promise<SignInResult>; resolve: (value: SignInResult) => void } {
  let resolve: (value: SignInResult) => void = () => undefined;
  const promise = new Promise<SignInResult>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

beforeEach(() => {
  signInMock.mockReset();
  getCurrentUserMock.mockReset();
  getCurrentUserMock.mockResolvedValue(null);
});

describe("/login", () => {
  it("renders the default sign-in surface", () => {
    const view = renderLogin();

    expect(view.getByRole("heading", { level: 1, name: "Sign in to run test sessions." })).toBeInTheDocument();
    expect(view.getByRole("heading", { level: 2, name: "Sign in" })).toBeInTheDocument();
    expect(view.getByLabelText("Username")).toBeInTheDocument();
    expect(view.getByLabelText("Password")).toBeInTheDocument();
    expect(view.getByText("The name you sign in with.")).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Show password" })).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Sign in" })).toBeEnabled();
    expect(view.queryByRole("alert")).toBeNull();
  });

  it("keeps an already signed-in visitor off the sign-in page", async () => {
    getCurrentUserMock.mockResolvedValue(ADMIN);
    const view = renderLogin();

    expect(await view.findByText("Dashboard destination")).toBeInTheDocument();
  });

  it("validates both fields, shows their errors, and focuses the first invalid field", () => {
    const view = renderLogin();

    submit(view);

    const username = view.getByLabelText("Username");
    const password = view.getByLabelText("Password");
    expect(view.getByText("Enter your username.")).toBeInTheDocument();
    expect(view.getByText("Enter your password.")).toBeInTheDocument();
    expect(username).toHaveAttribute("aria-invalid", "true");
    expect(password).toHaveAttribute("aria-invalid", "true");
    expect(username).toHaveFocus();
    expect(signInMock).not.toHaveBeenCalled();
  });

  it("focuses the password when only the password is missing", () => {
    const view = renderLogin();
    fireEvent.input(view.getByLabelText("Username"), { target: { value: "admin" } });
    flush();

    submit(view);

    expect(view.getByLabelText("Password")).toHaveFocus();
    expect(view.queryByText("Enter your username.")).toBeNull();
    expect(signInMock).not.toHaveBeenCalled();
  });

  it("clears a field error as soon as the field is corrected", () => {
    const view = renderLogin();
    submit(view);
    expect(view.getByText("Enter your username.")).toBeInTheDocument();

    fireEvent.input(view.getByLabelText("Username"), { target: { value: "admin" } });
    flush();

    expect(view.queryByText("Enter your username.")).toBeNull();
    expect(view.getByLabelText("Username")).not.toHaveAttribute("aria-invalid");
  });

  it("shows the signing-in state while the request is in flight", async () => {
    const pending = deferred();
    signInMock.mockReturnValue(pending.promise);
    const view = renderLogin();
    fillCredentials(view, "admin", "correct horse");

    submit(view);
    const pendingSubmit = await view.findByRole("button", { name: "Signing in…" });

    expect(pendingSubmit).toHaveAttribute("aria-busy", "true");
    expect(view.getByLabelText("Username")).toBeDisabled();
    expect(view.getByLabelText("Password")).toBeDisabled();
    expect(view.getByRole("button", { name: "Show password" })).toBeDisabled();
    expect(view.queryByRole("alert")).toBeNull();

    pending.resolve({ ok: false, reason: "invalid-credentials" });
    await view.findByRole("alert");
  });

  it("reports a wrong password, clears it, and refocuses it", async () => {
    signInMock.mockResolvedValue({ ok: false, reason: "invalid-credentials" });
    const view = renderLogin();
    fillCredentials(view, "admin", "wrong-password");

    submit(view);

    expect(await view.findByRole("alert")).toHaveTextContent(
      "That username and password don't match. Try again.",
    );
    expect(view.getByLabelText("Username")).toHaveValue("admin");
    expect(view.getByLabelText("Password")).toHaveValue("");
    expect(view.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("reports an unreachable service without losing the entered values", async () => {
    signInMock.mockResolvedValue({ ok: false, reason: "unavailable" });
    const view = renderLogin();
    fillCredentials(view, "admin", "secret");

    submit(view);

    expect(await view.findByRole("alert")).toHaveTextContent(
      "Can't reach the dashboard service. Check that it's running on this network, then try again.",
    );
    expect(view.getByLabelText("Username")).toHaveValue("admin");
    expect(view.getByLabelText("Password")).toHaveValue("secret");
    expect(view.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("reports an unreachable service when the request throws", async () => {
    signInMock.mockRejectedValue(new Error("connection refused"));
    const view = renderLogin();
    fillCredentials(view, "admin", "secret");

    submit(view);

    expect(await view.findByRole("alert")).toHaveTextContent(
      "Can't reach the dashboard service. Check that it's running on this network, then try again.",
    );
    expect(view.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("applies server-side field validation and focuses the reported field", async () => {
    signInMock.mockResolvedValue({
      ok: false,
      reason: "validation",
      fieldErrors: { username: "That username is too long." },
    });
    const view = renderLogin();
    fillCredentials(view, "admin", "secret");

    submit(view);

    expect(await view.findByText("That username is too long.")).toBeInTheDocument();
    expect(view.getByLabelText("Username")).toHaveAttribute("aria-invalid", "true");
    expect(view.getByLabelText("Username")).toHaveFocus();
  });

  it("confirms the session and opens the dashboard after the success delay", async () => {
    signInMock.mockResolvedValue({ ok: true, user: ADMIN });
    const view = renderLogin();
    fillCredentials(view, "admin", "secret");

    submit(view);

    expect(await view.findByRole("status")).toHaveTextContent("Signed in. Opening the dashboard…");
    expect(view.getByRole("button", { name: "Signed in" })).toBeDisabled();
    expect(view.getByLabelText("Username")).toBeDisabled();
    expect(await view.findByText("Dashboard destination", {}, { timeout: 2000 })).toBeInTheDocument();
  });

  it("moves focus to the password field after a wrong password", async () => {
    signInMock.mockResolvedValue({ ok: false, reason: "invalid-credentials" });
    const view = renderLogin();
    fillCredentials(view, "admin", "wrong-password");

    submit(view);

    await view.findByRole("alert");
    expect(view.getByLabelText("Password")).toHaveFocus();
  });
});
