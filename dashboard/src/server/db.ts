import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

// TODO(env): replace the direct process.env read with the validated app env from
// devops' `env.ts` / `virtual:solid-env/server` once that module lands.
const connectionString: string | undefined = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL is not set. Define it in .env (see .env.example) before starting the dashboard server.",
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
