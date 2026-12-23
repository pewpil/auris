import { createCookie } from "@remix-run/cookie";
import type { Cookie } from "@remix-run/cookie";
import { getRequestEvent } from "@solidjs/web";
import type { StartRequestEvent } from "@solidjs/vite-plugin";
import { createHash, randomBytes } from "node:crypto";
import { env } from "virtual:solid-env/server";
import type { CurrentUser } from "../../lib/contracts";
import type { User } from "../../generated/prisma/client";
import { prisma } from "../db";

/**
 * DB-backed sessions.
 *
 * The browser holds one opaque random token in an HttpOnly, SameSite=Lax
 * cookie; the database stores only its SHA-256 hash (`Session.tokenHash`), so
 * a database leak does not leak usable sessions. The cookie value is signed
 * with `SESSION_SECRET` (@remix-run/cookie), which gives a cheap integrity
 * check before the database is touched.
 */

export const SESSION_COOKIE_NAME: string = "auris_session";

/** Sessions last seven days; expired rows are deleted when they are met. */
const SESSION_TTL_MS: number = 7 * 24 * 60 * 60 * 1000;
const SESSION_TTL_SECONDS: number = Math.floor(SESSION_TTL_MS / 1000);

/** `lastSeenAt` is refreshed at most this often, to keep reads cheap. */
const LAST_SEEN_REFRESH_MS: number = 5 * 60 * 1000;

/** The outcome of resolving a session cookie to a user. */
export type SessionLookup =
  | { readonly status: "authenticated"; readonly user: CurrentUser; readonly sessionId: string }
  | { readonly status: "unauthenticated" }
  | { readonly status: "unavailable" };

/** A freshly minted session. The raw `token` goes to the cookie only. */
export interface CreatedSession {
  readonly token: string;
  readonly expiresAt: Date;
}

/** Logs a failure without its message, inputs, or any secret material. */
export function logSafeError(context: string, error: unknown): void {
  const name: string = error instanceof Error ? error.name : "unknown error";
  console.error(`[auris-dashboard] ${context} (${name})`);
}

function createSessionCookie(): Cookie {
  return createCookie(SESSION_COOKIE_NAME, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secrets: [env.SESSION_SECRET],
  });
}

function isSecureRequest(request: Request): boolean {
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

/** SHA-256 hex digest of a raw session token; what the database stores. */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** The request of the current server request scope, if any. */
export function getCurrentRequest(): Request | undefined {
  return getRequestEvent()?.request;
}

/**
 * The start-mode request event of the current scope. `@solidjs/web` types
 * `getRequestEvent()` as the base event; start mode adds `response` (the
 * mutable response head) and `nativeEvent` (see `StartRequestEvent`).
 */
export function getStartRequestEvent(): StartRequestEvent | undefined {
  return getRequestEvent() as StartRequestEvent | undefined;
}

/** Reads and verifies the session token from the request's cookie header. */
export async function readSessionToken(request: Request): Promise<string | null> {
  try {
    return await createSessionCookie().parse(request.headers.get("cookie"));
  } catch {
    return null;
  }
}

async function serializeSessionToken(token: string, request: Request): Promise<string> {
  return createSessionCookie().serialize(token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    maxAge: token ? SESSION_TTL_SECONDS : 0,
    ...(token ? {} : { expires: new Date(0) }),
  });
}

/**
 * Appends the session cookie to the current response head. Answers `false`
 * when there is no response head in scope (no start-mode request event).
 */
export async function setSessionCookie(request: Request, token: string): Promise<boolean> {
  const event: StartRequestEvent | undefined = getStartRequestEvent();

  if (!event?.response) {
    return false;
  }

  event.response.headers.append("Set-Cookie", await serializeSessionToken(token, request));
  return true;
}

/** Expires the session cookie on the current response. */
export async function clearSessionCookie(request: Request): Promise<boolean> {
  const event: StartRequestEvent | undefined = getStartRequestEvent();

  if (!event?.response) {
    return false;
  }

  event.response.headers.append("Set-Cookie", await serializeSessionToken("", request));
  return true;
}

/** Maps a Prisma user row to the safe shape the UI sees. */
export function toCurrentUser(user: Pick<User, "id" | "email" | "displayName" | "role">): CurrentUser {
  switch (user.role) {
    case "ADMIN":
      return {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: "ADMIN",
      };
    default: {
      // Exhaustive: the schema's only role is ADMIN. A new role must be
      // mapped here deliberately rather than leaking through.
      const unsupported: never = user.role;
      throw new Error(`Unsupported user role: ${String(unsupported)}`);
    }
  }
}

async function touchSession(sessionId: string, lastSeenAt: Date | null): Promise<void> {
  const now: number = Date.now();

  if (lastSeenAt !== null && now - lastSeenAt.getTime() < LAST_SEEN_REFRESH_MS) {
    return;
  }

  try {
    await prisma.session.update({ where: { id: sessionId }, data: { lastSeenAt: new Date(now) } });
  } catch {
    // Opportunistic: a failed touch never fails the request.
  }
}

/**
 * Resolves the request's session cookie to the signed-in user.
 *
 * Expired sessions are deleted on sight. Database failures answer
 * `unavailable` (not `unauthenticated`) so callers that surface an error state
 * can tell the two apart; callers that only need a nullable user collapse it.
 */
export async function readSessionFromRequest(request: Request): Promise<SessionLookup> {
  const token: string | null = await readSessionToken(request);

  if (!token) {
    return { status: "unauthenticated" };
  }

  try {
    const session = await prisma.session.findUnique({
      where: { tokenHash: hashSessionToken(token) },
      include: { user: true },
    });

    if (!session) {
      return { status: "unauthenticated" };
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      await prisma.session.deleteMany({ where: { id: session.id } });
      return { status: "unauthenticated" };
    }

    await touchSession(session.id, session.lastSeenAt);

    return {
      status: "authenticated",
      user: toCurrentUser(session.user),
      sessionId: session.id,
    };
  } catch (error) {
    logSafeError("session lookup failed", error);
    return { status: "unavailable" };
  }
}

/**
 * Creates a session row for `userId` and returns the raw token to put in the
 * cookie. Expired sessions of the same user are pruned in the same
 * transaction.
 */
export async function createSession(userId: string): Promise<CreatedSession> {
  const token: string = randomBytes(32).toString("base64url");
  const expiresAt: Date = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.$transaction([
    prisma.session.deleteMany({ where: { userId, expiresAt: { lte: new Date() } } }),
    prisma.session.create({
      data: { tokenHash: hashSessionToken(token), userId, expiresAt },
    }),
  ]);

  return { token, expiresAt };
}

/** Deletes the session row behind a raw token, if it still exists. */
export async function revokeSessionByToken(token: string): Promise<void> {
  await prisma.session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
}
