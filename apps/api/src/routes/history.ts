import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { getSearchHistory } from "../services/history";
import { SearchType } from "@voyage/database";

const querySchema = z.object({
  type: z.nativeEnum(SearchType).optional()
});

export async function registerHistoryRoutes(app: FastifyInstance) {
  app.get("/history", { preHandler: app.authenticate }, async (request, reply) => {
    const parsed = querySchema.safeParse(request.query);

    if (!parsed.success) {
      return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? "Invalid query" });
    }

    const items = await getSearchHistory(request.user!.id, parsed.data.type);

    return { items };
  });
}
