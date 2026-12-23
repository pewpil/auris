import { beforeAll, describe, expect, it } from "vitest";
import type { StartMiddleware, StartRequestEvent } from "@solidjs/vite-plugin";
import middlewares from "../middleware";

/**
 * Integration checks for the middleware chain: local-network gate, security
 * headers and cache policy, Origin/Host check for state-changing API and
 * server-function calls, the terminal API 404, and API dispatch.
 *
 * The chain is composed by hand against a fake start event, so no HTTP server
 * runs; the final fallthrough answers with a synthetic page.
 */

interface HarnessResult {
  readonly response: Response;
  readonly event: StartRequestEvent;
}

function createEvent(request: Request, remoteAddress: string | undefined): StartRequestEvent {
  return {
    request,
    locals: {},
    response: { headers: new Headers() },
    ...(remoteAddress === undefined ? {} : { nativeEvent: { socket: { remoteAddress } } }),
  };
}

async function run(request: Request, remoteAddress: string | undefined = "192.168.1.10"): Promise<HarnessResult> {
  const event: StartRequestEvent = createEvent(request, remoteAddress);
  let index: number = 0;

  const next = async (): Promise<Response> => {
    const layer: StartMiddleware | undefined = middlewares[index];
    index += 1;

    if (!layer) {
      return new Response("<html>page</html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }

    return layer(event, next);
  };

  const response: Response = await next();
  return { response, event };
}

beforeAll(() => {
  // The GraphQL API route reaches db.ts through Yoga's context; no query runs
  // in these tests (anonymous requests skip the session query).
  process.env.DATABASE_URL ??= "postgresql://user:pass@127.0.0.1:5433/auris_test";
  process.env.SESSION_SECRET ??= "test-session-secret-that-is-at-least-32-chars";
});

describe("middleware chain", () => {
  it("adds security headers and a nonce CSP to page responses", async () => {
    const { response, event }: HarnessResult = await run(new Request("http://192.168.1.10:3000/"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-security-policy")).toContain("'nonce-");
    expect(event.nonce).toMatchObject({ style: false });
  });

  it("refuses clients that are not on the local network", async () => {
    const { response }: HarnessResult = await run(
      new Request("http://203.0.113.9:3000/api/health"),
      "203.0.113.9",
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ error: "Forbidden" });
  });

  it("allows in-process requests without a native socket", async () => {
    const { response }: HarnessResult = await run(new Request("http://localhost:3000/"), undefined);

    expect(response.status).toBe(200);
  });

  it("answers unmatched API paths with a JSON 404 instead of the page", async () => {
    const { response }: HarnessResult = await run(
      new Request("http://192.168.1.10:3000/api/nope"),
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toMatchObject({ error: "Not Found" });
  });

  it("keeps page fallthrough for non-API paths", async () => {
    const { response }: HarnessResult = await run(
      new Request("http://192.168.1.10:3000/some-page"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
  });

  it("rejects cross-origin state-changing API requests", async () => {
    const { response }: HarnessResult = await run(
      new Request("http://192.168.1.10:3000/api/nope", {
        method: "POST",
        headers: { origin: "http://evil.example" },
      }),
    );

    expect(response.status).toBe(403);
  });

  it("allows same-origin and Origin-less state-changing API requests", async () => {
    const sameOrigin: HarnessResult = await run(
      new Request("http://192.168.1.10:3000/api/nope", {
        method: "POST",
        headers: { origin: "http://192.168.1.10:3000" },
      }),
    );
    const noOrigin: HarnessResult = await run(
      new Request("http://192.168.1.10:3000/api/nope", { method: "POST" }),
    );

    // They pass the origin gate and end at the API 404.
    expect(sameOrigin.response.status).toBe(404);
    expect(noOrigin.response.status).toBe(404);
  });

  it("applies the origin check to the server-function endpoint", async () => {
    const crossOrigin: HarnessResult = await run(
      new Request("http://192.168.1.10:3000/_server?id=signIn-abc", {
        method: "POST",
        headers: { origin: "http://evil.example" },
      }),
    );
    const sameOrigin: HarnessResult = await run(
      new Request("http://192.168.1.10:3000/_server?id=signIn-abc", {
        method: "POST",
        headers: { origin: "http://192.168.1.10:3000" },
      }),
    );
    const noOrigin: HarnessResult = await run(
      new Request("http://192.168.1.10:3000/_server?id=signIn-abc", { method: "POST" }),
    );

    expect(crossOrigin.response.status).toBe(403);
    // The chain has no server-function dispatch in this harness, so the
    // synthetic page is the fallthrough for admitted calls.
    expect(sameOrigin.response.status).toBe(200);
    expect(noOrigin.response.status).toBe(200);
  });

  it("serves GraphQL operations and no GraphiQL HTML", async () => {
    const browserGet: HarnessResult = await run(
      new Request("http://192.168.1.10:3000/api/graphql", { headers: { accept: "text/html" } }),
    );
    const body: string = await browserGet.response.text();

    expect(browserGet.response.headers.get("content-type") ?? "").not.toContain("text/html");
    expect(body).not.toContain("GraphiQL");

    const post: HarnessResult = await run(
      new Request("http://192.168.1.10:3000/api/graphql", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://192.168.1.10:3000" },
        body: JSON.stringify({ query: "{ health { status service } }" }),
      }),
    );

    expect(post.response.status).toBe(200);
    await expect(post.response.json()).resolves.toMatchObject({
      data: { health: { status: "ok", service: "auris-dashboard" } },
    });
  });
});
