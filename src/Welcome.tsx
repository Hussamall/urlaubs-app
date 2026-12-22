import { useState } from 'react';
import { STATES, type StateCode } from './lib/holidays';
import type { Data } from './store';

export function Welcome({ update }: { update: (c: (d: Data) => Data) => void }) {
  const [state, setState] = useState<StateCode | ''>('');
  const [days, setDays] = useState('30');

  return (
    <main className="welcome">
      <h1>
        <span className="marker">Urlaub planen, ohne Feiertage nachzuschlagen</span>
      </h1>
      <p>
        Wähle dein Bundesland. Danach markierst du deine Tage im Kalender und bekommst die Zahl der
        Urlaubstage und den Text für den Antrag.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!state) return;
          update((d) => ({
            ...d,
            settings: {
              state,
              local: [],
              workdays: [1, 2, 3, 4, 5],
              eveCost: 1,
              annualDays: Number(days),
              carryover: {},
              name: '',
              managerName: '',
              managerEmail: '',
            },
          }));
        }}
      >
        <label className="field">
          Bundesland, in dem du arbeitest
          <select required value={state} onChange={(e) => setState(e.target.value as StateCode)}>
            <option value="" disabled>
              Bitte wählen
            </option>
            {Object.entries(STATES).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Urlaubstage pro Jahr laut Vertrag
          <input
            type="number" inputMode="decimal" min="0" max="366" step="0.5" required
            value={days}
            onChange={(e) => setDays(e.target.value)}
          />
        </label>
        <button className="primary">Kalender öffnen</button>
      </form>
      <p className="hint">Alles bleibt auf diesem Gerät. Es gibt kein Konto und keinen Server.</p>
    </main>
  );
}
