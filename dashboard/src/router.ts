import { createRouter, intentPreload } from "@solidjs/router";
import { fileRoutes } from "@solidjs/router/fs";
import { pageRoutes } from "virtual:file-routes";

/**
 * The app's single router instance. `pageRoutes` comes from the
 * filesystem-routing Vite plugin (nested page entries generated from
 * `src/routes/`); `fileRoutes` turns them into router definitions.
 *
 * Import `Router` to mount the provider and `paths` to build typed URLs.
 * API route modules (`src/routes/api/**`) export HTTP handlers instead of a
 * default component, so they are not pages and do not appear here.
 */
export const Router = createRouter({
  routes: fileRoutes(pageRoutes),
  preloadLinks: intentPreload(),
});

export const paths = Router.paths;
