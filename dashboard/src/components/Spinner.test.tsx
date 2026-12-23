import { describe, expect, it } from "vitest";
import { render } from "@solidjs/testing-library";
import { Spinner } from "./Spinner";

describe("Spinner", () => {
  it("is a decorative mark hidden from assistive technology", () => {
    const { container } = render(() => <Spinner />);
    const spinner = container.firstElementChild;

    expect(spinner).not.toBeNull();
    expect(spinner).toHaveAttribute("aria-hidden", "true");
  });
});
