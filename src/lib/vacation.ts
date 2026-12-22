import { addDays, spanLength, weekday, yearOf, type Day } from './dates';
import { holidaysOf, type LocalHoliday, type StateCode } from './holidays';

export interface WorkRules {
  state: StateCode;
  local: LocalHoliday[];
  /** Arbeitstage als Wochentagsnummern, 0 = Sonntag. */
  workdays: number[];
  /** Was der 24.12. und 31.12. an Urlaub kosten, falls Arbeitstag. */
  eveCost: 0 | 0.5 | 1;
}

export type DayKind = 'work' | 'weekend' | 'holiday' | 'eve';
export interface DayInfo {
  kind: DayKind;
  cost: number;
  holiday?: string;
}

export type DayLookup = (d: Day) => DayInfo;

/** Liefert eine Funktion, die für jeden Tag sagt, was er an Urlaub kostet. */
export function createLookup(rules: WorkRules): DayLookup {
  const years = new Map<number, Map<Day, string>>();
  return (d) => {
    const y = yearOf(d);
    let holidays = years.get(y);
    if (!holidays) years.set(y, (holidays = holidaysOf(y, rules.state, rules.local)));
    const holiday = holidays.get(d);
    if (holiday) return { kind: 'holiday', cost: 0, holiday };
    if (!rules.workdays.includes(weekday(d))) return { kind: 'weekend', cost: 0 };
    if (d.endsWith('-12-24') || d.endsWith('-12-31')) return { kind: 'eve', cost: rules.eveCost };
    return { kind: 'work', cost: 1 };
  };
}

export interface Calculation {
  /** Urlaubstage, die der Antrag kostet. */
  cost: number;
  costByYear: Record<number, number>;
  /** Freier Block inklusive angrenzender Wochenenden und Feiertage. */
  freeFrom: Day;
  freeTo: Day;
  freeLength: number;
  /** Feiertage im Zeitraum, die einen Urlaubstag sparen. */
  savedHolidays: { day: Day; name: string }[];
}

export function calculate(from: Day, to: Day, lookup: DayLookup, workdays: number[]): Calculation {
  if (to < from) throw new Error('Das Ende liegt vor dem Anfang.');
  let cost = 0;
  const costByYear: Record<number, number> = {};
  const savedHolidays: Calculation['savedHolidays'] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const info = lookup(d);
    if (info.cost > 0) {
      cost += info.cost;
      costByYear[yearOf(d)] = (costByYear[yearOf(d)] ?? 0) + info.cost;
    }
    if (info.holiday && workdays.includes(weekday(d))) {
      savedHolidays.push({ day: d, name: info.holiday });
    }
  }
  const { freeFrom, freeTo } = expand(from, to, lookup);
  return { cost, costByYear, freeFrom, freeTo, freeLength: spanLength(freeFrom, freeTo), savedHolidays };
}

/** Grenze gegen Endlosschleifen, falls jemand gar keine Arbeitstage hat. */
const MAX_EXPAND = 31;
function expand(from: Day, to: Day, lookup: DayLookup) {
  let freeFrom = from;
  let freeTo = to;
  for (let i = 0; i < MAX_EXPAND && lookup(addDays(freeFrom, -1)).cost === 0; i++)
    freeFrom = addDays(freeFrom, -1);
  for (let i = 0; i < MAX_EXPAND && lookup(addDays(freeTo, 1)).cost === 0; i++)
    freeTo = addDays(freeTo, 1);
  return { freeFrom, freeTo };
}

export interface Suggestion {
  /** Erster und letzter Tag, der wirklich Urlaub kostet. */
  from: Day;
  to: Day;
  cost: number;
  freeFrom: Day;
  freeTo: Day;
  freeLength: number;
  holidays: string[];
}

/**
 * Sucht im Jahr die längsten freien Blöcke, die höchstens `budget` Urlaubstage kosten
 * und in denen ein Feiertag hilft. `blocked` sind bereits verplante Zeiträume.
 */
export function suggest(
  year: number,
  budget: number,
  earliest: Day,
  lookup: DayLookup,
  workdays: number[],
  blocked: { from: Day; to: Day }[] = [],
  limit = 6,
): Suggestion[] {
  const found: Suggestion[] = [];
  const first = earliest > `${year}-01-01` ? earliest : `${year}-01-01`;
  for (let start = first; yearOf(start) === year; start = addDays(start, 1)) {
    if (lookup(start).cost === 0) continue;
    let cost = 0;
    let end = start;
    for (let d = start; spanLength(start, d) <= 60; d = addDays(d, 1)) {
      const c = lookup(d).cost;
      if (cost + c > budget) break;
      if (c > 0) {
        cost += c;
        end = d;
      }
    }
    if (cost === 0) continue;
    const { freeFrom, freeTo } = expand(start, end, lookup);
    if (blocked.some((b) => b.from <= end && b.to >= start)) continue;
    const holidays: string[] = [];
    for (let d = freeFrom; d <= freeTo; d = addDays(d, 1)) {
      const h = lookup(d).holiday;
      if (h && workdays.includes(weekday(d))) holidays.push(h);
    }
    if (holidays.length === 0) continue;
    found.push({
      from: start, to: end, cost, freeFrom, freeTo,
      freeLength: spanLength(freeFrom, freeTo), holidays,
    });
  }
  found.sort((a, b) => b.freeLength - a.freeLength || a.cost - b.cost || (a.from < b.from ? -1 : 1));
  const picked: Suggestion[] = [];
  for (const s of found) {
    if (picked.length === limit) break;
    // Freie Wochenenden dürfen sich zwei Vorschläge teilen, Urlaubstage nicht.
    if (picked.every((p) => p.to < s.from || p.from > s.to)) picked.push(s);
  }
  return picked;
}
