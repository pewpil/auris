# Auris Dashboard

Web GUI for Auris test administration. It is reachable **only from other
machines on the same local network** and must never be exposed to the
internet. Local-network-only deployment is an operational rule: bind the
service to the LAN (`HOST=0.0.0.0` by default), never add a public host, a
tunnel, or router port forwarding, and keep the host firewall scoped to the
local subnet. Set `HOST=127.0.0.1` to restrict the dashboard to this machine.

## Stack

| Area | Choice |
| --- | --- |
| Runtime | Node.js 26, npm 11 |
| Language | TypeScript 7 (strict) |
| UI | Solid 2.0 (`solid-js`, `@solidjs/web`), `@solidjs/router` 2 file routes |
| App/build | Solid 2 fullstack SSR (`@solidjs/vite-plugin` 3, `filesystem-routing` 0.5, Vite 8) |
| Styling | CSS Modules + design tokens (owned by `uiux-designer`/`frontend`, not scaffolded here) |
| API | Server functions + API routes, GraphQL Yoga 6, Pothos 4 |
| Database | PostgreSQL 18 (Docker), Prisma 7.10.1 + `@prisma/adapter-pg` + `pg` |
| Validation | Zod 4 |
| Tests | Vitest 5 + `@solidjs/testing-library` (Solid 2 RC) + jsdom, Playwright |
| Lint | oxlint + `eslint-plugin-solid` v2 config |

## Prerequisites

- Node.js **26** and npm **11** (`node --version`, `npm --version`).
- Docker (for the local PostgreSQL 18 service).

## Setup

Run everything from `dashboard/`.

```sh
npm install
cp .env.example .env
# Generate a session secret and paste it into SESSION_SECRET:
openssl rand -base64 32
```

`.env` is gitignored; `.env.example` documents every variable. All runtime
variables are validated by `env.ts`: server values at boot, `VITE_`-prefixed
client values at build time. Never put secrets in `VITE_` variables.

### Database

```sh
npm run compose:up     # PostgreSQL 18 on 127.0.0.1:5433
npm run compose:ps     # health status
npm run compose:logs
npm run compose:down
```

The host already runs another Postgres on **5432**, so this stack publishes
**5433** (`POSTGRES_PORT`). The database port is bound to loopback only; the
dashboard itself is what needs LAN access. If 5433 is also taken, change
`POSTGRES_PORT` and the port in `DATABASE_URL` together.

Prisma files (`prisma7.config.ts`, `prisma/schema.prisma`, migrations, seed)
are owned by the `database` subagent. Once they exist:

```sh
npm run db:generate    # prisma generate -> src/generated/prisma
npm run db:validate
npm run db:migrate     # prisma migrate dev
npm run db:seed        # tsx prisma/seed.ts
npm run db:studio
```

`db:seed` runs `tsx prisma/seed.ts`; the seed loads `.env` itself (dotenv).
`db:deploy` is for applying existing migrations.

### Run

```sh
npm run dev            # Vite dev server, HOST/PORT from .env (default :3000)
npm run build          # dist/client + dist/server (SSR handler and node.js)
npm start              # node dist/server/node.js on HOST:PORT
npm run preview        # vite preview of the build (default port 4173)
```

Other LAN machines open `http://<host-ip>:3000`. The dev-only Solid
diagnostics surface is at `/__solid/diagnostics` when `NODE_ENV` is not
production.

### Environment defaults

| Variable | Default | Notes |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | All interfaces, so LAN machines can reach it. `127.0.0.1` restricts to this machine. |
| `PORT` | `3000` | Dashboard HTTP port. |
| `POSTGRES_PORT` | `5433` | 5432 is already occupied on this host. |
| `VITE_APP_NAME` | `Auris Dashboard` | Public, baked into the browser bundle. |
| `DATABASE_URL` | none | Required; must be a `postgres://`/`postgresql://` URL. |
| `SESSION_SECRET` | none | Required, at least 32 characters. |

`HOST`/`PORT` are honored by both the Vite dev server and the emitted Node
server (`dist/server/node.js` reads them from the environment).

## Tests

```sh
npm test               # vitest run (client: jsdom *.test.tsx; server: node src/server/**/*.test.ts)
npm run test:watch
npm run test:e2e       # playwright test (config and e2e tests still pending)
```

## Verification

```sh
npm run typecheck      # tsc --noEmit
npm run lint           # oxlint .
npm test
npm run build
```

Health checks: `docker compose ps` reports the database health, and
`curl -f http://localhost:3000/` checks the app once `src/App.tsx` exists. A
dedicated app health endpoint is not scaffolded yet.

## Known issues and blockers (this machine)

- **Docker socket permission:** the current user cannot access
  `/var/run/docker.sock`, so the compose service could not be started here.
  `docker compose config` validates the file. Do not use sudo or touch other
  containers; ask the user to grant Docker access.
- **Port 5432 occupied** by another container: hence `POSTGRES_PORT=5433`.
- **Peer dependency workaround:** `@solidjs/vite-plugin` caps its optional
  `@testing-library/jest-dom` peer at `^7`, while the project uses jest-dom 8
  (Solid 2/Vitest 5 compatible). `.npmrc` sets `legacy-peer-deps=true`; all
  required peers are declared explicitly.
- **npm audit:** 6 high-severity findings, all in dev-only transitive
  dependencies (`effect` via `@prisma/config`, `mysql2` via the Prisma CLI,
  `parse5` via `eslint-plugin-solid`). `npm audit --omit=dev` reports 0.
  Upstream fixes are pending; do not force-downgrade Prisma.
- **npm allow-scripts:** npm 11 lists pending install scripts for `prisma`,
  `@prisma/engines`, and `esbuild`. The tools work (verified), but run
  `npm approve-scripts --allow-scripts-pending` to review them.
- **Build blocked on app source:** `vite build` currently stops at
  "`start` option needs an app root: add src/App.tsx", which the `frontend`
  subagent owns.
- `src/generated/` (Prisma client) is gitignored and generated by
  `db:generate`.

## Related records

- Design system and screen handoffs: `.superdesign/` (tracked).
- Project rules: `../AGENTS.md`, `AGENTS.md`, and
  `../.opencode/dashboard-guidelines.md`.
