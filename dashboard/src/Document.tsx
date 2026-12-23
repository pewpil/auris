import type { JSX } from "@solidjs/web";
import type { ParentProps } from "solid-js";
import { HydrationScript } from "@solidjs/web";
import { env } from "virtual:solid-env/client";

/** The document shell (the index.html replacement), rendered by the plugin around App. */
export default function Document(props: ParentProps): JSX.Element {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{env.VITE_APP_NAME}</title>
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
