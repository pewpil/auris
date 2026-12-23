import { describe, expect, it } from "vitest";
import { render } from "@solidjs/testing-library";
import { Skeleton } from "./Skeleton";

describe("Skeleton", () => {
  it("renders a decorative line by default, hidden from assistive technology", () => {
    const { container } = render(() => <Skeleton />);
    const bar = container.firstElementChild;

    expect(bar).not.toBeNull();
    expect(bar).toHaveAttribute("aria-hidden", "true");
  });

  it.each(["short", "medium", "long"] as const)("keeps the %s line hidden from assistive technology", (length) => {
    const { container } = render(() => <Skeleton shape="line" length={length} />);

    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  });

  it("keeps the dot hidden from assistive technology", () => {
    const { container } = render(() => <Skeleton shape="dot" />);

    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  });
});
