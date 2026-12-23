import type { GraphQLSchema } from "graphql";
import { prisma } from "../db";
import { SERVICE_NAME } from "../service";
import { builder } from "./builder";

/**
 * The dashboard GraphQL schema.
 *
 * Deliberately minimal read-only surface:
 * - `health`  service liveness/identity
 * - `viewer`  the signed-in administrator (or null), safe fields only
 * - `users`   administrator-only account list, safe fields only
 *
 * Password hashes and session token hashes are never exposed. There are no
 * mutations: the UI uses server functions, and adding write operations to a
 * second public API would need its own authorization design.
 */

interface HealthShape {
  readonly status: string;
  readonly service: string;
}

const HealthType = builder.objectRef<HealthShape>("Health").implement({
  description: "Service identity and liveness.",
  fields: (t) => ({
    status: t.exposeString("status"),
    service: t.exposeString("service"),
  }),
});

// Registers the GraphQL `User` type from the Prisma model. Only the safe
// fields are exposed; passwordHash and sessions stay unexposed.
builder.prismaObject("User", {
  description: "A dashboard operator account.",
  fields: (t) => ({
    id: t.exposeID("id"),
    email: t.exposeString("email"),
    displayName: t.exposeString("displayName"),
    role: t.string({ resolve: (user) => user.role }),
  }),
});

builder.queryType({
  fields: (t) => ({
    health: t.field({
      type: HealthType,
      description: "Service identity and liveness.",
      resolve: () => ({ status: "ok", service: SERVICE_NAME }),
    }),
    viewer: t.prismaField({
      type: "User",
      nullable: true,
      description: "The signed-in administrator, or null when signed out.",
      resolve: async (query, _root, _args, ctx) => {
        const currentUser = ctx.currentUser;

        if (!currentUser) {
          return null;
        }

        return prisma.user.findUnique({ ...query, where: { id: currentUser.id } });
      },
    }),
    users: t.prismaField({
      type: ["User"],
      nullable: true,
      description: "All operator accounts. Administrator only; null otherwise.",
      resolve: async (query, _root, _args, ctx) => {
        if (ctx.currentUser?.role !== "ADMIN") {
          return null;
        }

        return prisma.user.findMany({ ...query, orderBy: { email: "asc" } });
      },
    }),
  }),
});

export const schema: GraphQLSchema = builder.toSchema();
