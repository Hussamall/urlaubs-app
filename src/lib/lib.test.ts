import { describe, expect, it } from 'vitest';
import { addDays, isDay } from './dates';
import { ics, letter, mailto } from './export';
import { easterSunday, holidaysOf, STATES, type StateCode } from './holidays';
import { parseData, remaining, totalCost, withSettings } from '../store';
import { calculate, createLookup, suggest, type WorkRules } from './vacation';

const MoFr = [1, 2, 3, 4, 5];
const rules = (r: Partial<WorkRules> = {}): WorkRules => ({
  state: 'BE', local: [], workdays: MoFr, eveCost: 1, ...r,
});
const calc = (from: string, to: string, r: Partial<WorkRules> = {}) => {
  const full = rules(r);
  return calculate(from, to, createLookup(full), full.workdays);
};

describe('Feiertage', () => {
  it('kennt die Ostertermine', () => {
    expect([2024, 2025, 2026, 2027, 2028, 2038].map(easterSunday)).toEqual([
      '2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2028-04-16', '2038-04-25',
    ]);
  });
  it('hat je Bundesland die richtige Anzahl', () => {
    const expected: Record<StateCode, number> = {
      BW: 12, BY: 12, BE: 10, BB: 12, HB: 10, HH: 10, HE: 10, MV: 11,
      NI: 10, NW: 11, RP: 11, SL: 12, SN: 11, ST: 11, SH: 10, TH: 11,
    };
    for (const s of Object.keys(STATES) as StateCode[])
      expect([s, holidaysOf(2027, s).size]).toEqual([s, expected[s]]);
  });
  it('legt den Buß- und Bettag auf den Mittwoch vor dem 23.11.', () => {
    expect(holidaysOf(2026, 'SN').get('2026-11-18')).toBe('Buß- und Bettag');
    expect(holidaysOf(2027, 'SN').get('2027-11-17')).toBe('Buß- und Bettag');
    expect(holidaysOf(2028, 'SN').get('2028-11-22')).toBe('Buß- und Bettag');
  });
  it('nimmt örtliche Feiertage nur auf Wunsch und nur im passenden Land', () => {
    expect(holidaysOf(2027, 'BY').has('2027-08-15')).toBe(false);
    expect(holidaysOf(2027, 'BY', ['himmelfahrt']).has('2027-08-15')).toBe(true);
    expect(holidaysOf(2027, 'BE', ['himmelfahrt', 'fronleichnam']).size).toBe(10);
  });
  it('kennt den einmaligen Berliner Feiertag 2028', () => {
    expect(holidaysOf(2028, 'BE').has('2028-06-17')).toBe(true);
    expect(holidaysOf(2027, 'BE').has('2027-06-17')).toBe(false);
  });
});

describe('Urlaubstage', () => {
  it('rechnet die Woche nach Ostern 2027', () => {
    const c = calc('2027-03-30', '2027-04-02');
    expect(c).toMatchObject({ cost: 4, freeFrom: '2027-03-26', freeTo: '2027-04-04', freeLength: 10 });
  });
  it('rechnet Fronleichnam je nach Bundesland', () => {
    expect(calc('2027-05-24', '2027-05-28', { state: 'NW' }).cost).toBe(4);
    expect(calc('2027-05-24', '2027-05-28', { state: 'BE' }).cost).toBe(5);
  });
  it('teilt Urlaub über den Jahreswechsel auf', () => {
    const c = calc('2026-12-28', '2027-01-08');
    expect(c.costByYear).toEqual({ 2026: 4, 2027: 5 });
    expect(calc('2026-12-28', '2027-01-08', { state: 'BY' }).cost).toBe(8);
  });
  it('zählt Heiligabend und Silvester wie eingestellt', () => {
    expect(calc('2026-12-24', '2026-12-31', { eveCost: 0.5 }).cost).toBe(4);
    expect(calc('2026-12-24', '2026-12-31', { eveCost: 0 }).cost).toBe(3);
  });
  it('beachtet Teilzeit', () => {
    expect(calc('2027-02-01', '2027-02-07', { workdays: [1, 2, 3] }).cost).toBe(3);
  });
  it('hängt sich ohne Arbeitstage nicht auf', () => {
    expect(calc('2027-02-01', '2027-02-02', { workdays: [] }).cost).toBe(0);
  });
  it('lehnt vertauschte Daten ab', () => {
    expect(() => calc('2027-02-02', '2027-02-01')).toThrow();
  });
});

