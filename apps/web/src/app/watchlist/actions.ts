'use server';

import { revalidatePath } from 'next/cache';
import { api, ApiError } from '@/lib/api';

export type ActionResult = { ok: true; message: string } | { ok: false; message: string };

function toResult(error: unknown): ActionResult {
  return { ok: false, message: error instanceof ApiError ? error.message : 'Unexpected error. Please try again.' };
}

export async function addToWatchlist(symbol: string): Promise<ActionResult> {
  try {
    const item = await api.addToWatchlist(symbol);
    revalidatePath('/watchlist');
    revalidatePath('/');
    return { ok: true, message: `Added ${item.symbol}` };
  } catch (error) {
    return toResult(error);
  }
}

export async function removeFromWatchlist(symbol: string): Promise<ActionResult> {
  try {
    await api.removeFromWatchlist(symbol);
    revalidatePath('/watchlist');
    revalidatePath('/');
    return { ok: true, message: `Removed ${symbol}` };
  } catch (error) {
    return toResult(error);
  }
}
