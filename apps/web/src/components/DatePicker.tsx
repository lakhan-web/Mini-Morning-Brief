'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { formatDateWithDay } from '@/lib/format';

interface Props {
  dates: string[]; // newest first
  selected: string;
}

/** Only offers dates that have data, so users cannot pick a non-trading day. */
export function DatePicker({ dates, selected }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const latest = dates[0];

  return (
    <label className="date-picker">
      <span>Brief date</span>
      <select
        value={selected}
        disabled={pending}
        onChange={(event) => {
          const date = event.target.value;
          startTransition(() => router.push(date === latest ? '/' : `/?date=${date}`));
        }}
      >
        {dates.map((date) => (
          <option key={date} value={date}>
            {formatDateWithDay(date)}{date === latest ? ' (latest)' : ''}
          </option>
        ))}
      </select>
    </label>
  );
}
