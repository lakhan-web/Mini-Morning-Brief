import Link from 'next/link';
import { BriefCard } from '@/components/BriefCard';
import { DatePicker } from '@/components/DatePicker';
import { ErrorPanel } from '@/components/ErrorPanel';
import { api, ApiError } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { BriefResponse } from '@/lib/types';

export const dynamic = 'force-dynamic';

interface Props {
  searchParams: Promise<{ date?: string | string[] }>;
}

export default async function BriefPage({ searchParams }: Props) {
  const { date: rawDate } = await searchParams;
  const date = typeof rawDate === 'string' ? rawDate : undefined;

  let brief: BriefResponse;
  let dates: string[];
  try {
    [brief, dates] = await Promise.all([api.getBrief(date), api.getTradingDates()]);
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Unexpected error while loading the brief.';
    return (
      <ErrorPanel
        title="Could not load the brief"
        message={message}
        action={date ? { href: '/', label: 'Show latest brief' } : undefined}
      />
    );
  }

  return (
    <>
      <section className="page-header">
        <div>
          <h1>Morning brief</h1>
          <p className="data-date">Data as of {formatDate(brief.date)}</p>
        </div>
        <DatePicker dates={dates} selected={brief.date} />
      </section>

      {brief.items.length === 0 ? (
        <div className="panel">
          <h2>Your watchlist is empty</h2>
          <p>Add a few stocks to see their facts and flags here.</p>
          <Link className="button" href="/watchlist">Manage watchlist</Link>
        </div>
      ) : (
        <>
          <Legend />
          <section className="cards">
            {brief.items.map((item) => <BriefCard key={item.symbol} brief={item} />)}
          </section>
        </>
      )}
    </>
  );
}

function Legend() {
  return (
    <p className="legend" aria-label="Flag levels">
      <span className="badge badge--critical"><span className="badge__dot" aria-hidden />Critical</span>
      <span className="badge badge--caution"><span className="badge__dot" aria-hidden />Caution</span>
      <span className="badge badge--info"><span className="badge__dot" aria-hidden />Info</span>
      <span className="legend__hint">Sorted by highest flag, then size of move</span>
    </p>
  );
}
