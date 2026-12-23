import { describe, expect, it } from "vitest";
import { render } from "@solidjs/testing-library";
import { AppFooter } from "./AppFooter";

describe("AppFooter", () => {
  it("states the product and the local-network constraint", () => {
    const { getByRole } = render(() => <AppFooter />);
    const footer = getByRole("contentinfo");

    expect(footer).toHaveTextContent("Auris dashboard");
    expect(footer).toHaveTextContent("Local network only");
  });
});
