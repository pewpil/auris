import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@solidjs/testing-library";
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
});
