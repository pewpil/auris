import { afterEach, describe, expect, it } from "vitest";

describe("db singleton", () => {
  const originalDatabaseUrl: string | undefined = process.env.DATABASE_URL;

  afterEach(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });

  it("reads DATABASE_URL live through the server env module", async () => {
    // vite.config.ts aliases `virtual:solid-env/server` to
    // vitest-env-server-stub, which reads process.env at access time: setting
    // it just before the import is what a boot-time read would see.
    process.env.DATABASE_URL = "postgresql://user:pass@127.0.0.1:5433/auris_test";
    const { prisma } = await import("./db");

    expect(typeof prisma.$queryRaw).toBe("function");
    await prisma.$disconnect();
  });
});
