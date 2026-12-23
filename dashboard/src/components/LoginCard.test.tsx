import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@solidjs/testing-library";
import { LoginCard } from "./LoginCard";

describe("LoginCard", () => {
  it("names the card region and shows its title and support copy", () => {
    const { getByRole, getByText } = render(() => (
      <LoginCard title="Sign in" support="Use the local administrator account." onSubmit={vi.fn()}>
        <button type="submit">Sign in</button>
      </LoginCard>
    ));

    expect(getByRole("region", { name: "Sign in" })).toBeInTheDocument();
    expect(getByRole("heading", { level: 2, name: "Sign in" })).toBeInTheDocument();
    expect(getByText("Use the local administrator account.")).toBeInTheDocument();
  });

  it("forwards form submissions to onSubmit", () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const { getByRole } = render(() => (
      <LoginCard title="Sign in" support="Support." onSubmit={onSubmit}>
        <button type="submit">Sign in</button>
      </LoginCard>
    ));

    fireEvent.click(getByRole("button", { name: "Sign in" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("marks the form busy only while busy", () => {
    const { getByRole, unmount } = render(() => (
      <LoginCard title="Sign in" support="Support." busy onSubmit={vi.fn()}>
        <button type="submit">Sign in</button>
      </LoginCard>
    ));
    // The form has no accessible name, so it has no ARIA role: reach it via its region.
    const busyForm = getByRole("region", { name: "Sign in" }).querySelector("form");

    expect(busyForm).toHaveAttribute("aria-busy", "true");
    unmount();

    const settled = render(() => (
      <LoginCard title="Sign in" support="Support." onSubmit={vi.fn()}>
        <button type="submit">Sign in</button>
      </LoginCard>
    ));

    expect(settled.getByRole("region", { name: "Sign in" }).querySelector("form")).not.toHaveAttribute(
      "aria-busy",
    );
  });
});
