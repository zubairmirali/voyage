import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4100";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json"
  }
});

export function setAuthToken(token?: string) {
  if (token) {
    apiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete apiClient.defaults.headers.common.Authorization;
  }
}

export interface FlightSegment {
  departureAirport: string;
  departureTime: string;
  arrivalAirport: string;
  arrivalTime: string;
  carrier?: string;
}

export interface FlightOption {
  id: string;
  provider: string;
  summary: string;
  price: {
    total: number;
    currency: string;
  };
  bookingUrl?: string;
  bookingInstructions?: string;
  segments: FlightSegment[];
}

export interface RedditInsight {
  id: string;
  subreddit: string;
  title: string;
  url: string;
  summary: string;
  score: number;
  postedAt: string;
}

export interface FlightSearchResponse {
  query: Record<string, unknown>;
  summary: string;
  options: FlightOption[];
  insights: RedditInsight[];
  sources: Record<string, number>;
}

export interface ChatFlightResponse {
  reasoning: string;
  query: Record<string, unknown>;
  summary: string;
  options: FlightOption[];
  insights: RedditInsight[];
  sources: Record<string, number>;
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: {
    id: string;
    email: string;
    name?: string | null;
  };
}

export interface HistoryItem {
  id: string;
  type: string;
  query: unknown;
  results: unknown;
  redditTips?: unknown;
  createdAt: string;
}

export async function searchFlights(payload: {
  origin: string;
  destination: string;
  departureDateFrom: string;
  departureDateTo?: string;
  returnDateFrom?: string;
  returnDateTo?: string;
  passengers?: number;
  currency?: string;
  budget?: number;
}): Promise<FlightSearchResponse> {
  try {
    const { data } = await apiClient.post<FlightSearchResponse>('/search/flights', payload);
    return data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const message =
        typeof error.response?.data === 'object' && error.response?.data !== null
          ? (error.response.data as { message?: string }).message
          : undefined;
      throw new Error(message ?? 'Trip search failed. Please try again.');
    }

    throw error;
  }
}

export async function chatFlights(message: string): Promise<ChatFlightResponse> {
  try {
    const { data } = await apiClient.post<ChatFlightResponse>('/chat/flights', { message });
    return data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const messageText =
        typeof error.response?.data === 'object' && error.response?.data !== null
          ? (error.response.data as { message?: string }).message
          : undefined;
      throw new Error(messageText ?? 'Trip search failed. Please try again.');
    }

    throw error;
  }
}

export async function registerAccount(payload: { email: string; password: string; name?: string }) {
  const { data } = await apiClient.post<AuthResponse>('/auth/register', payload);
  return data;
}

export async function loginAccount(payload: { email: string; password: string }) {
  const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
  return data;
}

export async function logoutAccount() {
  await apiClient.post('/auth/logout');
}

export async function fetchCurrentUser() {
  const { data } = await apiClient.get<{ user: { id: string; email: string; name?: string | null } }>('/auth/me');
  return data.user;
}

export async function fetchHistory(type: 'FLIGHT' = 'FLIGHT') {
  const { data } = await apiClient.get<{ items: HistoryItem[] }>('/history', {
    params: { type }
  });
  return data.items;
}
