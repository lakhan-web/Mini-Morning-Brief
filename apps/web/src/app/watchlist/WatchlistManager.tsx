'use client';

import { useState, useTransition } from 'react';
import type { Instrument, WatchlistItem } from '@/lib/types';
import { addToWatchlist, removeFromWatchlist, type ActionResult } from './actions';

interface Props {
  instruments: Instrument[];
  watchlist: WatchlistItem[];
}

export function WatchlistManager({ instruments, watchlist }: Props) {
  const [pendingSymbol, setPendingSymbol] = useState<string | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [, startTransition] = useTransition();
  const watched = new Set(watchlist.map((w) => w.symbol));

  const run = (symbol: string, action: (s: string) => Promise<ActionResult>) => {
    setPendingSymbol(symbol);
    setResult(null);
    startTransition(async () => {
      setResult(await action(symbol));
      setPendingSymbol(null);
    });
  };

  return (
    <>
      <p className="status" role="status" aria-live="polite">
        {result && <span className={result.ok ? 'status--ok' : 'status--error'}>{result.message}</span>}
      </p>

      <ul className="instrument-list">
        {instruments.map((instrument) => {
          const isWatched = watched.has(instrument.symbol);
          const isPending = pendingSymbol === instrument.symbol;
          return (
            <li key={instrument.symbol} className={`instrument ${isWatched ? 'instrument--watched' : ''}`}>
              <div className="instrument__info">
                <strong>{instrument.symbol}</strong>
                <span>{instrument.name}</span>
                <span className="instrument__sector">{instrument.sector} · {instrument.tradingDays} trading days</span>
              </div>
              <button
                type="button"
                className={`button ${isWatched ? 'button--secondary' : ''}`}
                disabled={pendingSymbol !== null}
                aria-label={`${isWatched ? 'Remove' : 'Add'} ${instrument.symbol}`}
                onClick={() => run(instrument.symbol, isWatched ? removeFromWatchlist : addToWatchlist)}
              >
                {isPending ? '…' : isWatched ? 'Remove' : 'Add'}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
