import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { createSignal } from "solid-js";
import { TextField } from "./TextField";

describe("TextField", () => {
  it("associates its persistent label with the input", () => {
    const { getByLabelText } = render(() => (
      <TextField id="username" name="username" label="Username" type="text" value="" onInput={() => undefined} />
    ));

    expect(getByLabelText("Username")).toHaveAttribute("id", "username");
  });

  it("reports typed values through onInput", () => {
    const onInput = vi.fn();
    const { getByLabelText } = render(() => (
      <TextField id="username" name="username" label="Username" type="text" value="" onInput={onInput} />
    ));

    fireEvent.input(getByLabelText("Username"), { target: { value: "admin" } });

    expect(onInput).toHaveBeenCalledWith("admin");
  });

  it("describes the input with the hint when there is no error", () => {
    const { getByLabelText, getByText } = render(() => (
      <TextField
        id="username"
        name="username"
        label="Username"
        type="text"
        value=""
        hint="The name you sign in with."
        onInput={() => undefined}
      />
    ));
    const input = getByLabelText("Username");

    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).toHaveAttribute("aria-describedby", "username-hint");
    expect(getByText("The name you sign in with.")).toHaveAttribute("id", "username-hint");
  });

  it("replaces the hint with an error and marks the input invalid", () => {
    const { getByLabelText, queryByText, getByText } = render(() => (
      <TextField
        id="username"
        name="username"
        label="Username"
        type="text"
        value=""
        hint="The name you sign in with."
        error="Enter your username."
        onInput={() => undefined}
      />
    ));
    const input = getByLabelText("Username");

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "username-error");
    expect(getByText("Enter your username.")).toHaveAttribute("id", "username-error");
    expect(queryByText("The name you sign in with.")).toBeNull();
  });

  it("treats an empty error as no error", () => {
    const { getByLabelText } = render(() => (
      <TextField
        id="username"
        name="username"
        label="Username"
        type="text"
        value=""
        hint="The name you sign in with."
        error=""
        onInput={() => undefined}
      />
    ));
    const input = getByLabelText("Username");

    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).toHaveAttribute("aria-describedby", "username-hint");
  });

  it("updates its invalid state when the error changes reactively", () => {
    const [error, setError] = createSignal<string | undefined>(undefined);
    const { getByLabelText } = render(() => (
      <TextField
        id="username"
        name="username"
        label="Username"
        type="text"
        value=""
        hint="The name you sign in with."
        error={error()}
        onInput={() => undefined}
      />
    ));
    const input = getByLabelText("Username");

    setError("Enter your username.");
    flush();

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "username-error");
  });

  it("toggles the password visibility with an accessible, pressed toggle", () => {
    const [show, setShow] = createSignal<boolean>(false);
    const onToggle = vi.fn(() => setShow((shown: boolean) => !shown));
    const { getByLabelText, getByRole } = render(() => (
      <TextField
        id="password"
        name="password"
        label="Password"
        type="password"
        value="secret"
        showPassword={show()}
        onTogglePassword={onToggle}
        onInput={() => undefined}
      />
    ));
    const input = getByLabelText("Password");

    expect(input).toHaveAttribute("type", "password");
    expect(getByRole("button", { name: "Show password" })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(getByRole("button", { name: "Show password" }));
    flush();

    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(input).toHaveAttribute("type", "text");
    expect(getByRole("button", { name: "Hide password" })).toHaveAttribute("aria-pressed", "true");
  });

  it("has no password toggle on a text field", () => {
    const { queryByRole } = render(() => (
      <TextField id="username" name="username" label="Username" type="text" value="" onInput={() => undefined} />
    ));

    expect(queryByRole("button")).toBeNull();
  });

  it("disables both the input and its password toggle", () => {
    const { getByLabelText, getByRole } = render(() => (
      <TextField
        id="password"
        name="password"
        label="Password"
        type="password"
        value=""
        disabled
        onInput={() => undefined}
      />
    ));

    expect(getByLabelText("Password")).toBeDisabled();
    expect(getByRole("button", { name: "Show password" })).toBeDisabled();
  });
});
