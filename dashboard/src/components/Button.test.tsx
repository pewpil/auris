import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@solidjs/testing-library";
import type { ButtonVariant } from "./Button";
import { Button } from "./Button";

describe("Button", () => {
  it("renders a native button with its label and calls onClick", () => {
    const onClick = vi.fn();
    const { getByRole } = render(() => <Button onClick={onClick}>Save changes</Button>);
    const button = getByRole("button", { name: "Save changes" });

    fireEvent.click(button);

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("defaults to type=button and accepts type=submit", () => {
    const { getByRole } = render(() => (
      <>
        <Button>Plain</Button>
        <Button type="submit">Send</Button>
      </>
    ));

    expect(getByRole("button", { name: "Plain" })).toHaveAttribute("type", "button");
    expect(getByRole("button", { name: "Send" })).toHaveAttribute("type", "submit");
  });

  it.each<ButtonVariant>(["primary", "secondary", "quiet"])(
    "renders the %s variant as one enabled button with its label",
    (variant) => {
      const onClick = vi.fn();
      const { getByRole } = render(() => (
        <Button variant={variant} onClick={onClick}>
          {variant}
        </Button>
      ));
      const button = getByRole("button", { name: variant });

      fireEvent.click(button);

      expect(button).toBeEnabled();
      expect(onClick).toHaveBeenCalledTimes(1);
    },
  );

  it("marks a loading button busy, keeps its label, and hides the spinner from AT", () => {
    const { getByRole } = render(() => <Button loading>Sign in</Button>);
    const button = getByRole("button", { name: "Sign in" });

    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button.querySelector("span[aria-hidden='true']")).not.toBeNull();
  });

  it("does not mark a settled button busy", () => {
    const { getByRole } = render(() => <Button>Sign in</Button>);

    expect(getByRole("button", { name: "Sign in" })).not.toHaveAttribute("aria-busy");
  });

  it("disables the native button and blocks its click handler", () => {
    const onClick = vi.fn();
    const { getByRole } = render(() => (
      <Button disabled onClick={onClick}>
        Locked
      </Button>
    ));
    const button = getByRole("button", { name: "Locked" });

    fireEvent.click(button);

    expect(button).toBeDisabled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it("renders an in-app link instead of a button when href is given", () => {
    const { getByRole, queryByRole } = render(() => (
      <Button variant="quiet" href="/login">
        Sign in
      </Button>
    ));
    const link = getByRole("link", { name: "Sign in" });

    expect(link).toHaveAttribute("href", "/login");
    expect(queryByRole("button")).toBeNull();
  });
});
