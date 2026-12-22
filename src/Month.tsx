import { addDays, fmtLong, fmtMonth, fmtShort, iso, weekday, type Day } from './lib/dates';
import type { DayLookup } from './lib/vacation';
import type { VacationRequest } from './store';

interface Props {
  year: number;
  month: number;
  lookup: DayLookup;
  range: { from: Day; to: Day } | null;
  requests: VacationRequest[];
  today: Day;
  onPick: (d: Day) => void;
}

export function Month({ year, month, lookup, range, requests, today, onPick }: Props) {
  const first = iso(year, month, 1);
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const days = Array.from({ length }, (_, i) => addDays(first, i));
  const offset = (weekday(first) + 6) % 7; // Woche beginnt am Montag
  const holidays = days.filter((d) => lookup(d).holiday);

  return (
    <section className="month">
      <h3>{fmtMonth(first)}</h3>
      <div className="grid">
        {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => (
          <span key={d} className="dow" aria-hidden="true">
            {d}
          </span>
        ))}
        {days.map((d, i) => {
          const info = lookup(d);
          const selected = range && d >= range.from && d <= range.to;
          const booked = requests.find((r) => r.status !== 'rejected' && d >= r.from && d <= r.to);
          const classes = [
            'day',
            info.kind,
            selected && 'selected',
            selected && d === range.from && 'start',
            selected && d === range.to && 'end',
            booked && 'booked',
            d === today && 'today',
          ];
          const notes = [info.holiday, booked && 'bereits eingetragener Urlaub', d === today && 'heute'];
          return (
            <button
              key={d}
              className={classes.filter(Boolean).join(' ')}
              style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
              aria-pressed={!!selected}
              aria-label={[fmtLong(d), ...notes.filter(Boolean)].join(', ')}
              title={info.holiday}
              onClick={() => onPick(d)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <ul className="holiday-list">
        {holidays.map((d) => (
          <li key={d}>
            <b>{fmtShort(d)}</b> {lookup(d).holiday}
          </li>
        ))}
      </ul>
    </section>
  );
}
