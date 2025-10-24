import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { fetchRedditInsights } from "../services/insights";
import { saveSearchHistory } from "../services/history";
import { SearchType } from "@voyage/database";
import { aggregateFlights, buildSummary, mapParsedQueryToParams } from "../services/aggregator";
import { parseFlightQuery } from "../services/queryParser";
import type { FlightDeal } from "../services/types";

const structuredFlightSchema = z.object({
  origin: z.string().min(3),
  destination: z.string().min(3),
  departureDateFrom: z.string(),
  departureDateTo: z.string().optional(),
  returnDateFrom: z.string().optional(),
  returnDateTo: z.string().optional(),
  passengers: z.number().int().min(1).max(9).default(1),
  currency: z.string().length(3).optional(),
  budget: z.number().optional()
});

const chatSchema = z.object({
  message: z.string().min(6)
});

function toResponse(deal: FlightDeal) {
  return {
    id: deal.id,
    provider: deal.provider,
    summary: deal.summary,
    price: {
      total: deal.price.amount,
      currency: deal.price.currency
    },
    bookingUrl: deal.bookingUrl,
    bookingInstructions: deal.bookingInstructions,
    segments: deal.segments
  };
}

function countProviders(deals: FlightDeal[]) {
  return deals.reduce<Record<string, number>>((acc, deal) => {
    acc[deal.provider] = (acc[deal.provider] ?? 0) + 1;
    return acc;
  }, {});
}

export async function registerSearchRoutes(app: FastifyInstance) {
  app.post("/search/flights", async (request) => {
    const parsed = structuredFlightSchema.safeParse(request.body);

    if (!parsed.success) {
      throw app.httpErrors.badRequest(parsed.error.issues[0]?.message ?? "Invalid payload");
    }

    const params = parsed.data;
    const deals = await aggregateFlights(params);
    const insights = await fetchRedditInsights({
      keywords: [params.origin, params.destination]
    });

    if (request.user) {
      await saveSearchHistory({
        userId: request.user.id,
        type: SearchType.FLIGHT,
        query: params,
        results: deals.slice(0, 5),
        insights
      });
    }

    return {
      query: params,
      summary: buildSummary(deals, params),
      options: deals.slice(0, 10).map(toResponse),
      insights,
      sources: countProviders(deals)
    };
  });

  app.post("/chat/flights", async (request) => {
    const parsed = chatSchema.safeParse(request.body);
    if (!parsed.success) {
      throw app.httpErrors.badRequest("Message is required");
    }

    const { message } = parsed.data;
    const interpretation = await parseFlightQuery(message);

    if (!interpretation.query) {
      throw app.httpErrors.badRequest("I couldn\'t understand that request. Try rephrasing with cities and dates.");
    }

    const params = mapParsedQueryToParams(interpretation.query);
    const deals = await aggregateFlights(params);
    const insights = await fetchRedditInsights({
      keywords: [params.origin, params.destination]
    });

    if (request.user) {
      await saveSearchHistory({
        userId: request.user.id,
        type: SearchType.FLIGHT,
        query: params,
        results: deals.slice(0, 5),
        insights
      });
    }

    return {
      reasoning: interpretation.reasoning,
      query: interpretation.query,
      summary: buildSummary(deals, params),
      options: deals.slice(0, 5).map(toResponse),
      insights,
      sources: countProviders(deals)
    };
  });
}
