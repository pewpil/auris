import type { JSX } from "@solidjs/web";
import style from "../styles/components/Skeleton.module.css";

export type SkeletonShape = "dot" | "line";
export type SkeletonLength = "short" | "medium" | "long";

export interface SkeletonProps {
  shape?: SkeletonShape;
  /** Line width only; ignored by the dot. */
  length?: SkeletonLength;
}

function lengthClass(length: SkeletonLength | undefined): string | undefined {
  switch (length) {
    case "short":
      return style.short;
    case "long":
      return style.long;
    case "medium":
    case undefined:
      return style.medium;
  }
}

/** Decorative loading bar. Always hidden from assistive technology. */
export function Skeleton(props: SkeletonProps): JSX.Element {
  return (
    <div
      id={style.skeleton}
      class={[props.shape === "dot" ? style.dot : style.line, props.shape === "dot" ? undefined : lengthClass(props.length)]}
      aria-hidden="true"
    />
  );
}
