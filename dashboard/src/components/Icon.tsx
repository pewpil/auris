import type { JSX } from "@solidjs/web";
import style from "../styles/components/Icon.module.css";

/** Every inline SVG mark the interface draws. */
export type IconName =
  | "alert"
  | "check"
  | "info"
  | "eye"
  | "eyeOff"
  | "signOut"
  | "clock"
  | "pointer"
  | "headpiece"
  | "arrowLeft"
  | "dial"
  | "dialEmpty";

/** Sizes map to the icon tokens; `fill` lets a parent own the mark's box. */
export type IconSize = "sm" | "md" | "lg" | "xl" | "fill";

export interface IconProps {
  name: IconName;
  size?: IconSize;
}

interface Glyph {
  viewBox: string;
  draw: () => JSX.Element;
}

function AlertGlyph(): JSX.Element {
  return (
    <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="10" cy="10" r="7.25" />
      <path d="M10 6.25v4.25" />
      <path d="M10 13.4v.1" />
    </g>
  );
}

function CheckGlyph(): JSX.Element {
  return (
    <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="10" cy="10" r="7.25" />
      <path d="m6.75 10.2 2.15 2.15 4.4-4.7" />
    </g>
  );
}

function InfoGlyph(): JSX.Element {
  return (
    <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="10" cy="10" r="7.25" />
      <path d="M10 9v4.25" />
      <path d="M10 6.6v.1" />
    </g>
  );
}

function EyeGlyph(): JSX.Element {
  return (
    <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M2.25 10S5.1 5.5 10 5.5 17.75 10 17.75 10 14.9 14.5 10 14.5 2.25 10 2.25 10Z" />
      <circle cx="10" cy="10" r="2.4" />
    </g>
  );
}

function EyeOffGlyph(): JSX.Element {
  return (
    <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M7.4 5.9A7.6 7.6 0 0 1 10 5.5c4.9 0 7.75 4.5 7.75 4.5a13.4 13.4 0 0 1-2.2 2.55" />
      <path d="M5.2 7.2A13.2 13.2 0 0 0 2.25 10S5.1 14.5 10 14.5a7.9 7.9 0 0 0 2.6-.43" />
      <path d="M8.3 8.3a2.4 2.4 0 0 0 3.4 3.4" />
      <path d="m3.5 3.5 13 13" />
    </g>
  );
}

function SignOutGlyph(): JSX.Element {
  return (
    <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 4H5.5A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" />
      <path d="m12 13 3-3-3-3" />
      <path d="M15 10H8" />
    </g>
  );
}

function ClockGlyph(): JSX.Element {
  return (
    <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="10" cy="10" r="7.25" />
      <path d="M10 6v4.3l2.8 1.7" />
    </g>
  );
}

function PointerGlyph(): JSX.Element {
  return (
    <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="9" cy="9" r="4.25" />
      <path d="M9 1.75v3M9 13.25v2M1.75 9h3M13.25 9h2" />
      <path d="m12.5 12.5 4 4" />
      <circle cx="16.5" cy="16.5" r="1" />
    </g>
  );
}

function HeadpieceGlyph(): JSX.Element {
  return (
    <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3.25 11.75V9.5a6.75 6.75 0 0 1 13.5 0v2.25" />
      <path d="M2.75 11.75h1.5v3.75h-1.5a1.25 1.25 0 0 1-1.25-1.25v-1.25a1.25 1.25 0 0 1 1.25-1.25Z" />
      <path d="M15.75 11.75h1.5a1.25 1.25 0 0 1 1.25 1.25v1.25a1.25 1.25 0 0 1-1.25 1.25h-1.5v-3.75Z" />
      <rect x="8" y="2.25" width="4" height="2.75" rx=".75" />
      <circle cx="10" cy="3.65" r=".6" fill="currentColor" stroke="none" />
    </g>
  );
}

function ArrowLeftGlyph(): JSX.Element {
  return (
    <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M16 10H4" />
      <path d="m9.5 4.5-5.5 5.5 5.5 5.5" />
    </g>
  );
}

function DialGlyph(): JSX.Element {
  return (
    <g>
      <g fill="none" stroke="currentColor" stroke-width="1">
        <circle cx="160" cy="160" r="150" opacity="0.55" stroke-dasharray="2 11.09" />
        <circle cx="160" cy="160" r="112" opacity="0.32" />
        <circle cx="160" cy="160" r="64" opacity="0.2" />
        <path d="M160 4v10M160 306v10M4 160h10M306 160h10" opacity="0.5" />
      </g>
      <g fill="none" stroke="var(--accent)" stroke-width="1.25">
        <path d="M160 160 262 91" opacity="0.9" />
        <circle cx="160" cy="160" r="70" opacity="0.22" />
      </g>
      <circle cx="160" cy="160" r="3.5" fill="currentColor" />
      <circle cx="262" cy="91" r="10" fill="none" stroke="var(--accent-bright)" opacity="0.4" />
      <circle cx="262" cy="91" r="4.5" fill="var(--accent-bright)" />
    </g>
  );
}

function DialEmptyGlyph(): JSX.Element {
  return (
    <g>
      <g fill="none" stroke="currentColor" stroke-width="1.25">
        <circle cx="60" cy="60" r="54" opacity="0.6" stroke-dasharray="2 4.71" />
        <circle cx="60" cy="60" r="34" opacity="0.35" />
        <circle cx="60" cy="60" r="16" opacity="0.22" />
      </g>
      <circle cx="60" cy="60" r="2.5" fill="currentColor" />
    </g>
  );
}

const GLYPHS: Record<IconName, Glyph> = {
  alert: { viewBox: "0 0 20 20", draw: AlertGlyph },
  check: { viewBox: "0 0 20 20", draw: CheckGlyph },
  info: { viewBox: "0 0 20 20", draw: InfoGlyph },
  eye: { viewBox: "0 0 20 20", draw: EyeGlyph },
  eyeOff: { viewBox: "0 0 20 20", draw: EyeOffGlyph },
  signOut: { viewBox: "0 0 20 20", draw: SignOutGlyph },
  clock: { viewBox: "0 0 20 20", draw: ClockGlyph },
  pointer: { viewBox: "0 0 20 20", draw: PointerGlyph },
  headpiece: { viewBox: "0 0 20 20", draw: HeadpieceGlyph },
  arrowLeft: { viewBox: "0 0 20 20", draw: ArrowLeftGlyph },
  dial: { viewBox: "0 0 320 320", draw: DialGlyph },
  dialEmpty: { viewBox: "0 0 120 120", draw: DialEmptyGlyph },
};

function sizeClass(size: IconSize): string | undefined {
  switch (size) {
    case "sm":
      return style.sm;
    case "lg":
      return style.lg;
    case "xl":
      return style.xl;
    case "fill":
      return style.fill;
    case "md":
      return style.md;
  }
}

/** Decorative SVG attributes the JSX typings do not declare. Spread so legacy
 * engines cannot put the mark in the tab order. */
const DECORATIVE_SVG: { focusable: string } = { focusable: "false" };

/** Decorative inline SVG. The accessible name, when one is needed, belongs to the control that wraps it. */
export function Icon(props: IconProps): JSX.Element {
  return (
    <svg
      {...DECORATIVE_SVG}
      id={style.icon}
      class={sizeClass(props.size ?? "md")}
      viewBox={GLYPHS[props.name].viewBox}
      aria-hidden="true"
    >
      {GLYPHS[props.name].draw()}
    </svg>
  );
}
