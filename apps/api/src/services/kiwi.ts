import axios from "axios";
import { env } from "@voyage/lib";
import type { FlightDeal, FlightSearchParams } from "./types";

interface TequilaResponse {
  data: Array<{
    id: string;
    price: number;
    deep_link?: string;
    booking_token?: string;
    flyFrom: string;
    flyTo: string;
    cityFrom: string;
    cityTo: string;
    routes?: string[][];
    route: Array<{
      airline: string;
      flight_no: number;
      local_departure: string;
      local_arrival: string;
      flyFrom: string;
      flyTo: string;
    }>;
    duration: {
      total: number;
    };
    currency?: string;
  }>;
  currency: string;
}

function toKiwiDate(date: string) {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

export async function searchKiwiFlights(params: FlightSearchParams): Promise<FlightDeal[]> {
  const headers = {
    apikey: env.KIWI_API_KEY
  };

  const dateFrom = toKiwiDate(params.departureDateFrom);
  const dateTo = toKiwiDate(params.departureDateTo ?? params.departureDateFrom);

  const query: Record<string, string | number | undefined> = {
    fly_from: params.origin,
    fly_to: params.destination,
    date_from: dateFrom,
    date_to: dateTo,
    sort: "price",
    limit: 10,
    curr: params.currency ?? "USD",
    adults: params.passengers,
    flight_type: params.returnDateFrom ? "round" : "oneway"
  };

  if (params.returnDateFrom) {
    query.return_from = toKiwiDate(params.returnDateFrom);
    query.return_to = toKiwiDate(params.returnDateTo ?? params.returnDateFrom);
  }

  try {
    const { data } = await axios.get<TequilaResponse>("https://api.tequila.kiwi.com/v2/search", {
      headers,
      params: query
    });

    const currency = data.currency ?? params.currency ?? "USD";

    return (data.data ?? []).map<FlightDeal>((deal, index) => ({
      id: deal.id ?? `kiwi-${index}`,
      provider: "kiwi",
      summary: `${deal.cityFrom} → ${deal.cityTo}`,
      price: {
        amount: deal.price,
        currency
      },
      bookingUrl: deal.deep_link,
      bookingInstructions: deal.booking_token
        ? "Book via Kiwi using the provided link to lock the fare."
        : undefined,
      segments: deal.route?.map((segment) => ({
        departureAirport: segment.flyFrom,
        departureTime: segment.local_departure,
        arrivalAirport: segment.flyTo,
        arrivalTime: segment.local_arrival,
        carrier: `${segment.airline}${segment.flight_no}`
      })) ?? [],
      raw: deal
    }));
  } catch (error) {
    if (axios.isAxiosError(error)) {
      throw new Error(`Kiwi search failed${error.response?.status ? ` (status ${error.response.status})` : ""}`);
    }

    throw error;
  }
}
