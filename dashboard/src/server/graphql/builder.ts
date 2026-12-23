import SchemaBuilder from "@pothos/core";
import PrismaPlugin from "@pothos/plugin-prisma";
import type PrismaTypes from "../../generated/pothos-types";
import { getDatamodel } from "../../generated/pothos-types";
import type { CurrentUser } from "../../lib/contracts";
import { prisma } from "../db";

/**
 * Pothos schema builder for the dashboard's GraphQL API.
 *
 * Context is per request: the current user is resolved from the session
 * cookie by the Yoga context (see `yoga.ts`), never from client arguments.
 */
export type GraphQLContext = {
  readonly currentUser: CurrentUser | null;
};

// Explicit type arguments carry the schema types; the instance type follows
// from the generic constructor (as with `new Map<K, V>()`).
export const builder = new SchemaBuilder<{
  PrismaTypes: PrismaTypes;
  Context: GraphQLContext;
}>({
  plugins: [PrismaPlugin],
  prisma: {
    client: prisma,
    // Table/relation metadata for query planning (Prisma 7 no longer exposes
    // it on the client at runtime).
    dmmf: getDatamodel(),
    exposeDescriptions: false,
    onUnusedQuery: process.env.NODE_ENV === "production" ? null : "warn",
  },
});
