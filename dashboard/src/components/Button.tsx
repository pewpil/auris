import type { JSX } from "@solidjs/web";
import type { ParentProps } from "solid-js";
import { Show } from "solid-js";
import { Spinner } from "./Spinner";
import style from "../styles/components/Button.module.css";

export type ButtonVariant = "primary" | "secondary" | "quiet";

export interface ButtonProps extends ParentProps {
  /** Visual weight; primary is ink, never the amber accent. */
  variant?: ButtonVariant;
  /** Full-width button for forms and stacked actions. */
  block?: boolean;
  /** Native button type. Ignored when `href` renders a link. */
  type?: "button" | "submit";
  disabled?: boolean;
  /** Swaps the label for a spinner and sets `aria-busy`; width stays stable. */
  loading?: boolean;
  /** Renders an anchor instead of a button. */
  href?: string;
  /** Leading icon, drawn inside the label. */
  icon?: JSX.Element;
  /** Receives the native button element; never fires for the link variant. */
  buttonRef?: (element: HTMLButtonElement) => void;
  onClick?: () => void;
}

function variantClass(variant: ButtonVariant | undefined): string | undefined {
  switch (variant) {
    case "secondary":
      return style.secondary;
    case "quiet":
      return style.quiet;
    case "primary":
    case undefined:
      return style.primary;
  }
}

/** One button for both native buttons and in-app links. */
export function Button(props: ButtonProps): JSX.Element {
  return (
    <Show
      when={props.href}
      fallback={
        <button
          ref={props.buttonRef}
          id={style.button}
          class={[variantClass(props.variant), props.block === true ? style.block : undefined]}
          type={props.type ?? "button"}
          disabled={props.disabled === true}
          aria-busy={props.loading === true ? "true" : undefined}
          onClick={() => props.onClick?.()}
        >
          <span id={style.buttonLabel}>
            {props.loading === true ? <Spinner /> : props.icon}
            {props.children}
          </span>
        </button>
      }
    >
      {(href) => (
        <a
          id={style.button}
          class={[variantClass(props.variant), props.block === true ? style.block : undefined]}
          href={href()}
        >
          <span id={style.buttonLabel}>
            {props.icon}
            {props.children}
          </span>
        </a>
      )}
    </Show>
  );
}
