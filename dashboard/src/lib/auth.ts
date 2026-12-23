import { query } from "@solidjs/router";
import type { CachedFunction } from "@solidjs/router";
import { z } from "zod";
import type {
  CurrentUser,
  SignInFieldErrors,
  SignInInput,
  SignInResult,
  TestSessionSummary,
  TestSessionsResult,
} from "./contracts";
import { checkCredentials, loginThrottle } from "../server/auth/sign-in";
import {
  clearSessionCookie,
  createSession,
  getCurrentRequest,
  logSafeError,
  readSessionFromRequest,
  readSessionToken,
  revokeSessionByToken,
  setSessionCookie,
} from "../server/auth/session";

export type {
  CurrentUser,
  SignInFieldErrors,
  SignInInput,
  SignInResult,
  TestSessionSummary,
  TestSessionsResult,
} from "./contracts";

/**
 * Auth and test-session server functions consumed by the UI.
 *
 * Every function marked `"use server"` is compiled into a client reference:
 * its body (and the server-only imports above it references) never reaches
 * the browser bundle. The acting identity always comes from the session
 * cookie of the request, never from arguments.
 */

const signInSchema = z.object({
  // `username` is the local admin login identifier; it is matched against the
  // (lowercase) `User.email` column, so it is normalized here.
  username: z
    .string()
    .max(320, "That username is too long.")
    .trim()
    .toLowerCase()
    .min(1, "Enter your username."),
  password: z.string().max(1024, "That password is too long.").min(1, "Enter your password."),
});

function toFieldErrors(error: z.ZodError): SignInFieldErrors {
  const fieldErrors: SignInFieldErrors = {};

  for (const issue of error.issues) {
    const field: PropertyKey | undefined = issue.path[0];

    if (field === "username" && fieldErrors.username === undefined) {
      fieldErrors.username = issue.message;
    }

    if (field === "password" && fieldErrors.password === undefined) {
      fieldErrors.password = issue.message;
    }
  }

  return fieldErrors;
}

/**
 * The signed-in administrator, cached by the router's `query` cache.
 *
 * Answers `null` both when nobody is signed in and when the database cannot
 * be reached: a page render never crashes on a session read. The home page's
 * error state is reached through `listTestSessions`, which reports
 * `unavailable` explicitly.
 */
export const getCurrentUser: CachedFunction<() => Promise<CurrentUser | null>> = query(
  async (): Promise<CurrentUser | null> => {
    "use server";
    const request: Request | undefined = getCurrentRequest();

    if (!request) {
      return null;
    }

    const lookup = await readSessionFromRequest(request);

    return lookup.status === "authenticated" ? lookup.user : null;
  },
  "current-user",
);

/**
 * Signs in with the local administrator account and sets the session cookie.
 *
 * Never throws for user input: validation, wrong credentials, and service
 * failures are all reported in the result. Wrong username and wrong password
 * answer identically, and repeated failures are throttled, so the response
 * does not reveal whether an account exists.
 */
export async function signIn(input: SignInInput): Promise<SignInResult> {
  "use server";
  const parsed = signInSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, reason: "validation", fieldErrors: toFieldErrors(parsed.error) };
  }

  const request: Request | undefined = getCurrentRequest();

  if (!request) {
    return { ok: false, reason: "unavailable" };
  }

  const username: string = parsed.data.username;
  const password: string = parsed.data.password;

  if (loginThrottle.isBlocked(username)) {
    return { ok: false, reason: "invalid-credentials" };
  }

  const credentials = await checkCredentials(username, password);

  if (credentials.status === "unavailable") {
    return { ok: false, reason: "unavailable" };
  }

  if (credentials.status === "invalid") {
    loginThrottle.recordFailure(username);
    return { ok: false, reason: "invalid-credentials" };
  }

  loginThrottle.reset(username);

  // The session the browser presented before sign-in (if any) is revoked
  // after the new one is established, so a fixed or stolen pre-login cookie
  // cannot outlive the sign-in.
  const previousToken: string | null = await readSessionToken(request);

  try {
    const session = await createSession(credentials.user.id);
    const cookieSet: boolean = await setSessionCookie(request, session.token);

    if (!cookieSet) {
      await revokeSessionByToken(session.token).catch(() => undefined);
      return { ok: false, reason: "unavailable" };
    }

    if (previousToken) {
      try {
        await revokeSessionByToken(previousToken);
      } catch (error) {
        // The new session is already set; a failed cleanup only leaves the
        // old row until it expires.
        logSafeError("previous session revoke failed", error);
      }
    }

    return { ok: true, user: credentials.user };
  } catch (error) {
    logSafeError("session creation failed", error);
    return { ok: false, reason: "unavailable" };
  }
}

/** Revokes the current session (if any) and expires its cookie. */
export async function signOut(): Promise<void> {
  "use server";
  const request: Request | undefined = getCurrentRequest();

  if (!request) {
    return;
  }

  const token: string | null = await readSessionToken(request);

  if (token) {
    try {
      await revokeSessionByToken(token);
    } catch (error) {
      logSafeError("session revoke failed", error);
    }
  }

  await clearSessionCookie(request);
}

/**
 * Lists test sessions for the signed-in administrator.
 *
 * The scaffold has no test-session data model yet, so a valid session gets an
 * empty list; that is what makes the home page's empty, loading, error, and
 * expired states reachable. Returns `unauthenticated` for a missing, expired,
 * or revoked session and `unavailable` when the database cannot answer.
 */
export async function listTestSessions(): Promise<TestSessionsResult> {
  "use server";
  const request: Request | undefined = getCurrentRequest();

  if (!request) {
    return { ok: false, reason: "unavailable" };
  }

  const lookup = await readSessionFromRequest(request);

  if (lookup.status === "unauthenticated") {
    return { ok: false, reason: "unauthenticated" };
  }

  if (lookup.status === "unavailable") {
    return { ok: false, reason: "unavailable" };
  }

  const sessions: TestSessionSummary[] = [];

  return { ok: true, sessions };
}
