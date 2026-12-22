import { useCallback, useEffect, useState } from 'react';
import { isDay, type Day } from './lib/dates';
import { LOCAL_HOLIDAYS, STATES, type LocalHoliday, type StateCode } from './lib/holidays';
import { calculate, createLookup, type WorkRules } from './lib/vacation';

export const STATUSES = {
  planned: 'Geplant',
  requested: 'Beantragt',
  approved: 'Genehmigt',
  rejected: 'Abgelehnt',
} as const;
export type Status = keyof typeof STATUSES;

export interface VacationRequest {
  id: string;
  from: Day;
  to: Day;
  status: Status;
  /** Kosten je Jahr. Ab „Beantragt“ eingefroren, damit ein Umzug alte Anträge nicht verändert. */
  costByYear: Record<number, number>;
}

export interface Settings extends WorkRules {
  annualDays: number;
  /** Resturlaub aus dem Vorjahr, je Jahr. */
  carryover: Record<number, number>;
  name: string;
  managerName: string;
  managerEmail: string;
}

export interface Data {
  settings: Settings | null;
  requests: VacationRequest[];
}

export const totalCost = (r: VacationRequest) =>
  Object.values(r.costByYear).reduce((a, b) => a + b, 0);

/** Urlaubsanspruch eines Jahres inklusive Resturlaub. */
export const entitlement = (s: Settings, year: number) => s.annualDays + (s.carryover[year] ?? 0);

export function remaining(data: Data, year: number): number {
  if (!data.settings) return 0;
  const used = data.requests
    .filter((r) => r.status !== 'rejected')
    .reduce((sum, r) => sum + (r.costByYear[year] ?? 0), 0);
  return entitlement(data.settings, year) - used;
}

/** Rechnet noch nicht beantragte Einträge nach einer Änderung der Einstellungen neu. */
export function withSettings(data: Data, settings: Settings): Data {
  const lookup = createLookup(settings);
  return {
    settings,
    requests: data.requests.map((r) =>
      r.status === 'planned'
        ? { ...r, costByYear: calculate(r.from, r.to, lookup, settings.workdays).costByYear }
        : r,
    ),
  };
}

const KEY = 'urlaubsplaner.v1';
const obj = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback;
const numbersByYear = (v: unknown) =>
  Object.fromEntries(
    Object.entries(obj(v)).filter(([k, n]) => /^\d{4}$/.test(k) && typeof n === 'number'),
  ) as Record<number, number>;

/** Liest gespeicherte Daten und verwirft alles, was nicht passt. */
export function parseData(raw: string | null): Data {
  const empty: Data = { settings: null, requests: [] };
  if (!raw) return empty;
  let root: Record<string, unknown>;
  try {
    root = obj(JSON.parse(raw));
  } catch {
    return empty;
  }
  const s = obj(root.settings);
  if (!Object.hasOwn(STATES, str(s.state))) return empty;
  const state = s.state as StateCode;
  const localIds = LOCAL_HOLIDAYS[state]?.map((l) => l.id) ?? [];
  const settings: Settings = {
    state,
    local: (Array.isArray(s.local) ? s.local : []).filter((l): l is LocalHoliday =>
      localIds.includes(l),
    ),
    workdays: Array.isArray(s.workdays)
      ? s.workdays.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6)
      : [1, 2, 3, 4, 5],
    eveCost: s.eveCost === 0 || s.eveCost === 0.5 ? s.eveCost : 1,
    annualDays: num(s.annualDays, 30),
    carryover: numbersByYear(s.carryover),
    name: str(s.name),
    managerName: str(s.managerName),
    managerEmail: str(s.managerEmail),
  };
  const requests = (Array.isArray(root.requests) ? root.requests : []).flatMap(
    (entry): VacationRequest[] => {
      const r = obj(entry);
      if (!isDay(r.from) || !isDay(r.to) || r.to < r.from || !str(r.id)) return [];
      return [
        {
          id: str(r.id),
          from: r.from,
          to: r.to,
          status: Object.hasOwn(STATUSES, str(r.status)) ? (r.status as Status) : 'planned',
          costByYear: numbersByYear(r.costByYear),
        },
      ];
    },
  );
  return { settings, requests };
}

function load(): Data {
  try {
    return parseData(localStorage.getItem(KEY));
  } catch {
    return parseData(null);
  }
}

export function useData() {
  const [data, setData] = useState(load);
  const [saveFailed, setSaveFailed] = useState(false);

  const update = useCallback((change: (d: Data) => Data) => setData(change), []);

  useEffect(() => {
    if (!data.settings) return;
    try {
      const next = JSON.stringify(data);
      if (localStorage.getItem(KEY) !== next) localStorage.setItem(KEY, next);
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }, [data]);

  // Ein zweites offenes Fenster soll keine alten Daten zurückschreiben.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setData(parseData(e.newValue));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return { data, update, saveFailed };
}
