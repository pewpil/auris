import type { CurrentUser } from "../../lib/contracts";
import { prisma } from "../db";
import { verifyPassword } from "./password";
import { logSafeError, toCurrentUser } from "./session";
import { LoginThrottle } from "./throttle";

/**
 * Credential verification for the local administrator account.
 *
 * `username` is normalized (trimmed, lowercased) by the caller and matched to
 * `User.email`. Unknown users are verified against a fixed dummy hash so the
 * response time does not reveal whether the account exists.
 */

/** The outcome of checking one username/password pair. */
export type CredentialCheck =
  | { readonly status: "ok"; readonly user: CurrentUser }
  | { readonly status: "invalid" }
  | { readonly status: "unavailable" };

/**
 * Argon2id hash of a random throwaway string, produced with the same
 * parameters as `hashPassword`. Not a credential: it only gives unknown-user
 * attempts the same verification cost as known-user ones.
 */
const DUMMY_PASSWORD_HASH: string =
  "$argon2id$v=19$m=19456,t=2,p=1$QX4X+l6W/KZSsCvpvWWB+g$PnFXnHUwv32v9VNzw95oBsjeDy4lqx8zNN5VBOQkYt0";

/** Shared per-process sign-in throttle (five failures per minute per key). */
export const loginThrottle: LoginThrottle = new LoginThrottle();

/** Verifies a username/password pair against the `users` table. */
export async function checkCredentials(email: string, password: string): Promise<CredentialCheck> {
  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        passwordHash: true,
      },
    });

    if (!user) {
      await verifyPassword(DUMMY_PASSWORD_HASH, password);
      return { status: "invalid" };
    }

    const valid: boolean = await verifyPassword(user.passwordHash, password);

    if (!valid) {
      return { status: "invalid" };
    }

    return { status: "ok", user: toCurrentUser(user) };
  } catch (error) {
    logSafeError("credential check failed", error);
    return { status: "unavailable" };
  }
}
