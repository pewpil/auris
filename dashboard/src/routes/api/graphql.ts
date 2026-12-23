import type { APIEvent } from "filesystem-routing/api";
import { yoga } from "../../server/graphql/yoga";

/**
 * `GET /api/graphql` - GraphiQL in the browser, GraphQL over query params.
 * `POST /api/graphql` - GraphQL operations.
 *
 * Yoga handles the whole HTTP contract (parsing, execution, status codes,
 * GraphiQL); the middleware chain in `src/middleware.ts` enforces the
 * local-network-only rule and the Origin/Host check for POSTs.
 */
export async function GET(event: APIEvent): Promise<Response> {
  return yoga.handleRequest(event.request, {});
}

export async function POST(event: APIEvent): Promise<Response> {
  return yoga.handleRequest(event.request, {});
}
