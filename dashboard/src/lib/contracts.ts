/**
 * Shared auth and test-session contracts between the server functions in
 * `src/lib/auth.ts` and the UI. Type-only: this module must stay free of
 * runtime imports so both the client and the server bundles can use it.
 */

/** The signed-in administrator, reduced to the fields the UI may see. */
export interface CurrentUser {
  id: string;
  email: string;
  displayName: string;
  role: "ADMIN";
}

/** Sign-in form input. `username` is the local admin login identifier. */
export interface SignInInput {
  username: string;
  password: string;
}

/** Per-field validation messages, keyed by the form field they belong to. */
export interface SignInFieldErrors {
  username?: string;
  password?: string;
}

/**
 * Outcome of a sign-in attempt.
 *
 * - `ok`                 the session cookie was set and `user` is signed in
 * - `validation`         the submitted fields are missing or malformed
 * - `invalid-credentials` the username/password pair did not match (also used
 *                        for throttled attempts: never reveals which)
 * - `unavailable`        the dashboard service or database could not answer
 */
export type SignInResult =
  | { ok: true; user: CurrentUser }
  | { ok: false; reason: "validation"; fieldErrors: SignInFieldErrors }
  | { ok: false; reason: "invalid-credentials" | "unavailable" };

/** One test session as the home page lists it. */
export interface TestSessionSummary {
  id: string;
  title: string;
  status: string;
}

/**
 * Outcome of the home-page test-session read.
 *
 * - `ok`             the caller is signed in; `sessions` may be empty
 * - `unauthenticated` no session, or the session expired or was revoked
 * - `unavailable`     the dashboard service or database could not answer
 */
export type TestSessionsResult =
  | { ok: true; sessions: TestSessionSummary[] }
  | { ok: false; reason: "unauthenticated" | "unavailable" };