describe('Vorschläge', () => {
  const lookup = createLookup(rules({ state: 'BE' }));
  it('findet Ostern als besten Block für 4 Tage', () => {
    const [best] = suggest(2027, 4, '2027-01-01', lookup, MoFr);
    expect(best?.freeLength).toBe(10);
    expect(best?.holidays).toContain('Karfreitag');
  });
  it('zeigt Fronleichnam trotz gemeinsamen Wochenendes mit der Pfingstwoche', () => {
    const list = suggest(2027, 4, '2027-01-01', createLookup(rules({ state: 'NW' })), MoFr);
    expect(list.flatMap((s) => s.holidays)).toContain('Fronleichnam');
  });
  it('hält Budget, Startdatum und belegte Zeiten ein und überlappt nicht', () => {
    const blocked = [{ from: '2027-03-22', to: '2027-04-09' }];
    const list = suggest(2027, 5, '2027-03-01', lookup, MoFr, blocked);
    expect(list.length).toBeGreaterThan(0);
    for (const s of list) {
      expect(s.cost).toBeLessThanOrEqual(5);
      expect(s.from >= '2027-03-01').toBe(true);
      expect(s.to < '2027-03-22' || s.from > '2027-04-09').toBe(true);
      expect(calculate(s.from, s.to, lookup, MoFr)).toMatchObject({ cost: s.cost, freeLength: s.freeLength });
      for (const o of list)
        if (o !== s) expect(o.to < s.from || o.from > s.to).toBe(true);
    }
  });
});

describe('Ausgabe', () => {
  it('schreibt den Antrag', () => {
    const l = letter({ from: '2027-03-30', to: '2027-04-02', cost: 4, name: 'Alex Beispiel', managerName: '' });
    expect(l.subject).toBe('Urlaubsantrag 30.03.2027 bis 02.04.2027');
    expect(l.body).toContain('Das sind 4 Urlaubstage.');
    expect(l.body).not.toContain('Vertretung');
  });
  it('maskiert Sonderzeichen im Mail-Link', () => {
    const u = mailto('chef@example.com', 'A & B', 'Zeile 1\nZeile 2?');
    expect(u).toBe('mailto:chef@example.com?subject=A%20%26%20B&body=Zeile%201%0D%0AZeile%202%3F');
  });
  it('setzt das Kalenderende auf den Folgetag', () => {
    const t = ics({ id: 'x', from: '2027-03-30', to: '2027-04-02' }, new Date('2026-12-22T10:00:00.000Z'));
    expect(t).toContain('DTEND;VALUE=DATE:20270403\r\n');
    expect(t).toContain('DTSTAMP:20261222T100000Z');
  });
});

it('prüft Datumswerte', () => {
  expect(isDay('2027-02-29')).toBe(false);
  expect(isDay('2028-02-29')).toBe(true);
  expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
});

describe('Speicher', () => {
  const base = { state: 'NW', local: [], workdays: MoFr, eveCost: 1, annualDays: 30, carryover: { 2027: 2 } };
  const entry = { id: 'a', from: '2027-05-24', to: '2027-05-28', costByYear: { 2027: 4 } };
  it('übersteht kaputte Daten', () => {
    expect(parseData('{kaputt').settings).toBeNull();
    expect(parseData('null').settings).toBeNull();
    expect(parseData('{"settings":{"state":"toString"}}').settings).toBeNull();
    const d = parseData(JSON.stringify({ settings: base, requests: [entry, { id: 'b', from: 'x' }, null] }));
    expect(d.requests).toHaveLength(1);
  });
  it('rechnet nur geplante Einträge nach einem Umzug neu und zählt abgelehnte nicht', () => {
    const d = parseData(JSON.stringify({
      settings: base,
      requests: [
        { ...entry, status: 'planned' },
        { ...entry, id: 'b', status: 'approved' },
        { ...entry, id: 'c', status: 'rejected' },
      ],
    }));
    expect(remaining(d, 2027)).toBe(24);
    const moved = withSettings(d, { ...d.settings!, state: 'BE' });
    expect(moved.requests.map(totalCost)).toEqual([5, 4, 4]);
    expect(remaining(moved, 2027)).toBe(23);
  });
});
