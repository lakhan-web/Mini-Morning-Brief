const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });
const integer = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const dateLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const dateWithDay = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export const formatRupees = (value: number) => rupees.format(value);
export const formatVolume = (value: number) => integer.format(value);

/** "2026-12-17" -> "17 Dec 2026" (parsed as UTC so the day never shifts). */
export const formatDate = (iso: string) => dateLabel.format(new Date(`${iso}T00:00:00Z`));
export const formatDateWithDay = (iso: string) => dateWithDay.format(new Date(`${iso}T00:00:00Z`));

export function formatPct(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${Math.abs(value).toFixed(2)}%`;
}

export const formatRatio = (value: number | null) => (value === null ? '—' : `${value.toFixed(2)}×`);
