import { hash as argon2Hash, verify as argon2Verify } from "@node-rs/argon2";
import type { Options as Argon2Options } from "@node-rs/argon2";

/**
 * Argon2id parameters (OWASP's recommended baseline: 19 MiB memory,
 * 2 iterations, 1 lane, 32-byte output). They are stored inside every hash,
 * so verification keeps working if the policy is raised later.
 *
 * `algorithm: 2` is Argon2id; the numeric value avoids reading the package's
 * ambient `const enum` under `isolatedModules`.
 */
const ARGON2_OPTIONS: Argon2Options = {
  algorithm: 2,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
};

/**
 * Hashes a password with Argon2id. Never log the input or the result.
 *
 * Throws a `TypeError` for an empty or non-string input: this is a
 * programming error, not user input (user input is validated before it gets
 * here).
 */
export async function hashPassword(password: string): Promise<string> {
  if (typeof password !== "string" || password.length === 0) {
    throw new TypeError("hashPassword requires a non-empty password.");
  }

  return argon2Hash(password, ARGON2_OPTIONS);
}

/**
 * Verifies a password against a stored Argon2id hash. A malformed hash, an
 * empty input, or a verification error answers `false` instead of throwing,
 * so a corrupt row cannot crash the sign-in path. Never log the hash or the
 * password.
 */
export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  if (typeof hash !== "string" || hash.length === 0) {
    return false;
  }

  if (typeof password !== "string" || password.length === 0) {
    return false;
  }

  try {
    return await argon2Verify(hash, password);
  } catch {
    return false;
  }
}
