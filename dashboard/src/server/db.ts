import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "virtual:solid-env/server";
import { PrismaClient } from "../generated/prisma/client";

// `env.DATABASE_URL` is validated at boot by env.ts (Zod), read from
// process.env through the plugin's server env module. Under Vitest the module
// is aliased to vitest-env-server-stub, which reads process.env live.
const connectionString: string | undefined = env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL is not set. Define it in .env.example before starting the dashboard server.",
  );
}

type PrismaGlobal = {
  prisma?: PrismaClient;
};

const globalForPrisma: PrismaGlobal = globalThis as unknown as PrismaGlobal;

// Reuse the client across Vite HMR/SSR module reloads so development does not leak pg pools.
export const prisma: PrismaClient =
  globalForPrisma.prisma ?? new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export type { Prisma, Session, User } from "../generated/prisma/client";
