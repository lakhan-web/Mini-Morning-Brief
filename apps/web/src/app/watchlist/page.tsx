import Link from 'next/link';
import { ErrorPanel } from '@/components/ErrorPanel';
import { api, ApiError } from '@/lib/api';
import { WatchlistManager } from './WatchlistManager';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Watchlist · Mini Morning Brief' };

export default async function WatchlistPage() {
  try {
    const [instruments, watchlist] = await Promise.all([api.getInstruments(), api.getWatchlist()]);
    return (
      <>
        <section className="page-header">
          <div>
            <h1>Watchlist</h1>
            <p className="data-date">
              {watchlist.length} of {instruments.length} stocks watched · <Link href="/">View brief →</Link>
            </p>
          </div>
        </section>
        {instruments.length === 0 ? (
          <div className="panel">
            <h2>No stocks available</h2>
            <p>Run the import job to load the sample data.</p>
          </div>
        ) : (
          <WatchlistManager instruments={instruments} watchlist={watchlist} />
        )}
      </>
    );
  } catch (error) {
    return (
      <ErrorPanel
        title="Could not load the watchlist"
        message={error instanceof ApiError ? error.message : 'Unexpected error.'}
      />
    );
  }
}
