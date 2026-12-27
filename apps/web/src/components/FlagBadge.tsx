import type { Flag } from '@/lib/types';

export function FlagBadge({ flag }: { flag: Flag }) {
  return (
    <span className={`badge badge--${flag.level}`} title={`${flag.level} flag`}>
      <span className="badge__dot" aria-hidden />
      {flag.label}
    </span>
  );
}
