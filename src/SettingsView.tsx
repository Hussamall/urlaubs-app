import { useState } from 'react';
import { today, yearOf } from './lib/dates';
import { LOCAL_HOLIDAYS, STATES, type StateCode } from './lib/holidays';
import { withSettings, type Data, type Settings } from './store';

const WEEK: [number, string][] = [
  [1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So'],
];

interface Props {
  data: Data;
  settings: Settings;
  update: (c: (d: Data) => Data) => void;
}

export function SettingsView({ settings: s, update }: Props) {
  const set = (patch: Partial<Settings>) => update((d) => withSettings(d, { ...s, ...patch }));
  const thisYear = yearOf(today());
  const toggle = <T,>(list: T[], item: T) =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

  return (
    <div className="page settings">
      <h1>Einstellungen</h1>

      <section>
        <h2>Arbeit und Feiertage</h2>
        <label className="field">
          Bundesland, in dem du arbeitest
          <select value={s.state} onChange={(e) => set({ state: e.target.value as StateCode, local: [] })}>
            {Object.entries(STATES).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {LOCAL_HOLIDAYS[s.state] && (
          <fieldset>
            <legend>Gilt an deinem Arbeitsort auch</legend>
            {LOCAL_HOLIDAYS[s.state]!.map((l) => (
              <label className="check" key={l.id}>
                <input type="checkbox" checked={s.local.includes(l.id)} onChange={() => set({ local: toggle(s.local, l.id) })} />
                {l.label}
              </label>
            ))}
          </fieldset>
        )}
        <fieldset>
          <legend>Deine Arbeitstage</legend>
          <div className="week">
            {WEEK.map(([n, label]) => (
              <label key={n}>
                <input
                  type="checkbox"
                  checked={s.workdays.includes(n)}
                  disabled={s.workdays.length === 1 && s.workdays.includes(n)}
                  onChange={() => set({ workdays: toggle(s.workdays, n) })}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field">
          Heiligabend und Silvester kosten je
          <select value={s.eveCost} onChange={(e) => set({ eveCost: Number(e.target.value) as Settings['eveCost'] })}>
            <option value={1}>1 Urlaubstag</option>
            <option value={0.5}>einen halben Urlaubstag</option>
            <option value={0}>keinen Urlaub, ich habe frei</option>
          </select>
          <small>Beide Tage sind keine gesetzlichen Feiertage. Es zählt dein Vertrag.</small>
        </label>
      </section>

      <section>
        <h2>Urlaubskonto</h2>
        <NumberField label="Urlaubstage pro Jahr" value={s.annualDays} onChange={(annualDays) => set({ annualDays })} />
        {[thisYear, thisYear + 1].map((y) => (
          <NumberField
            key={y}
            label={`Resturlaub, den du nach ${y} mitnimmst`}
            value={s.carryover[y] ?? 0}
            onChange={(n) => set({ carryover: { ...s.carryover, [y]: n } })}
          />
        ))}
      </section>

      <section>
        <h2>Für den Antrag</h2>
        <label className="field">
          Dein Name
          <input autoComplete="name" value={s.name} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <label className="field">
          Name der Führungskraft
          <input autoComplete="off" value={s.managerName} onChange={(e) => set({ managerName: e.target.value })} />
          <small>Steht nach „Guten Tag“ in der E-Mail.</small>
        </label>
        <label className="field">
          E-Mail der Führungskraft
          <input type="email" autoComplete="off" value={s.managerEmail} onChange={(e) => set({ managerEmail: e.target.value })} />
        </label>
      </section>

      <p className="hint">
        Änderungen werden sofort gespeichert, nur auf diesem Gerät. Löschst du die Browserdaten, sind
        auch deine Anträge weg.
      </p>
    </div>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  return (
    <label className="field">
      {label}
      <input
        type="number" inputMode="decimal" min="0" max="366" step="0.5"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = e.target.valueAsNumber;
          if (n >= 0 && n <= 366) onChange(n);
        }}
        onBlur={() => setText(String(value))}
      />
    </label>
  );
}
