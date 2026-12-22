/** Ein Kalendertag als "JJJJ-MM-TT". Gerechnet wird in UTC, damit die Zeitumstellung nichts verschiebt. */
export type Day = string;

const MS = 86_400_000;
const parse = (d: Day) => Date.parse(`${d}T00:00:00Z`);

export const iso = (y: number, m: number, d: number): Day =>
  new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
export const addDays = (d: Day, n: number): Day =>
  new Date(parse(d) + n * MS).toISOString().slice(0, 10);
/** Anzahl Tage inklusive Anfang und Ende. */
export const spanLength = (a: Day, b: Day) => Math.round((parse(b) - parse(a)) / MS) + 1;
/** 0 = Sonntag … 6 = Samstag */
export const weekday = (d: Day) => new Date(parse(d)).getUTCDay();
export const yearOf = (d: Day) => Number(d.slice(0, 4));

export function today(now = new Date()): Day {
  return iso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function isDay(s: unknown): s is Day {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = parse(s);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC', ...options });
  return (d: Day) => f.format(new Date(parse(d)));
};
export const fmtDate = format({ day: '2-digit', month: '2-digit', year: 'numeric' });
export const fmtShort = format({ weekday: 'short', day: 'numeric', month: 'short' });
export const fmtLong = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const fmtMonth = format({ month: 'long', year: 'numeric' });

export const fmtNumber = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
export const daysWord = (n: number, one: string, many: string) =>
  `${fmtNumber(n)} ${n === 1 ? one : many}`;
