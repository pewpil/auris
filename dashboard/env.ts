import { z } from 'zod';

// Typed env schema, probed by @solidjs/vite-plugin from the project root.
// Plain objects of Standard Schema validators (Zod 4 implements Standard
// Schema).
//
// `server` vars come through `virtual:solid-env/server` (server modules only;
// importing it from client code fails the build) and are read from
// process.env at BOOT, validated then: secrets rotate without a rebuild and
// never appear in build artifacts. `client` vars must carry the public
// VITE_ prefix and come through `virtual:solid-env/client` as validated values
// baked into the bundle. Generated types land in solid-env.d.ts.
export default {
  server: {
    // PostgreSQL 18 (see compose.yaml). No default: every deployment sets it.
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    // Signs the session cookie. Generate one: `openssl rand -base64 32`.
    SESSION_SECRET: z.string().min(32),
    // 0.0.0.0 keeps the dashboard reachable from other machines on the local
    // network. Set 127.0.0.1 to restrict it to this machine. Never expose the
    // port to the internet (no router port forwarding, no tunnels).
    HOST: z.string().min(1).default('0.0.0.0'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  },
  client: {
    VITE_APP_NAME: z.string().min(1).default('Auris Dashboard'),
  },
};
