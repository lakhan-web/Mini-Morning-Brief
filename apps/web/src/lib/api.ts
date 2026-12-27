import 'server-only';
import type { ApiErrorBody, BriefResponse, Instrument, WatchlistItem } from './types';

const API_URL = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    });
  } catch {
    throw new ApiError(503, 'Cannot reach the API. Is it running?');
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(response.status, body?.message ?? `Request failed with status ${response.status}`);
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

export const api = {
  getBrief: (date?: string) => request<BriefResponse>(`/brief${date ? `?date=${encodeURIComponent(date)}` : ''}`),
  getTradingDates: () => request<string[]>('/brief/dates'),
  getInstruments: () => request<Instrument[]>('/instruments'),
  getWatchlist: () => request<WatchlistItem[]>('/watchlist'),
  addToWatchlist: (symbol: string) =>
    request<WatchlistItem>('/watchlist', { method: 'POST', body: JSON.stringify({ symbol }) }),
  removeFromWatchlist: (symbol: string) =>
    request<void>(`/watchlist/${encodeURIComponent(symbol)}`, { method: 'DELETE' }),
};
