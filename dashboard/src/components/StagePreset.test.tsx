import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@solidjs/testing-library";
import { StagePreset } from "./StagePreset";

describe("StagePreset", () => {
  it("renders a pressed toggle as aria-pressed=true", () => {
    const { getByRole } = render(() => <StagePreset pressed>Front</StagePreset>);
    const button = getByRole("button", { name: "Front" });

    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(button).toBeEnabled();
  });

  it("renders an unpressed toggle as aria-pressed=false", () => {
    const { getByRole } = render(() => <StagePreset pressed={false}>Back</StagePreset>);

    expect(getByRole("button", { name: "Back" })).toHaveAttribute("aria-pressed", "false");
  });

  it("omits aria-pressed for an action such as Reset view", () => {
    const { getByRole } = render(() => <StagePreset>Reset view</StagePreset>);

    expect(getByRole("button", { name: "Reset view" })).not.toHaveAttribute("aria-pressed");
  });

  it("keeps the pressed state visible while disabled", () => {
    const { getByRole } = render(() => (
      <StagePreset pressed disabled>
        Front
      </StagePreset>
    ));
    const button = getByRole("button", { name: "Front" });

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-pressed", "true");
  });

  it("calls onClick when the preset is activated", () => {
    const onClick = vi.fn();
    const { getByRole } = render(() => <StagePreset onClick={onClick}>Top</StagePreset>);

    fireEvent.click(getByRole("button", { name: "Top" }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("does not call onClick when disabled", () => {
    const onClick = vi.fn();
    const { getByRole } = render(() => (
      <StagePreset disabled onClick={onClick}>
        Top
      </StagePreset>
    ));

    fireEvent.click(getByRole("button", { name: "Top" }));

    expect(onClick).not.toHaveBeenCalled();
  });
});
