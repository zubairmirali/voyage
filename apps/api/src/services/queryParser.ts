import OpenAI from "openai";
import { env } from "@voyage/lib";
import type { ParsedFlightQuery } from "./types";

interface ParserResult {
  query: ParsedFlightQuery | null;
  reasoning: string;
}

const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });

export async function parseFlightQuery(message: string): Promise<ParserResult> {
  const response = await openai.responses.create({
    model: "gpt-4o-mini",
    temperature: 0.2,
    max_output_tokens: 600,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "flight_query",
        schema: {
          type: "object",
          properties: {
            reasoning: { type: "string" },
            query: {
              type: "object",
              properties: {
                origin: { type: "string", description: "IATA code or city name" },
                destination: { type: "string", description: "IATA code or city name" },
                departureDateFrom: { type: "string", description: "ISO date YYYY-MM-DD" },
                departureDateTo: { type: "string" },
                returnDateFrom: { type: "string" },
                returnDateTo: { type: "string" },
                passengers: { type: "integer", minimum: 1, default: 1 },
                currency: { type: "string" },
                budget: { type: "number" },
                notes: { type: "string" }
              },
              required: ["origin", "destination", "departureDateFrom"],
              additionalProperties: false
            }
          },
          required: ["reasoning"],
          additionalProperties: false
        }
      }
    },
    input: `Extract structured flight search details from the message below. Use ISO dates (YYYY-MM-DD). If a return trip is implied, provide returnDateFrom. If no budget provided, omit it.\nMessage: ${message}`
  });

  try {
    const output = response.output[0];
    if (output?.type === "json_schema") {
      const parsed = output.value as { reasoning: string; query?: ParsedFlightQuery };
      return {
        reasoning: parsed.reasoning,
        query: parsed.query ?? null
      };
    }
  } catch (error) {
    // fall through
  }

  return {
    reasoning: "Unable to interpret request.",
    query: null
  };
}
