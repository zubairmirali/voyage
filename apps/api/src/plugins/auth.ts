import { createHash } from "node:crypto";
import fp from "fastify-plugin";
import { prisma } from "@voyage/database";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export default fp(async (app) => {
  app.decorate("authenticate", async (request, reply) => {
    const header = request.headers.authorization;

    if (!header || !header.startsWith("Bearer ")) {
      reply.code(401).send({ message: "Missing or invalid authorization header" });
      return;
    }

    const token = header.substring(7).trim();

    if (!token) {
      reply.code(401).send({ message: "Missing token" });
      return;
    }

    const session = await prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true }
    });

    if (!session || session.expiresAt <= new Date()) {
      reply.code(401).send({ message: "Session expired" });
      return;
    }

    request.user = {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name ?? undefined
    };
    request.sessionToken = token;
  });
});
