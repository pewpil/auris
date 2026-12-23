import { describe, expect, it } from "vitest";
import { render } from "@solidjs/testing-library";
import { Alert } from "./Alert";

describe("Alert", () => {
  it("announces errors assertively", () => {
    const { getByRole, getByText } = render(() => <Alert tone="danger" text="Something failed." />);

    expect(getByRole("alert")).toHaveTextContent("Something failed.");
    expect(getByText("Something failed.")).toBeInTheDocument();
  });

  it("announces success politely", () => {
    const { getByRole } = render(() => <Alert tone="success" text="Signed in." />);

    expect(getByRole("status")).toHaveTextContent("Signed in.");
  });

  it("announces info politely", () => {
    const { getByRole } = render(() => <Alert tone="info" text="Heads up." />);

    expect(getByRole("status")).toHaveTextContent("Heads up.");
  });

  it("renders an optional title above the text", () => {
    const { getByRole, getByText } = render(() => (
      <Alert tone="danger" panel title="Can't load test sessions" text="The service didn't answer." />
    ));
    const alert = getByRole("alert");

    expect(getByText("Can't load test sessions")).toBeInTheDocument();
    expect(alert).toHaveTextContent("Can't load test sessions");
    expect(alert).toHaveTextContent("The service didn't answer.");
  });

  it("renders an optional action", () => {
    const { getByRole } = render(() => (
      <Alert
        tone="danger"
        panel
        title="Can't load test sessions"
        text="The service didn't answer."
        action={<button type="button">Try again</button>}
      />
    ));

    expect(getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("omits the title and action when they are not given", () => {
    const { container, queryByRole } = render(() => <Alert tone="danger" text="Only text." />);

    expect(queryByRole("button")).toBeNull();
    expect(container.querySelectorAll("p")).toHaveLength(1);
  });
});
