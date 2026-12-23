import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { hashPassword } from "../src/server/auth/password";
import { PrismaClient } from "../src/generated/prisma/client";

// The project keeps its local environment in the tracked `.env.example`
// (personal use: one file is both the template and the local env file), so it
// is loaded directly instead of `.env`. This runs before `readSeedEnv()`
// validates `process.env`; `dotenv` does not override already-set variables, so
// externally supplied environment variables still win.
dotenv.config({
  path: fileURLToPath(new URL("../.env.example", import.meta.url)),
  quiet: true,
});

const MIN_ADMIN_PASSWORD_LENGTH: number = 12;

const seedEnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required (see .env.example)"),
  ADMIN_EMAIL: z.email(),
  ADMIN_PASSWORD: z
    .string()
    .min(
      MIN_ADMIN_PASSWORD_LENGTH,
      `ADMIN_PASSWORD must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters`,
    ),
  ADMIN_DISPLAY_NAME: z.string().trim().min(1).default("Administrator"),
});

type SeedEnv = z.infer<typeof seedEnvSchema>;

function readSeedEnv(): SeedEnv {
  const result: ReturnType<typeof seedEnvSchema.safeParse> = seedEnvSchema.safeParse(process.env);

  if (!result.success) {
    const details: string = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");

    throw new Error(
      `Missing or invalid admin seed environment:\n${details}\n` +
        "Required: DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD. Optional: ADMIN_DISPLAY_NAME.",
    );
  }

  return result.data;
}

async function main(): Promise<void> {
  const seedEnv: SeedEnv = readSeedEnv();
  const email: string = seedEnv.ADMIN_EMAIL.trim().toLowerCase();
  const passwordHash: string = await hashPassword(seedEnv.ADMIN_PASSWORD);
  const adapter: PrismaPg = new PrismaPg({ connectionString: seedEnv.DATABASE_URL });
  const prisma: PrismaClient = new PrismaClient({ adapter });

  try {
    // Idempotent: re-running rotates the bootstrap admin's password and refreshes its profile.
    const admin: { id: string; email: string } = await prisma.user.upsert({
      where: { email },
      update: {
        displayName: seedEnv.ADMIN_DISPLAY_NAME,
        passwordHash,
        role: "ADMIN",
      },
      create: {
        email,
        displayName: seedEnv.ADMIN_DISPLAY_NAME,
        passwordHash,
        role: "ADMIN",
      },
      select: { id: true, email: true },
    });

    // Never log the password or the hash.
    console.log(`Admin user ready: ${admin.email} (id: ${admin.id})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Admin seed failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
