import { useMemo, useState } from 'react';
import { addDays, daysWord, fmtDate, fmtNumber, fmtShort, isDay, today, yearOf, type Day } from './lib/dates';
import { STATES, type StateCode } from './lib/holidays';
import { calculate, createLookup, suggest } from './lib/vacation';
import { Month } from './Month';
import { remaining, withSettings, type Data, type Settings } from './store';

interface Props {
  data: Data;
  settings: Settings;
  update: (c: (d: Data) => Data) => void;
  onSaved: (id: string) => void;
}

const monthIndex = (d: Day) => yearOf(d) * 12 + Number(d.slice(5, 7)) - 1;

export function Planner({ data, settings, update, onSaved }: Props) {
  const now = today();
  const [cursor, setCursor] = useState(() => monthIndex(now));
  const [range, setRange] = useState<{ from: Day; to: Day } | null>(null);
  const [substitute, setSubstitute] = useState('');
  const [budget, setBudget] = useState(4);
  // Im Dezember plant man das nächste Jahr.
  const [year, setYear] = useState(() => yearOf(addDays(now, 31)));

  const lookup = useMemo(() => createLookup(settings), [settings]);
  const active = data.requests.filter((r) => r.status !== 'rejected');
  const suggestions = useMemo(
    () => suggest(year, budget, addDays(now, 1), lookup, settings.workdays, active),
    [year, budget, now, lookup, settings.workdays, data.requests],
  );
  const result = range && calculate(range.from, range.to, lookup, settings.workdays);
  const overlap = range && active.find((r) => r.from <= range.to && r.to >= range.from);
  const over = result
    ? Object.entries(result.costByYear).filter(([y, c]) => c > remaining(data, Number(y)))
    : [];

  const pick = (d: Day) =>
    setRange((r) => (r && r.from === r.to && d > r.from ? { from: r.from, to: d } : { from: d, to: d }));

  const setEdge = (edge: 'from' | 'to', value: string) => {
    if (!isDay(value) || yearOf(value) < 2023 || yearOf(value) > 2100) return;
    setRange((r) => {
      const next = { from: r?.from ?? value, to: r?.to ?? value, [edge]: value };
      return next.to < next.from ? { from: value, to: value } : next;
    });
    if (edge === 'from') setCursor(monthIndex(value));
  };

  const save = () => {
    if (!range || !result || result.cost === 0 || overlap) return;
    const id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    update((d) => ({
      ...d,
      requests: [
        ...d.requests,
        { id, ...range, substitute: substitute.trim(), status: 'planned', costByYear: result.costByYear },
      ],
    }));
    onSaved(id);
  };

  return (
    <div className="planner">
      <header className="bar">
        <label>
          <span className="sr">Bundesland</span>
          <select
            className="state"
            value={settings.state}
            onChange={(e) => {
              const state = e.target.value as StateCode;
              update((d) => withSettings(d, { ...settings, state, local: [] }));
            }}
          >
            {Object.entries(STATES).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <p>
          {[yearOf(now), yearOf(now) + 1].map((y) => (
            <span key={y}>
              {y} noch <b>{daysWord(remaining(data, y), 'Tag', 'Tage')}</b>
            </span>
          ))}
        </p>
      </header>

      <div className="columns">
        <section className="calendar" aria-label="Kalender">
          <div className="calendar-nav">
            <button onClick={() => setCursor(cursor - 1)} disabled={cursor <= 2023 * 12} aria-label="Einen Monat zurück">
              ‹
            </button>
            <button onClick={() => setCursor(monthIndex(now))}>Heute</button>
            <button onClick={() => setCursor(cursor + 1)} aria-label="Einen Monat weiter">
              ›
            </button>
          </div>
          <div className="months">
            {[0, 1, 2, 3].map((i) => (
              <Month
                key={i}
                year={Math.floor((cursor + i) / 12)}
                month={((cursor + i) % 12) + 1}
                lookup={lookup}
                range={range}
                requests={data.requests}
                today={now}
                onPick={pick}
              />
            ))}
          </div>
        </section>

        <aside>
          <section className="result">
            <div aria-live="polite">
              {result && range ? (
                <>
                  <h1>
                    <span className="marker">{daysWord(result.freeLength, 'Tag frei', 'Tage frei')}</span>
                    <br />
                    für {daysWord(result.cost, 'Urlaubstag', 'Urlaubstage')}
                  </h1>
                  <p>
                    Frei von {fmtShort(result.freeFrom)} bis {fmtShort(result.freeTo)}, angrenzende freie
                    Tage mitgezählt.
                  </p>
                  {result.savedHolidays.length > 0 && (
                    <p>
                      Kostet keinen Urlaub:{' '}
                      {result.savedHolidays.map((h) => `${h.name} (${fmtShort(h.day)})`).join(', ')}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <h1>Wann willst du frei?</h1>
                  <p>Tippe im Kalender auf den ersten und dann auf den letzten Urlaubstag.</p>
                </>
              )}
            </div>
            <div className="dates">
              <label className="field">
                Erster Tag
                <input type="date" value={range?.from ?? ''} onChange={(e) => setEdge('from', e.target.value)} />
              </label>
              <label className="field">
                Letzter Tag
                <input type="date" min={range?.from} value={range?.to ?? ''} onChange={(e) => setEdge('to', e.target.value)} />
              </label>
            </div>
            {range && result && (
              <>
                <label className="field">
                  Vertretung (freiwillig)
                  <input value={substitute} onChange={(e) => setSubstitute(e.target.value)} autoComplete="off" />
                </label>
                {overlap && (
                  <p className="warning">
                    Überschneidet sich mit deinem Urlaub vom {fmtDate(overlap.from)} bis {fmtDate(overlap.to)}.
                    Wähle andere Tage oder lösche den alten Eintrag.
                  </p>
                )}
                {!overlap &&
                  over.map(([y, c]) => (
                    <p className="warning" key={y}>
                      Für {y} fehlen dir {daysWord(c - remaining(data, Number(y)), 'Urlaubstag', 'Urlaubstage')}.
                      Speichern geht trotzdem.
                    </p>
                  ))}
                {result.cost === 0 && <p>An diesen Tagen hast du ohnehin frei. Ein Antrag ist nicht nötig.</p>}
                <div className="actions">
                  <button className="primary" disabled={!!overlap || result.cost === 0} onClick={save}>
                    Antrag erstellen
                  </button>
                  <button onClick={() => setRange(null)}>Auswahl löschen</button>
                </div>
              </>
            )}
          </section>

          <section className="bridges">
            <h2>Lange frei mit wenig Urlaub</h2>
            <div className="bridge-controls">
              <label className="field">
                Urlaubstage
                <select value={budget} onChange={(e) => setBudget(Number(e.target.value))}>
                  {Array.from({ length: 15 }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Jahr
                <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
                  {[0, 1, 2].map((i) => (
                    <option key={i}>{yearOf(now) + i}</option>
                  ))}
                </select>
              </label>
            </div>
            {suggestions.length === 0 ? (
              <p>Kein Feiertag passt dazu. Nimm mehr Urlaubstage oder ein anderes Jahr.</p>
            ) : (
              <ul>
                {suggestions.map((s) => (
                  <li key={s.from}>
                    <button
                      onClick={() => {
                        setRange({ from: s.from, to: s.to });
                        setCursor(monthIndex(s.from));
                        window.scrollTo(0, 0);
                      }}
                    >
                      <b>{daysWord(s.freeLength, 'Tag', 'Tage')}</b>
                      <span>
                        {fmtShort(s.freeFrom)} bis {fmtShort(s.freeTo)}
                        <small>
                          {[...new Set(s.holidays)].join(', ')}
                          {s.cost !== budget && ` (kostet nur ${fmtNumber(s.cost)})`}
                        </small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
