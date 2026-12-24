import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, within } from "@solidjs/testing-library";
import { AppHeader } from "./AppHeader";

function linkLabels(root: HTMLElement): string[] {
  return within(root)
    .getAllByRole("link")
    .map((link: HTMLElement): string => link.textContent ?? "");
}

describe("AppHeader", () => {
  it("shows the wordmark, descriptor, both model links, and sign out for an active session", () => {
    const onSignOut = vi.fn();
    const { getByRole, getByText } = render(() => <AppHeader signedIn onSignOut={onSignOut} />);

    expect(getByText("Auris")).toBeInTheDocument();
    expect(getByText("Test administration")).toBeInTheDocument();
    expect(getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    const pointer = getByRole("link", { name: "Pointer view" });
    const headpiece = getByRole("link", { name: "Headpiece view" });
    expect(pointer).toHaveAttribute("href", "/pointer");
    expect(headpiece).toHaveAttribute("href", "/headpiece");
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

  it("puts Pointer view, Headpiece view, then the session action in order", () => {
    const signedOut = render(() => <AppHeader signedIn={false} onSignOut={vi.fn()} />);
    const signedOutBanner = signedOut.getByRole("banner");
    const signedOutLinks = within(signedOutBanner).getAllByRole("link");

    expect(linkLabels(signedOutBanner)).toEqual(["Pointer view", "Headpiece view", "Sign in"]);
    expect(signedOutLinks[0]).toHaveAttribute("href", "/pointer");
    expect(signedOutLinks[1]).toHaveAttribute("href", "/headpiece");
    expect(signedOutLinks[2]).toHaveAttribute("href", "/login");
    signedOut.unmount();

    const signedIn = render(() => <AppHeader signedIn onSignOut={vi.fn()} />);
    const signedInBanner = signedIn.getByRole("banner");
    expect(linkLabels(signedInBanner)).toEqual(["Pointer view", "Headpiece view"]);
    const actions = within(signedInBanner).getByRole("link", { name: "Pointer view" })
      .parentElement;
    expect(actions).not.toBeNull();
    expect(actions?.lastElementChild).toHaveTextContent("Sign out");
  });

  it("shows Headpiece view then Dashboard on the pointer variant", () => {
    const { getByRole, queryByRole } = render(() => <AppHeader variant="pointer" />);
    const banner = getByRole("banner");
    const links = within(banner).getAllByRole("link");

    expect(linkLabels(banner)).toEqual(["Headpiece view", "Dashboard"]);
    expect(links[0]).toHaveAttribute("href", "/headpiece");
    expect(links[1]).toHaveAttribute("href", "/");
    expect(queryByRole("button")).toBeNull();
    expect(queryByRole("link", { name: "Sign in" })).toBeNull();
    expect(queryByRole("link", { name: "Sign out" })).toBeNull();
  });

  it("shows Pointer view then Dashboard on the headpiece variant", () => {
    const { getByRole, queryByRole } = render(() => <AppHeader variant="headpiece" />);
    const banner = getByRole("banner");
    const links = within(banner).getAllByRole("link");

    expect(linkLabels(banner)).toEqual(["Pointer view", "Dashboard"]);
    expect(links[0]).toHaveAttribute("href", "/pointer");
    expect(links[1]).toHaveAttribute("href", "/");
    expect(queryByRole("button")).toBeNull();
    expect(queryByRole("link", { name: "Sign in" })).toBeNull();
    expect(queryByRole("link", { name: "Sign out" })).toBeNull();
  });

  it("pairs each variant action with a decorative icon", () => {
    const { getByRole } = render(() => <AppHeader variant="headpiece" />);
    const banner = getByRole("banner");
    const icons = banner.querySelectorAll("svg");

    expect(icons).toHaveLength(2);
    for (const icon of icons) {
      expect(icon).toHaveAttribute("aria-hidden", "true");
      expect(icon).toHaveAttribute("focusable", "false");
    }
  });
});
