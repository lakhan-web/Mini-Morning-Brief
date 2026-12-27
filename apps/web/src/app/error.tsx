'use client';

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="panel panel--error" role="alert">
      <h2>Something went wrong</h2>
      <p>The page failed to render. Please try again.</p>
      <button className="button" onClick={reset}>Try again</button>
    </div>
  );
}
