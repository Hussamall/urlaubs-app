import { addDays, iso, weekday, type Day } from './dates';

export const STATES = {
  BW: 'Baden-Württemberg',
  BY: 'Bayern',
  BE: 'Berlin',
  BB: 'Brandenburg',
  HB: 'Bremen',
  HH: 'Hamburg',
  HE: 'Hessen',
  MV: 'Mecklenburg-Vorpommern',
  NI: 'Niedersachsen',
  NW: 'Nordrhein-Westfalen',
  RP: 'Rheinland-Pfalz',
  SL: 'Saarland',
  SN: 'Sachsen',
  ST: 'Sachsen-Anhalt',
  SH: 'Schleswig-Holstein',
  TH: 'Thüringen',
} as const;
export type StateCode = keyof typeof STATES;

/** Feiertage, die nur in manchen Gemeinden eines Landes gelten. */
export type LocalHoliday = 'fronleichnam' | 'himmelfahrt' | 'friedensfest';
export const LOCAL_HOLIDAYS: Partial<Record<StateCode, { id: LocalHoliday; label: string }[]>> = {
  BY: [
    { id: 'himmelfahrt', label: 'Mariä Himmelfahrt (Gemeinden mit katholischer Mehrheit)' },
    { id: 'friedensfest', label: 'Augsburger Friedensfest (nur Stadt Augsburg)' },
  ],
  SN: [{ id: 'fronleichnam', label: 'Fronleichnam (einzelne Gemeinden im Landkreis Bautzen)' }],
  TH: [{ id: 'fronleichnam', label: 'Fronleichnam (Eichsfeld und einzelne weitere Gemeinden)' }],
};

/** Gregorianische Osterformel (Meeus/Jones/Butcher). */
export function easterSunday(y: number): Day {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return iso(y, Math.floor(n / 31), (n % 31) + 1);
}

/** Mittwoch vor dem 23. November. */
function repentanceDay(y: number): Day {
  let d = iso(y, 11, 22);
  while (weekday(d) !== 3) d = addDays(d, -1);
  return d;
}

/** Gesetzliche Feiertage eines Jahres nach heutigem Recht (gültig ab 2023). */
export function holidaysOf(
  year: number,
  state: StateCode,
  local: readonly LocalHoliday[] = [],
): Map<Day, string> {
  const easter = easterSunday(year);
  const has = (id: LocalHoliday) =>
    local.includes(id) && !!LOCAL_HOLIDAYS[state]?.some((l) => l.id === id);
  const inStates = (...s: StateCode[]) => s.includes(state);

  const rules: [Day, string, boolean][] = [
    [iso(year, 1, 1), 'Neujahr', true],
    [iso(year, 1, 6), 'Heilige Drei Könige', inStates('BW', 'BY', 'ST')],
    [iso(year, 3, 8), 'Internationaler Frauentag', inStates('BE', 'MV')],
    [addDays(easter, -2), 'Karfreitag', true],
    [easter, 'Ostersonntag', inStates('BB')],
    [addDays(easter, 1), 'Ostermontag', true],
    [iso(year, 5, 1), 'Tag der Arbeit', true],
    [iso(year, 5, 8), 'Tag der Befreiung', state === 'BE' && year === 2025],
    [addDays(easter, 39), 'Christi Himmelfahrt', true],
    [addDays(easter, 49), 'Pfingstsonntag', inStates('BB')],
    [addDays(easter, 50), 'Pfingstmontag', true],
    [
      addDays(easter, 60),
      'Fronleichnam',
      inStates('BW', 'BY', 'HE', 'NW', 'RP', 'SL') || has('fronleichnam'),
    ],
    [iso(year, 6, 17), 'Jahrestag des Volksaufstands', state === 'BE' && year === 2028],
    [iso(year, 8, 8), 'Augsburger Friedensfest', has('friedensfest')],
    [iso(year, 8, 15), 'Mariä Himmelfahrt', inStates('SL') || has('himmelfahrt')],
    [iso(year, 9, 20), 'Weltkindertag', inStates('TH')],
    [iso(year, 10, 3), 'Tag der Deutschen Einheit', true],
    [
      iso(year, 10, 31),
      'Reformationstag',
      inStates('BB', 'HB', 'HH', 'MV', 'NI', 'SN', 'ST', 'SH', 'TH'),
    ],
    [iso(year, 11, 1), 'Allerheiligen', inStates('BW', 'BY', 'NW', 'RP', 'SL')],
    [repentanceDay(year), 'Buß- und Bettag', inStates('SN')],
    [iso(year, 12, 25), '1. Weihnachtstag', true],
    [iso(year, 12, 26), '2. Weihnachtstag', true],
  ];

  const result = new Map<Day, string>();
  for (const [day, name, applies] of rules) {
    if (!applies) continue;
    const other = result.get(day); // z. B. 1. Mai und Himmelfahrt am selben Tag (2008)
    result.set(day, other ? `${other} / ${name}` : name);
  }
  return result;
}
