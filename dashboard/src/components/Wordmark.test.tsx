import { describe, expect, it } from "vitest";
import { render } from "@solidjs/testing-library";
import { Wordmark } from "./Wordmark";

describe("Wordmark", () => {
  it("renders the product name as text", () => {
    const { getByText } = render(() => <Wordmark />);

    expect(getByText("Auris")).toBeInTheDocument();
  });
});
