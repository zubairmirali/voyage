import type { FastifyReply, FastifyRequest } from "fastify";
import type { User } from "@voyage/database";

declare module "fastify" {
  interface FastifyInstance {
    authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void>;
  }

  interface FastifyRequest {
    user?: Pick<User, "id" | "email" | "name">;
    sessionToken?: string;
  }
}
