import axios from "axios";
import { env } from "@voyage/lib";
import type { FlightDeal, FlightSearchParams } from "./types";

interface SerpApiFlight {
  price?: string;
  trip_duration?: string;
  booking_link?: string;
  deep_link?: string;
  airlines?: string[];
  segments?: Array<{
    departure_airport?: { code?: string };
    arrival_airport?: { code?: string };
    departure_time?: string;
    arrival_time?: string;
    airline?: string;
  }>;
}

interface SerpApiResponse {
  best_flights?: SerpApiFlight[];
  other_flights?: SerpApiFlight[];
  search_parameters?: Record<string, unknown>;
}

function parsePrice(value?: string) {
  if (!value) return { amount: Number.POSITIVE_INFINITY, currency: "USD" };
  const amount = Number.parseFloat(value.replace(/[^0-9.]/g, ""));
  const currencyMatch = value.match(/[A-Z]{3}/);
  return {
    amount: Number.isFinite(amount) ? amount : Number.POSITIVE_INFINITY,
    currency: currencyMatch?.[0] ?? "USD"
  };
}

export async function searchSerpFlights(params: FlightSearchParams): Promise<FlightDeal[]> {
  if (!env.SERPAPI_API_KEY) {
    return [];
  }

  const query: Record<string, string | number | undefined> = {
    engine: "google_flights",
    api_key: env.SERPAPI_API_KEY,
    departure_id: params.origin,
    arrival_id: params.destination,
    outbound_date: params.departureDateFrom,
    currency: params.currency ?? "USD",
    hl: "en"
  };

  if (params.returnDateFrom) {
    query.return_date = params.returnDateFrom;
  }

  try {
    const { data } = await axios.get<SerpApiResponse>("https://serpapi.com/search.json", {
      params: query
    });

    const flights = [...(data.best_flights ?? []), ...(data.other_flights ?? [])];

    return flights.map<FlightDeal>((flight, index) => {
      const price = parsePrice(flight.price);
      const segments = (flight.segments ?? []).map((segment) => ({
        departureAirport: segment.departure_airport?.code ?? params.origin,
        departureTime: segment.departure_time ?? params.departureDateFrom,
        arrivalAirport: segment.arrival_airport?.code ?? params.destination,
        arrivalTime: segment.arrival_time ?? params.returnDateFrom ?? params.departureDateFrom,
        carrier: segment.airline
      }));

      const airlines = flight.airlines?.join(", ") ?? segments.map((seg) => seg.carrier).filter(Boolean).join(", ");

      return {
        id: `serpapi-${index}`,
        provider: "serpapi",
        summary: airlines ? `Operated by ${airlines}` : `${params.origin} → ${params.destination}`,
        price,
        bookingUrl: flight.booking_link ?? flight.deep_link,
        bookingInstructions: "Follow the Google Flights link to complete the booking with the listed provider.",
        segments,
        raw: flight
      };
    });
  } catch (error) {
    if (axios.isAxiosError(error)) {
      // Treat failures as no results so Kiwi results can still be returned.
      return [];
    }

    return [];
  }
}
