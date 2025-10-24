export interface FlightSearchParams {
  origin: string;
  destination: string;
  departureDateFrom: string; // ISO YYYY-MM-DD
  departureDateTo?: string;
  returnDateFrom?: string;
  returnDateTo?: string;
  passengers: number;
  currency?: string;
  budget?: number;
}

export interface FlightDealSegment {
  departureAirport: string;
  departureTime: string;
  arrivalAirport: string;
  arrivalTime: string;
  carrier?: string;
}

export interface FlightDeal {
  id: string;
  provider: "kiwi" | "serpapi";
  summary: string;
  price: {
    amount: number;
    currency: string;
  };
  bookingUrl?: string;
  bookingInstructions?: string;
  segments: FlightDealSegment[];
  raw?: unknown;
}

export interface ParsedFlightQuery {
  origin: string;
  destination: string;
  departureDateFrom: string;
  departureDateTo?: string;
  returnDateFrom?: string;
  returnDateTo?: string;
  passengers: number;
  currency?: string;
  budget?: number;
  notes?: string;
}
