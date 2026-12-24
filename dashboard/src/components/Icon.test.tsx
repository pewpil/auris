import { describe, expect, it } from "vitest";
import { render } from "@solidjs/testing-library";
import type { IconName } from "./Icon";
import { Icon } from "./Icon";

const ICON_NAMES: IconName[] = [
  "alert",
  "check",
  "info",
  "eye",
  "eyeOff",
  "signOut",
  "clock",
  "pointer",
  "headpiece",
  "arrowLeft",
  "dial",
  "dialEmpty",
];

describe("Icon", () => {
  it.each<IconName>(ICON_NAMES)("renders the %s mark as decorative and non-focusable", (name) => {
    const { container } = render(() => <Icon name={name} />);
    const svg = container.querySelector("svg");

    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
  });
});
