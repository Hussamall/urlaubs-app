import { addDays, type Day } from './dates';

/** Ganztägiger Termin; DTEND ist laut iCalendar-Standard der Tag danach. */
export function ics(r: { id: string; from: Day; to: Day }, now = new Date()): string {
  const compact = (d: Day) => d.replaceAll('-', '');
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Urlaubsplaner//DE',
    'BEGIN:VEVENT',
    `UID:${r.id}@urlaubsplaner`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(r.from)}`,
    `DTEND;VALUE=DATE:${compact(addDays(r.to, 1))}`,
    'SUMMARY:Urlaub',
    'TRANSP:OPAQUE',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
