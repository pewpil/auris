import type { StartMiddleware, StartRequestEvent } from "@solidjs/vite-plugin";
import { createAPIHandler } from "filesystem-routing/api";
import routes from "virtual:file-routes";
import { isLocalNetworkAddress } from "./server/network";

/**
 * The dashboard's middleware chain (wired as `start.middleware` in
 * vite.config.ts). It fronts every request the plugin dispatches: pages,
 * server functions, and API routes; nothing reaches the wire until the
 * outermost middleware returns.
 *
 * Order matters:
 * 1. `localNetworkOnly`     - refuse clients that are not on the local network.
 * 2. `securityHeaders`      - nonce the render and add the response headers.
 * 3. `sameOriginForWrites`  - Origin/Host check for state-changing API and
 *                             server-function calls.
 * 4. `apiHandler`           - dispatch `src/routes/api/**` handlers.
 * 5. `apiNotFound`          - JSON 404 for unmatched `/api` requests.
 * 6. (next)                 - pages and the server-function endpoint.
 *
 * Local-network-only enforcement reads the real TCP peer address from the
 * Node request (`nativeEvent.socket.remoteAddress`), which the plugin passes
 * under `vite dev`, `vite preview`, and the emitted `dist/server/node.js`.
 * `X-Forwarded-For` is never read: a client controls it. In-process requests
 * (unit/integration tests, non-Node hosts) carry no socket and are allowed;
 * network isolation is the host's job there.
 */

const STATE_CHANGING_METHODS: ReadonlySet<string> = new Set<string>([
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
]);

const PERMISSIONS_POLICY: string =
  "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), magnetometer=(), accelerometer=(), gyroscope=()";

/** What the host request object lets us know about the client address. */
interface RemoteAddressInfo {
  /** Whether a Node-style socket was present to inspect. */
  readonly inspectable: boolean;
  /** The TCP peer address, when one was readable. */
  readonly address: string | undefined;
}

function readRemoteAddress(event: StartRequestEvent): RemoteAddressInfo {
  const nativeEvent: unknown = event.nativeEvent;

  if (nativeEvent === null || typeof nativeEvent !== "object" || !("socket" in nativeEvent)) {
    return { inspectable: false, address: undefined };
  }

  const socket: unknown = (nativeEvent as { socket?: unknown }).socket;

  if (socket === null || typeof socket !== "object") {
    return { inspectable: false, address: undefined };
  }

  const remoteAddress: unknown = (socket as { remoteAddress?: unknown }).remoteAddress;

  return {
    inspectable: true,
    address: typeof remoteAddress === "string" ? remoteAddress : undefined,
  };
}

function safePathname(request: Request): string {
  try {
    return new URL(request.url).pathname;
  } catch {
    return "/";
  }
}

function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

/** The server-function endpoint (its calls carry the function id after it). */
function isServerFunctionPath(pathname: string): boolean {
  return pathname === "/_server" || pathname.startsWith("/_server/");
}

function forbidden(request: Request, message: string): Response {
  const headers: HeadersInit = { "cache-control": "no-store" };

  if (isApiPath(safePathname(request)) || isServerFunctionPath(safePathname(request))) {
    return Response.json({ error: "Forbidden", message }, { status: 403, headers });
  }

  return new Response(`Forbidden: ${message}`, {
    status: 403,
    headers: { ...headers, "content-type": "text/plain; charset=utf-8" },
  });
}

const localNetworkOnly: StartMiddleware = (event, next) => {
  const remote: RemoteAddressInfo = readRemoteAddress(event);

  // Not inspectable: an in-process call or a host that does not expose the
  // peer. The deployment contract (README) puts network isolation there.
  if (!remote.inspectable) {
    return next();
  }

  if (remote.address === undefined || !isLocalNetworkAddress(remote.address)) {
    return forbidden(
      event.request,
      "the dashboard is only reachable from the local network.",
    );
  }

  return next();
};

function buildContentSecurityPolicy(nonce: string): string {
  // Vite's dev client opens an HMR WebSocket; production has none. This is the
  // BUILD VARIANT (`import.meta.env.PROD`, statically replaced by Vite in the
  // server build too), not NODE_ENV, which the deployed server may not set.
  const connectSrc: string = import.meta.env.PROD
    ? "connect-src 'self'"
    : "connect-src 'self' ws: wss:";

  return [
    "default-src 'self'",
    // The render emits its inline hydration/swap scripts with the request
    // nonce; 'strict-dynamic' lets those scripts load the module graph.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    // Vite injects styles at runtime in dev, and CSS Modules are plain
    // stylesheets; styles are not nonced on purpose.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    connectSrc,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

function applySecurityHeaders(headers: Headers): void {
  headers.set("x-content-type-options", "nosniff");
  headers.set("x-frame-options", "DENY");
  headers.set("referrer-policy", "same-origin");
  headers.set("permissions-policy", PERMISSIONS_POLICY);
  headers.set("cross-origin-opener-policy", "same-origin");
  headers.set("cross-origin-resource-policy", "same-origin");

  // Pages and API answers can carry authenticated content; never let a
  // browser cache them. A response that already declared a cache policy
  // (server functions set their own) keeps it.
  if (!headers.has("cache-control")) {
    headers.set("cache-control", "no-store");
  }
}

const securityHeaders: StartMiddleware = async (event, next) => {
  const nonce: string = crypto.randomUUID();

  // Nonce the render (scripts only; styles keep 'unsafe-inline').
  event.nonce = { script: nonce, style: false };

  const response: Response = await next();
  applySecurityHeaders(response.headers);
  response.headers.set("content-security-policy", buildContentSecurityPolicy(nonce));
  return response;
};

const sameOriginForWrites: StartMiddleware = (event, next) => {
  const pathname: string = safePathname(event.request);

  if (
    (!isApiPath(pathname) && !isServerFunctionPath(pathname)) ||
    !STATE_CHANGING_METHODS.has(event.request.method.toUpperCase())
  ) {
    return next();
  }

  const origin: string | null = event.request.headers.get("origin");

  // Non-browser clients on the LAN send no Origin; they carry no ambient
  // browser credentials, so they are allowed (documented in the report).
  if (origin === null) {
    return next();
  }

  if (origin.length === 0 || origin === "null") {
    return forbidden(event.request, "cross-origin request rejected.");
  }

  let originHost: string;

  try {
    originHost = new URL(origin).host;
  } catch {
    return forbidden(event.request, "cross-origin request rejected.");
  }

  // Host comparison only: a TLS-terminating proxy may rewrite the scheme.
  if (originHost !== new URL(event.request.url).host) {
    return forbidden(event.request, "cross-origin request rejected.");
  }

  return next();
};

const apiHandler: StartMiddleware = createAPIHandler(routes);

/**
 * Terminal 404 for `/api` requests no route handler answered, so an unknown
 * API path never falls through to the HTML page render. Pages do not live
 * under `/api`, so consuming the request here is safe.
 */
const apiNotFound: StartMiddleware = (event, next) => {
  const pathname: string = safePathname(event.request);

  if (!isApiPath(pathname)) {
    return next();
  }

  return Response.json(
    { error: "Not Found", message: `No API route for ${event.request.method} ${pathname}.` },
    { status: 404, headers: { "cache-control": "no-store" } },
  );
};

const middlewares: StartMiddleware[] = [
  localNetworkOnly,
  securityHeaders,
  sameOriginForWrites,
  apiHandler,
  apiNotFound,
];

export default middlewares;
