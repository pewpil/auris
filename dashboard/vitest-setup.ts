// Registers @testing-library/jest-dom's matchers (toHaveTextContent etc.)
// with vitest's expect, including their types.
import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@solidjs/testing-library";

// Vitest runs with `globals: false`, so @solidjs/testing-library cannot
// register its own afterEach hook. Unmount every rendered tree between tests
// so duplicated ids (e.g. two `login-username` inputs) do not leak across them.
afterEach(() => {
  cleanup();
});
