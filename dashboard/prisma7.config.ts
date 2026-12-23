import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma ORM 7.10+ reads `prisma7.config.ts`; if a `prisma.config.ts` also exists,
// the CLI prefers this file. Paths are resolved relative to this file.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Prisma 7 no longer loads .env by itself; `dotenv/config` above does it.
    // Using process.env with an empty fallback keeps `prisma generate` working
    // without a database; database commands then fail with Prisma's explicit
    // "Connection url is empty" error instead of a config-loading error.
    url: process.env.DATABASE_URL ?? "",
  },
});
