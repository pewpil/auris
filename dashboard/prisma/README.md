# Dashboard data layer

Prisma ORM 7.10.1 + PostgreSQL 18 through the `@prisma/adapter-pg` driver adapter.
This directory is owned by the `database` role; server code consumes it through
`src/server/db.ts`.

## Files

| Path | Purpose |
| --- | --- |
| `schema.prisma` | Datasource, Prisma 7 generator, `UserRole` enum, `User` and `Session` models. |
| `../prisma7.config.ts` | Prisma 7.10+ CLI config: schema path, migrations path, seed command, `DATABASE_URL`. |
| `migrations/` | Versioned SQL migrations (`migration_lock.toml` pins `postgresql`). |
| `seed.ts` | Idempotent admin bootstrap from `ADMIN_*` environment variables (re-running rotates the admin password). |
| `../src/server/db.ts` | Singleton `PrismaClient` for server code (HMR/SSR safe). |
| `../src/generated/prisma/` | Generated client (gitignored; produced by `prisma generate`). |

## Models

- `User` (`users`): `id` UUID, unique lowercase `email`, `displayName`,
  `passwordHash`, `role` (`UserRole`, default `ADMIN`), `createdAt`, `updatedAt`.
- `Session` (`sessions`): `id` UUID, unique `tokenHash`, `userId` FK (cascade
  delete), `expiresAt`, `createdAt`, optional `lastSeenAt`; indexed on `userId`
  and `expiresAt`.

Test-administration domain models are intentionally not part of this scaffold
migration; they come with a later task.

## Environment

`prisma7.config.ts` and `seed.ts` load the tracked `dashboard/.env.example`
directly with `dotenv` (Prisma 7 does not read an env file itself). This is a
personal-use choice: `.env.example` is both the template and the local env file.
The path is resolved relative to each file, and `dotenv` does not override
already-set variables, so externally supplied environment variables win. The
tracked `.env.example` holds this machine's local personal-use values; never
reuse or share them in a shared deployment, rotate them if the repository is
ever shared, and never put production secrets in `.env.example`.

| Variable | Used by | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Prisma CLI, `db.ts`, `seed.ts` | `postgresql://auris:auris_dev_password@localhost:5433/auris_dashboard?schema=public` (devops' compose service; must match the `POSTGRES_*` values in `.env.example`). |
| `ADMIN_EMAIL` | `seed.ts` | Required; normalized to lowercase. |
| `ADMIN_PASSWORD` | `seed.ts` | Required; at least 12 characters; never logged. |
| `ADMIN_DISPLAY_NAME` | `seed.ts` | Optional; defaults to `Administrator`. |

## Commands

Run from `dashboard/` once dependencies are installed:

```bash
npx prisma validate
npx prisma generate            # writes src/generated/prisma
npx prisma migrate dev        # needs a reachable database
npx prisma migrate deploy     # needs a reachable database
npx prisma db seed            # runs `tsx prisma/seed.ts`
```

Offline migration check (no database required):

```bash
npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script
```

## Notes

- Prisma 7.10+ reads `prisma7.config.ts`; if both it and `prisma.config.ts`
  exist, the CLI prefers `prisma7.config.ts`.
- The generator sets `importFileExtension = "ts"` so the seed works under
  `tsx`. The project `tsconfig.json` must allow TypeScript import specifiers
  (`allowImportingTsExtensions`, which requires `noEmit`, or an equivalent
  bundler-mode setting).
- IDs use Prisma Client-side `uuid()` defaults, so the database columns have no
  UUID default; raw SQL inserts must supply `id`.
- `updatedAt` is maintained by Prisma Client (`@updatedAt`), not by a database
  trigger; raw SQL writes must set it.
- Email uniqueness is case-sensitive at the database level. The application
  (and the seed) must lowercase addresses before reading or writing them.
- Session tokens must be stored only as hashes in `tokenHash`; the raw token
  belongs in the cookie, never in the database.
