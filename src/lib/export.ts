import { addDays, daysWord, fmtDate, type Day } from './dates';

export interface LetterInput {
  from: Day;
  to: Day;
  cost: number;
  substitute: string;
  name: string;
  managerName: string;
}

export function letter(r: LetterInput) {
  const oneDay = r.from === r.to;
  const period = oneDay ? `am ${fmtDate(r.from)}` : `vom ${fmtDate(r.from)} bis ${fmtDate(r.to)}`;
  const subject = `Urlaubsantrag ${oneDay ? fmtDate(r.from) : `${fmtDate(r.from)} bis ${fmtDate(r.to)}`}`;
  const lines = [
    r.managerName.trim() ? `Guten Tag ${r.managerName.trim()},` : 'Guten Tag,',
    '',
    `hiermit beantrage ich Urlaub ${period}. Das sind ${daysWord(r.cost, 'Urlaubstag', 'Urlaubstage')}.`,
  ];
  if (r.substitute.trim()) lines.push('', `Meine Vertretung übernimmt ${r.substitute.trim()}.`);
  lines.push('', 'Bitte bestätigen Sie mir den Urlaub kurz.', '', 'Viele Grüße');
  if (r.name.trim()) lines.push(r.name.trim());
  return { subject, body: lines.join('\n') };
}

export const mailto = (email: string, subject: string, body: string) =>
  `mailto:${encodeURIComponent(email.trim()).replace(/%40/g, '@')}` +
  `?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;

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
