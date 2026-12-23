import { createYoga } from "graphql-yoga";
import type { YogaServerInstance } from "graphql-yoga";
import type { GraphQLContext } from "./builder";
import { schema } from "./schema";
import { readSessionFromRequest } from "../auth/session";

/**
 * GraphQL Yoga instance mounted at `/api/graphql`.
 *
 * - No CORS is configured (`cors: false`): the API is same-origin only, and a
 *   wildcard would be wrong on a LAN service anyway.
 * - GraphiQL is disabled: its HTML pulls assets from the public internet,
 *   which a local-network-only dashboard must not do. Operations go over
 *   POST (or GET with a `query` parameter) instead.
 * - Context resolves the current user from the session cookie; a database
 *   failure degrades to an anonymous context rather than failing the request.
 */
export const yoga: YogaServerInstance<
  Record<string, never>,
  GraphQLContext
> = createYoga<Record<string, never>, GraphQLContext>({
  schema,
  graphqlEndpoint: "/api/graphql",
  graphiql: false,
  landingPage: false,
  logging: false,
  cors: false,
  context: async ({ request }: { request: Request }): Promise<GraphQLContext> => {
    const lookup = await readSessionFromRequest(request);

    return {
      currentUser: lookup.status === "authenticated" ? lookup.user : null,
    };
  },
});
