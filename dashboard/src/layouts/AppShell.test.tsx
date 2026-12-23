import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@solidjs/testing-library";
import { AppShell } from "./AppShell";

describe("AppShell", () => {
  it("renders the header, the main content, and the footer around its children", () => {
    const { getByRole, getByText } = render(() => (
      <AppShell signedIn onSignOut={vi.fn()}>
        <p>Page content</p>
      </AppShell>
    ));

    expect(getByRole("banner")).toBeInTheDocument();
    expect(getByRole("main")).toHaveTextContent("Page content");
    expect(getByRole("contentinfo")).toHaveTextContent("Local network only");
    expect(getByText("Page content")).toBeInTheDocument();
  });

  it("passes the sign-out action through to the header", () => {
    const onSignOut = vi.fn();
    const { getByRole } = render(() => (
      <AppShell signedIn onSignOut={onSignOut}>
        <p>Page content</p>
      </AppShell>
    ));

    fireEvent.click(getByRole("button", { name: "Sign out" }));

    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it("shows the sign-in link in the header when signed out", () => {
    const { getByRole } = render(() => (
      <AppShell signedIn={false} onSignOut={vi.fn()}>
        <p>Page content</p>
      </AppShell>
    ));

    expect(getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });
});
