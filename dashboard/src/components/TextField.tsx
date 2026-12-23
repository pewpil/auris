import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { Icon } from "./Icon";
import style from "../styles/components/TextField.module.css";

export interface TextFieldProps {
  /** DOM id shared by the input and its label; must be unique on the page. */
  id: string;
  name: string;
  label: string;
  type: "text" | "password";
  value: string;
  autocomplete?: string;
  hint?: string;
  /** When present, replaces the hint and marks the input invalid. */
  error?: string;
  disabled?: boolean;
  showPassword?: boolean;
  onTogglePassword?: () => void;
  onInput: (value: string) => void;
  inputRef?: (element: HTMLInputElement) => void;
  spellcheck?: boolean;
}

function describedBy(id: string, error: string | undefined, hint: string | undefined): string | undefined {
  const ids: string[] = [];
  const hasError: boolean = error !== undefined && error !== "";
  if (!hasError && hint !== undefined) {
    ids.push(`${id}-hint`);
  }
  if (hasError) {
    ids.push(`${id}-error`);
  }
  return ids.length > 0 ? ids.join(" ") : undefined;
}

/** Labelled text or password input with an optional hint, error and reveal toggle. */
export function TextField(props: TextFieldProps): JSX.Element {
  return (
    <div id={style.field}>
      <label class={style.fieldLabel} for={props.id}>
        {props.label}
      </label>
      <div id={style.fieldControl}>
        <input
          ref={props.inputRef}
          id={props.id}
          class={[style.fieldInput, props.error !== undefined && props.error !== "" ? style.invalid : undefined]}
          name={props.name}
          type={props.type === "password" && props.showPassword === true ? "text" : props.type}
          value={props.value}
          autocomplete={props.autocomplete}
          spellcheck={props.spellcheck}
          disabled={props.disabled === true}
          aria-invalid={props.error !== undefined && props.error !== "" ? "true" : undefined}
          aria-describedby={describedBy(props.id, props.error, props.hint)}
          onInput={(event) => props.onInput(event.currentTarget.value)}
        />
        <Show when={props.type === "password"}>
          <button
            id={style.fieldToggle}
            type="button"
            aria-label={props.showPassword === true ? "Hide password" : "Show password"}
            aria-pressed={props.showPassword === true ? "true" : "false"}
            disabled={props.disabled === true}
            onClick={() => props.onTogglePassword?.()}
          >
            <Icon name={props.showPassword === true ? "eyeOff" : "eye"} />
          </button>
        </Show>
      </div>
      <Show when={props.error}>
        {(error) => (
          <p class={style.fieldError} id={`${props.id}-error`}>
            <Icon name="alert" size="sm" />
            {error()}
          </p>
        )}
      </Show>
      <Show when={props.error === undefined || props.error === ""}>
        <Show when={props.hint}>{(hint) => <p class={style.fieldHint} id={`${props.id}-hint`}>{hint()}</p>}</Show>
      </Show>
    </div>
  );
}
