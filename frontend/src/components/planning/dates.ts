export type PeriodKind = 'today' | 'week' | 'month' | 'year' | 'custom';
export type DateRange = { from: string; to: string };

const dayMs = 86_400_000;
const montevideo = new Intl.DateTimeFormat('es-UY', {
  timeZone: 'America/Montevideo', year: 'numeric', month: '2-digit', day: '2-digit',
});
const shortDate = new Intl.DateTimeFormat('es-UY', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });
const dayName = new Intl.DateTimeFormat('es-UY', { timeZone: 'UTC', weekday: 'long', day: 'numeric' });
const monthName = new Intl.DateTimeFormat('es-UY', { timeZone: 'UTC', month: 'long' });

export function todayInMontevideo(now = new Date()): string {
  const parts = montevideo.formatToParts(now);
  return ['year', 'month', 'day'].map((name) => parts.find(({ type }) => type === name)?.value).join('-');
}

function utcDate(day: string) {
  // Calendar dates use UTC for arithmetic and display so their day never shifts
  // to the viewer's time zone. Only "today" is derived from a real instant.
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date));
}

const iso = (day: Date) => day.toISOString().slice(0, 10);
export const shiftDay = (day: string, by: number) => iso(new Date(utcDate(day).getTime() + by * dayMs));
export const weekdayIndex = (day: string) => (utcDate(day).getUTCDay() + 6) % 7;
export const formatPlanningDate = (date: string) => shortDate.format(utcDate(date));
export const formatPlanningDay = (date: string) => dayName.format(utcDate(date));
export const formatPlanningMonth = (date: string) => monthName.format(utcDate(date));

export function validPlanningDate(value: string | null): value is string {
  if (!value || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) || value > '9998-12-31') return false;
  const day = utcDate(value);
  return Number.isFinite(day.getTime()) && iso(day) === value;
}

export function validPlanningRange({ from, to }: DateRange) {
  return validPlanningDate(from) && validPlanningDate(to)
    && from <= to && (utcDate(to).getTime() - utcDate(from).getTime()) / dayMs < 366;
}

export function periodRange(kind: PeriodKind, anchor: string): DateRange {
  if (kind === 'week') {
    const from = shiftDay(anchor, -weekdayIndex(anchor));
    return { from, to: shiftDay(from, 6) };
  }
  if (kind === 'month') {
    const date = utcDate(anchor);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    return { from: iso(new Date(Date.UTC(year, month, 1))), to: iso(new Date(Date.UTC(year, month + 1, 0))) };
  }
  if (kind === 'year') {
    const year = anchor.slice(0, 4);
    return { from: year + '-01-01', to: year + '-12-31' };
  }
  return { from: anchor, to: anchor };
}

export function adjacentRange(kind: PeriodKind, range: DateRange, step: -1 | 1): DateRange {
  if (kind === 'custom') {
    const days = (utcDate(range.to).getTime() - utcDate(range.from).getTime()) / dayMs + 1;
    return { from: shiftDay(range.from, step * days), to: shiftDay(range.to, step * days) };
  }
  if (kind === 'month' || kind === 'year') {
    const date = utcDate(range.from);
    const offset = step * (kind === 'year' ? 12 : 1);
    return periodRange(kind, iso(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1))));
  }
  return periodRange(kind, shiftDay(range.from, step * (kind === 'week' ? 7 : 1)));
}

export function formatRange({ from, to }: DateRange) {
  return from === to ? formatPlanningDate(from) : formatPlanningDate(from) + ' al ' + formatPlanningDate(to);
}
