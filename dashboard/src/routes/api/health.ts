import type { APIEvent } from "filesystem-routing/api";
import { prisma } from "../../server/db";
import { SERVICE_NAME } from "../../server/service";

/**
 * `GET /api/health` - service health for the dashboard.
 *
 * Answers 200 `{ status: "ok" }` when the database answers, and 503
 * `{ status: "degraded" }` when it does not. The failure itself is never
 * echoed to the caller.
 */
export async function GET(_event: APIEvent): Promise<Response> {
  const headers: HeadersInit = { "cache-control": "no-store" };

  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", service: SERVICE_NAME }, { headers });
  } catch {
    return Response.json({ status: "degraded", service: SERVICE_NAME }, { status: 503, headers });
  }
}
