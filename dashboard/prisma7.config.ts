import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { defineConfig } from "prisma/config";

// Prisma ORM 7.10+ reads `prisma7.config.ts`; if a `prisma.config.ts` also exists,
// the CLI prefers this file. Paths are resolved relative to this file.

// This project keeps its local environment in the tracked `.env.example`
// (personal use: one file is both the template and the local env file), so it
// is loaded directly instead of `.env`. Resolving the path from this file's URL
// makes it independent of the working directory. `dotenv` does not override
// variables that are already set, so externally supplied environment variables
// still win.
const envPath: string = fileURLToPath(new URL(".env.example", import.meta.url));
dotenv.config({ path: envPath, quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Prisma 7 no longer loads an env file by itself; the `dotenv.config` call
    // above loads `.env.example`. Using process.env with an empty fallback keeps
    // `prisma generate` working without a database; database commands then fail
    // with Prisma's explicit "Connection url is empty" error instead of a
    // config-loading error.
    url: process.env.DATABASE_URL ?? "",
  },
});
