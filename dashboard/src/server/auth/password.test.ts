import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("produces an Argon2id hash that verifies the original password", async () => {
    const password: string = "correct horse battery staple";
    const hash: string = await hashPassword(password);

    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(hash).not.toContain(password);
    await expect(verifyPassword(hash, password)).resolves.toBe(true);
  });

  it("salts every hash", async () => {
    const password: string = "same password";
    const first: string = await hashPassword(password);
    const second: string = await hashPassword(password);

    expect(first).not.toBe(second);
  });

  it("rejects a wrong password", async () => {
    const hash: string = await hashPassword("right password");

    await expect(verifyPassword(hash, "wrong password")).resolves.toBe(false);
  });

  it("answers false for empty or malformed inputs instead of throwing", async () => {
    const hash: string = await hashPassword("some password");

    await expect(verifyPassword(hash, "")).resolves.toBe(false);
    await expect(verifyPassword("", "some password")).resolves.toBe(false);
    await expect(verifyPassword("not-a-hash", "some password")).resolves.toBe(false);
    await expect(verifyPassword("$argon2id$broken", "some password")).resolves.toBe(false);
  });

  it("refuses to hash an empty password", async () => {
    await expect(hashPassword("")).rejects.toBeInstanceOf(TypeError);
  });
});
