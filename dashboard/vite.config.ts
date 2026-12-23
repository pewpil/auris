import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse as parseDotenv } from 'dotenv';
import { fileRoutes } from 'filesystem-routing/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';

// `.env.example` is this project's live env file (local personal use): it is
// tracked and loaded directly, and there is no gitignored `.env`. The path is
// resolved relative to this config file, never as a machine-specific absolute
// path.
const ENV_FILE_PATH: string = fileURLToPath(new URL('./.env.example', import.meta.url));

// Process-global key sets (Symbol.for, so they survive module reloads and are
// shared with @solidjs/vite-plugin if it lives in the same Node process).
// Vite restarts the dev server inside the same process, so a reloaded config
// must be able to tell which process.env keys it folded itself and clear
// exactly those before re-reading the file.
const OWN_FOLDED_KEYS: symbol = Symbol.for('@auris/dashboard:vite-env-example-folded-keys');
// The Solid plugin tracks the keys IT folded from `.env*` files the same way.
// This symbol is private to @solidjs/vite-plugin (declared as ^3.0.1 here): if
// upstream renames it, the lookup simply finds no set and the stale-fold
// cleanup degrades gracefully - it clears nothing instead of failing.
const PLUGIN_FOLDED_KEYS: symbol = Symbol.for('@solidjs/vite-plugin:env-folded-keys');

// Shared with env.ts: the dev server and the emitted Node server
// (dist/server/node.js) both listen on these. 0.0.0.0 keeps the dashboard
// reachable from other machines on the local network; never port-forward it.
const DEFAULT_HOST: string = '0.0.0.0';
const DEFAULT_PORT: number = 3000;

function readPort(value: string | undefined): number {
  const parsed: number = Number.parseInt(value ?? '', 10);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535 ? parsed : DEFAULT_PORT;
}

// globalThis carries no symbol index signature, so the shared key sets need
// this one local cast to be read and written type-safely.
function foldedKeys(key: symbol): Set<string> {
  const holder: Record<symbol, Set<string> | undefined> = globalThis as unknown as Record<
    symbol,
    Set<string> | undefined
  >;
  return (holder[key] ??= new Set<string>());
}

// Deletes every key a previous run in this process folded under `key`, then
// empties the set. External values were never folded, so they survive.
function clearFolded(key: symbol): void {
  const folded: Set<string> = foldedKeys(key);
  for (const foldedKey of folded) delete process.env[foldedKey];
  folded.clear();
}

// Loads `.env.example` into process.env for every non-test mode, before the
// Solid plugin's config hook runs its env.ts validation (it reads process.env
// and also folds `.env*` files itself). Precedence:
//   1. the real process environment (shell exports, Playwright's webServer env)
//      always wins and is never overwritten;
//   2. `.env.example`, this project's tracked live env file.
// Test mode is excluded from the file read: Vitest keeps the deterministic
// dummy values below so unit tests stay independent of the local database.
// Those dummies are recorded as this loader's own folds too, so this clear
// removes them again if the same process later loads a non-test config.
function applyFileEnv(mode: string): void {
  // Clear stale folds in EVERY mode, before the test-mode return: a process
  // that loaded development first and then test would otherwise keep the real
  // `.env.example` values. This loader's own folds are cleared so edits to the
  // file are picked up, and the plugin's are cleared because it deletes its
  // folded keys during the validation pass that runs AFTER this loader; if
  // they were left in place, they would vanish after `.env.example` was
  // applied and validation would fail on the first hot reload.
  clearFolded(OWN_FOLDED_KEYS);
  clearFolded(PLUGIN_FOLDED_KEYS);

  if (mode === 'test') return;

  if (!existsSync(ENV_FILE_PATH)) return;
  const ownFolded: Set<string> = foldedKeys(OWN_FOLDED_KEYS);
  const parsed: Record<string, string> = parseDotenv(readFileSync(ENV_FILE_PATH, 'utf8'));
  for (const [key, value] of Object.entries(parsed)) {
    if (process.env[key] === undefined) {
      process.env[key] = value;
      ownFolded.add(key);
    }
  }
}

