import type { FlightDeal, FlightSearchParams, ParsedFlightQuery } from "./types";
import { searchKiwiFlights } from "./kiwi";
import { searchSerpFlights } from "./serpapi";

function shouldFetchMore(deals: FlightDeal[], budget?: number) {
  if (deals.length === 0) return true;
  if (budget === undefined) return deals.length < 3;
  const cheapest = Math.min(...deals.map((deal) => deal.price.amount));
  return cheapest > budget && deals.length < 5;
}

function normaliseQuery(query: ParsedFlightQuery): FlightSearchParams {
  return {
    origin: query.origin,
    destination: query.destination,
    departureDateFrom: query.departureDateFrom,
    departureDateTo: query.departureDateTo,
    returnDateFrom: query.returnDateFrom,
    returnDateTo: query.returnDateTo,
    passengers: query.passengers ?? 1,
    currency: query.currency,
    budget: query.budget
  };
}

function dedupeDeals(deals: FlightDeal[]) {
  const seen = new Map<string, FlightDeal>();
  for (const deal of deals) {
    const key = `${deal.provider}-${deal.bookingUrl ?? deal.summary}-${deal.price.amount}-${deal.price.currency}`;
    if (!seen.has(key)) {
      seen.set(key, deal);
    }
  }
  return Array.from(seen.values());
}

export async function aggregateFlights(params: FlightSearchParams): Promise<FlightDeal[]> {
  const kiwiDeals = await searchKiwiFlights(params);
  let combined = [...kiwiDeals];

  if (shouldFetchMore(combined, params.budget)) {
    const serpDeals = await searchSerpFlights(params);
    combined = [...combined, ...serpDeals];
  }

  return dedupeDeals(combined).sort((a, b) => a.price.amount - b.price.amount);
}

export function buildSummary(deals: FlightDeal[], query: FlightSearchParams) {
  if (!deals.length) {
    return `No deals found for ${query.origin} → ${query.destination}`;
  }
  const cheapest = deals[0];
  return `Cheapest option from ${query.origin} to ${query.destination} starts at ${cheapest.price.amount} ${cheapest.price.currency} via ${cheapest.provider}.`;
}

export function mapParsedQueryToParams(query: ParsedFlightQuery): FlightSearchParams {
  return normaliseQuery(query);
}
