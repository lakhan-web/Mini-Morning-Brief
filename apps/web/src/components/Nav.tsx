import Link from 'next/link';

export function Nav() {
  return (
    <header className="topbar">
      <div className="topbar__inner">
        <Link href="/" className="brand">Mini Morning Brief</Link>
        <nav className="topbar__nav" aria-label="Main">
          <Link href="/">Brief</Link>
          <Link href="/watchlist">Watchlist</Link>
        </nav>
      </div>
    </header>
  );
}
