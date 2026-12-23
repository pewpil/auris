import { describe, expect, it } from "vitest";
import { render } from "@solidjs/testing-library";
import { EmptyState } from "./EmptyState";

describe("EmptyState", () => {
  it("renders a level-two title and supporting body", () => {
    const { getByRole, getByText } = render(() => (
      <EmptyState title="No test sessions yet" body="Sessions you run from this dashboard will appear here." />
    ));

    expect(getByRole("heading", { level: 2, name: "No test sessions yet" })).toBeInTheDocument();
    expect(getByText("Sessions you run from this dashboard will appear here.")).toBeInTheDocument();
  });

  it("hides its decorative dial mark from assistive technology", () => {
    const { container } = render(() => <EmptyState title="Nothing here" body="Nothing yet." />);
    const mark = container.querySelector("svg");

    expect(mark).not.toBeNull();
    expect(mark).toHaveAttribute("aria-hidden", "true");
  });

  it("renders an action only when one is provided", () => {
    const { getByRole, unmount } = render(() => (
      <EmptyState title="Nothing here" body="Nothing yet." action={<a href="/new">Start one</a>} />
    ));

    expect(getByRole("link", { name: "Start one" })).toHaveAttribute("href", "/new");
    unmount();

    const noAction = render(() => <EmptyState title="Nothing here" body="Nothing yet." />);

    expect(noAction.queryByRole("link")).toBeNull();
  });
});
