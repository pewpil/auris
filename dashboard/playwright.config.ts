import { defineConfig, devices } from "@playwright/test";

// The dashboard is local-network only: the E2E server binds loopback and is
// never exposed. A high, uncommon port keeps it clear of the dev server.
const HOST: string = "127.0.0.1";
const PORT: number = 4319;
const BASE_URL: string = `http://${HOST}:${PORT}`;

// Boot-time env for the app under test. The E2E specs never reach the
// database (no session cookie means no lookup), so the URL only has to pass
// env validation and fail fast if it is accidentally queried: it is a valid
// postgres URL on the unroutable local port 1, not a real database.
// SESSION_SECRET must satisfy the 32-character minimum. These values override
// `.env.example` for the built E2E server: the Vite loader and `npm start`'s
// --env-file never overwrite an exported variable.
const SERVER_ENV: Record<string, string> = {
  HOST,
  PORT: String(PORT),
  DATABASE_URL: "postgresql://auris:auris@127.0.0.1:1/auris_dashboard_e2e?schema=public",
  SESSION_SECRET: "e2e-only-session-secret-at-least-32-characters",
};

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: process.env.CI !== undefined,
  retries: process.env.CI !== undefined ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  // Starts the real dashboard server for the suite and stops it afterwards.
  // A production build is used instead of the dev server: Vite 8 allows only
  // one dev process per project, and another one may already own the command
  // lock in the shared working tree. The specs never reach the database.
  webServer: {
    command: "npm run build && npm start",
    url: BASE_URL,
    reuseExistingServer: process.env.CI === undefined,
    timeout: 180_000,
    env: SERVER_ENV,
  },
});
