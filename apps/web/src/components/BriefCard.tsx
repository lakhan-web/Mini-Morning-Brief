import type { StockBrief, StockFacts } from '@/lib/types';
import { formatPct, formatRatio, formatRupees, formatVolume } from '@/lib/format';
import { FlagBadge } from './FlagBadge';

function Fact({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <div className="fact">
      <dt>{label}</dt>
      <dd className={tone ? `tone-${tone}` : undefined}>{value}</dd>
    </div>
  );
}

function FactsGrid({ facts }: { facts: StockFacts }) {
  const tone = facts.dayChangePct > 0 ? 'up' : facts.dayChangePct < 0 ? 'down' : undefined;
  return (
    <dl className="facts">
      <Fact label="Close" value={formatRupees(facts.close)} />
      <Fact label="Day change" value={formatPct(facts.dayChangePct)} tone={tone} />
      <Fact label="Volume ratio" value={formatRatio(facts.volumeRatio)} />
      <Fact label="Volume" value={formatVolume(facts.volume)} />
      <Fact label="20-day high" value={formatRupees(facts.high20)} />
      <Fact label="20-day low" value={formatRupees(facts.low20)} />
    </dl>
  );
}

export function BriefCard({ brief }: { brief: StockBrief }) {
  const level = brief.highestLevel ?? 'none';
  return (
    <article className={`card card--${level}`} aria-labelledby={`card-${brief.symbol}`}>
      <header className="card__header">
        <div>
          <h2 id={`card-${brief.symbol}`} className="card__symbol">{brief.symbol}</h2>
          <p className="card__meta">{brief.name} · {brief.sector}</p>
        </div>
        {brief.status === 'ok' && (
          <span className={`card__change tone-${brief.facts.dayChangePct >= 0 ? 'up' : 'down'}`}>
            {formatPct(brief.facts.dayChangePct)}
          </span>
        )}
      </header>

      {brief.flags.length > 0 && (
        <div className="card__flags" aria-label="Flags">
          {brief.flags.map((flag) => <FlagBadge key={flag.code} flag={flag} />)}
        </div>
      )}

      {brief.status === 'ok' && <FactsGrid facts={brief.facts} />}

      {brief.status === 'insufficient_history' && (
        <>
          <p className="notice">{brief.message}</p>
          <dl className="facts">
            <Fact label="Close" value={formatRupees(brief.close)} />
            <Fact label="Trading days" value={`${brief.tradingDays} of 21`} />
          </dl>
        </>
      )}

      {brief.status === 'no_data' && <p className="notice">{brief.message}</p>}

      <p className="card__sentence">{brief.sentence}</p>
    </article>
  );
}
