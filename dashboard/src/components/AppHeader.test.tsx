import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, within } from "@solidjs/testing-library";
import { AppHeader } from "./AppHeader";

describe("AppHeader", () => {
  it("shows the wordmark, descriptor, and a sign-out action for an active session", () => {
    const onSignOut = vi.fn();
    const { getByRole, getByText } = render(() => <AppHeader signedIn onSignOut={onSignOut} />);

    expect(getByText("Auris")).toBeInTheDocument();
    expect(getByText("Test administration")).toBeInTheDocument();
    expect(getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("calls onSignOut when sign out is pressed", () => {
    const onSignOut = vi.fn();
    const { getByRole } = render(() => <AppHeader signedIn onSignOut={onSignOut} />);

    fireEvent.click(getByRole("button", { name: "Sign out" }));

    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it("swaps sign out for a sign-in link when the session has ended", () => {
    const { getByRole, queryByRole } = render(() => <AppHeader signedIn={false} onSignOut={vi.fn()} />);

    expect(getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(queryByRole("button", { name: "Sign out" })).toBeNull();
  });

  it("puts the Pointer view link before the session action", () => {
    const signedOut = render(() => <AppHeader signedIn={false} onSignOut={vi.fn()} />);
    const signedOutLinks = within(signedOut.getByRole("banner")).getAllByRole("link");

    expect(signedOutLinks.map((link: HTMLElement): string => link.textContent ?? "")).toEqual([
      "Pointer view",
      "Sign in",
    ]);
    expect(signedOutLinks[0]).toHaveAttribute("href", "/pointer");
    signedOut.unmount();

    const signedIn = render(() => <AppHeader signedIn onSignOut={vi.fn()} />);
    const actions = within(signedIn.getByRole("banner")).getByRole("link", { name: "Pointer view" })
      .parentElement;
    expect(actions).not.toBeNull();
    expect(actions?.lastElementChild).toHaveTextContent("Sign out");
  });

  it("shows only the Dashboard action on the pointer variant", () => {
    const { getByRole, queryByRole } = render(() => <AppHeader variant="pointer" />);
    const links = within(getByRole("banner")).getAllByRole("link");

    expect(links.map((link: HTMLElement): string => link.textContent ?? "")).toEqual(["Dashboard"]);
    expect(links[0]).toHaveAttribute("href", "/");
    expect(queryByRole("button")).toBeNull();
  });
});
