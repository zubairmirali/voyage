import type { FastifyInstance } from "fastify";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  createSession,
  registerUser,
  revokeSession,
  validateCredentials
} from "../services/auth";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().max(80).optional()
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

export async function registerAuthRoutes(app: FastifyInstance) {
  app.post<{ Body: z.infer<typeof registerSchema> }>("/auth/register", async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? "Invalid payload" });
    }

    try {
      const user = await registerUser(parsed.data);
      const session = await createSession(user.id);

      return {
        token: session.token,
        expiresAt: session.expiresAt,
        user: {
          id: user.id,
          email: user.email,
          name: user.name
        }
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return reply.code(409).send({ message: "Email already registered" });
      }

      request.log.error(error, "Failed to register user");
      return reply.code(500).send({ message: "Unable to register" });
    }
  });

  app.post<{ Body: z.infer<typeof loginSchema> }>("/auth/login", async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? "Invalid payload" });
    }

    const user = await validateCredentials(parsed.data);

    if (!user) {
      return reply.code(401).send({ message: "Invalid credentials" });
    }

    const session = await createSession(user.id);

    return {
      token: session.token,
      expiresAt: session.expiresAt,
      user: {
        id: user.id,
        email: user.email,
        name: user.name
      }
    };
  });

  app.post("/auth/logout", { preHandler: app.authenticate }, async (request, reply) => {
    if (request.sessionToken) {
      await revokeSession(request.sessionToken);
    }
    reply.code(204).send();
  });

  app.get("/auth/me", { preHandler: app.authenticate }, async (request) => {
    return { user: request.user };
  });
}
