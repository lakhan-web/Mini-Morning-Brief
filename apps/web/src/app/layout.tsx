import type { Metadata, Viewport } from 'next';
import { Nav } from '@/components/Nav';
import './globals.css';

export const metadata: Metadata = {
  title: 'Mini Morning Brief',
  description: 'Fact-only pre-market brief for the stocks on your watchlist.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Nav />
        <main className="container">{children}</main>
        <footer className="footer container">
          Facts and flags are calculated from end-of-day data. This brief is not investment advice.
        </footer>
      </body>
    </html>
  );
}