// Vitest runs outside a real deployment: give the plugin deterministic dummy
// server values so its config-time env validation stays quiet without a real
// env file or a live database. Test-only - env.ts still requires real values in
// development and production. HOST/PORT are not included: they only configure
// loadEnv here, tests never bind a port, and an external HOST/PORT is left
// alone. The database URL is deliberately unroutable (port 1): it only has to
// pass env validation and fail fast if something accidentally queries it -
// unit tests use stubs and never reach the database.
const TEST_ENV: Record<string, string> = {
  DATABASE_URL: 'postgresql://auris:auris@127.0.0.1:1/auris_dashboard_test?schema=public',
  SESSION_SECRET: 'vitest-only-session-secret-not-for-production',
};

function applyTestEnv(mode: string): void {
  if (mode !== 'test') return;
  // Assigned, not defaulted: an exported real DATABASE_URL or SESSION_SECRET
  // must not leak into unit tests.
  //
  // The dummies are tracked as this loader's own folds. If the same process
  // evaluates the config again in a non-test mode (a hypothetical test -> dev
  // transition), the next applyFileEnv clears them before reading
  // `.env.example`, so the dummies cannot shadow the real file values. In test
  // mode they are simply re-added on every evaluation.
  const ownFolded: Set<string> = foldedKeys(OWN_FOLDED_KEYS);
  for (const [key, value] of Object.entries(TEST_ENV)) {
    process.env[key] = value;
    ownFolded.add(key);
  }
}

export default defineConfig(({ mode }) => {
  applyFileEnv(mode);
  applyTestEnv(mode);
  // With an empty prefix this merges `.env*` files with process.env (process
  // env wins), so HOST/PORT resolve from the values applyFileEnv just loaded.
  const fileEnv: Record<string, string> = loadEnv(mode, process.cwd(), '');
  const host: string = fileEnv.HOST ?? process.env.HOST ?? DEFAULT_HOST;
  const port: number = readPort(fileEnv.PORT ?? process.env.PORT);

  return {
    // Turnkey streaming SSR: no index.html and no entry files - the plugin
    // generates the entries around src/App.tsx, wrapped in src/Document.tsx.
    // `vite build` emits client assets to dist/client and the request handler
    // to dist/server, plus the Node server (dist/server/node.js) `npm start`
    // runs.
    plugins: [
      solid({
        start: {
          middleware: './src/middleware.ts',
          // Emit dist/server/node.js: a ready-to-run Node server (static
          // assets + the handler). Other platforms import dist/server/server.js.
          nodeServer: true,
          // Typed env is on by convention: ./env.ts is probed automatically.
          // (Set the top-level `env: false` option to opt out.)
        },
        // Set to false for a static shell + API server: pages render on the
        // client while server functions, sessions, and API routes keep working.
        ssr: true,
        // Dev-only: capture control at /__solid/diagnostics.
        diagnostics: true,
        // The serverSetup module runs in the handler graph before any dispatch:
        // it registers the router's single-flight collector.
        serverFunctions: { serverSetup: './src/server-config.ts' },
        // `extensions` makes @solidjs/vite-plugin also compile the `?pick=`
        // route modules the fileRoutes plugin emits (their ids end in a query
        // string).
        extensions: ['.jsx', '.tsx'],
      }),
      // `httpMethods` also scans route modules for GET/POST/... exports (API
      // routes); handler modules never enter the client bundle.
      fileRoutes({ httpMethods: true, types: true }),
    ],
    server: {
      host,
      port,
    },
    test: {
      globals: false,
      setupFiles: ['./vitest-setup.ts'],
      // Two projects because they need different halves of the framework:
      // component tests run in a DOM against the browser build, server/TS
      // tests run in node against the real server build. The two includes do
      // not overlap: `.test.tsx` is always the jsdom client project, and
      // `.test.ts` (anywhere under src, not just src/server) is the node one.
      projects: [
        {
          extends: true,
          test: {
            name: 'client',
            environment: 'jsdom',
            include: ['src/**/*.test.tsx'],
          },
        },
        {
          extends: true,
          test: {
            name: 'server',
            // environment:'node' projects get the server posture from the
            // plugin automatically (server conditions, framework inlined).
            environment: 'node',
            include: ['src/**/*.test.ts'],
            alias: [
              // Tests run outside the turnkey server: the plugin's env module
              // is stubbed with the same contract (live process.env reads).
              {
                find: 'virtual:solid-env/server',
                replacement: fileURLToPath(
                  new URL('./vitest-env-server-stub.ts', import.meta.url),
                ),
              },
            ],
          },
        },
      ],
    },
    build: {
      target: 'esnext',
      assetsInlineLimit: 0,
    },
  };
});
