import { describe, expect, it } from "vitest";
import { render } from "@solidjs/testing-library";
import { SessionGate } from "./SessionGate";

describe("SessionGate", () => {
  it("names the gate with its title and shows the supporting copy", () => {
    const { getByRole, getByText } = render(() => (
      <SessionGate
        title="Your session ended"
        body="Sign in again to continue."
        actionLabel="Sign in"
        actionHref="/login"
      />
    ));

    expect(getByRole("region", { name: "Your session ended" })).toBeInTheDocument();
    expect(getByRole("heading", { level: 2, name: "Your session ended" })).toBeInTheDocument();
    expect(getByText("Sign in again to continue.")).toBeInTheDocument();
  });

  it("offers the sign-in action as a link to the given target", () => {
    const { getByRole } = render(() => (
      <SessionGate
        title="Your session ended"
        body="Sign in again to continue."
        actionLabel="Sign in"
        actionHref="/login"
      />
    ));

    expect(getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });

  it("hides its clock mark from assistive technology", () => {
    const { container } = render(() => (
      <SessionGate title="Your session ended" body="Sign in again." actionLabel="Sign in" actionHref="/login" />
    ));

    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
