import { useState } from 'react';
import { daysWord, fmtDate, fmtNumber, today, yearOf } from './lib/dates';
import { ics } from './lib/export';
import { calculate, createLookup } from './lib/vacation';
import { entitlement, remaining, STATUSES, totalCost, withSettings, type Data, type Settings, type Status, type VacationRequest } from './store';

interface Props {
  data: Data;
  settings: Settings;
  update: (c: (d: Data) => Data) => void;
  openId: string | null;
  setOpenId: (id: string | null) => void;
  onPlan: () => void;
}

export function Requests({ data, settings, update, openId, setOpenId, onPlan }: Props) {
  const list = [...data.requests].sort((a, b) => (a.from < b.from ? 1 : -1));
  const lookup = createLookup(settings);
  const thisYear = yearOf(today());
  const years = [
    ...new Set([thisYear, thisYear + 1, ...list.flatMap((r) => Object.keys(r.costByYear).map(Number))]),
  ]
    .filter((y) => y >= thisYear)
    .sort();
  return (
    <div className="page">
      <h1>Anträge</h1>
      <dl className="balance">
        {years.map((y) => {
          const total = entitlement(settings, y);
          const left = remaining(data, y);
          return (
            <div key={y}>
              <dt>{y}</dt>
              <dd>
                <b className={left < 0 ? 'minus' : undefined}>
                  {left < 0
                    ? `${daysWord(-left, 'Tag', 'Tage')} zu viel`
                    : `noch ${daysWord(left, 'Tag', 'Tage')} frei`}
                </b>
                <small>
                  {fmtNumber(total - left)} von {fmtNumber(total)} verplant
                </small>
              </dd>
            </div>
          );
        })}
      </dl>
      {list.length === 0 && (
        <>
          <p>Hier stehen deine Anträge, sobald du im Kalender Tage markiert hast.</p>
          <button className="primary" onClick={onPlan}>
            Urlaub planen
          </button>
        </>
      )}
      <ul className="requests">
        {list.map((r) => (
          <li key={r.id}>
            <button
              className="request-head"
              aria-expanded={openId === r.id}
              onClick={() => setOpenId(openId === r.id ? null : r.id)}
            >
              <b>
                {fmtDate(r.from)}
                {r.to !== r.from && ` bis ${fmtDate(r.to)}`}
              </b>
              <span>
                {daysWord(totalCost(r), 'Urlaubstag', 'Urlaubstage')} /{' '}
                {daysWord(calculate(r.from, r.to, lookup, settings.workdays).freeLength, 'Tag', 'Tage')} frei
              </span>
              <span className={`status ${r.status}`}>{STATUSES[r.status]}</span>
            </button>
            {openId === r.id && <Detail request={r} data={data} settings={settings} update={update} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Detail({ request: r, data, settings, update }: { request: VacationRequest; data: Data; settings: Settings; update: Props['update'] }) {
  const [notice, setNotice] = useState('');

  const calendar = async () => {
    const file = new File([ics(r)], `urlaub-${r.from}.ics`, { type: 'text/calendar' });
    // In einer installierten iPhone-App funktionieren Downloads nicht zuverlässig, Teilen schon.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setNotice('Kalender-Datei geladen. Öffne sie, um den Termin einzutragen.');
  };

  const setStatus = (status: Status) =>
    update((d) => {
      const next = { ...d, requests: d.requests.map((x) => (x.id === r.id ? { ...x, status } : x)) };
      return status === 'planned' ? withSettings(next, settings) : next;
    });

  return (
    <div className="detail">
      {r.status === 'rejected' ? (
        <p>Abgelehnt, zählt nicht zu deinen verplanten Tagen.</p>
      ) : (
        Object.keys(r.costByYear).map((y) => {
          const left = remaining(data, Number(y));
          return (
            <p key={y}>
              {left < 0 ? (
                <>Mit diesem Antrag fehlen dir {y} <b>{daysWord(-left, 'Urlaubstag', 'Urlaubstage')}</b>.</>
              ) : (
                <>Mit diesem Antrag hast du {y} noch <b>{daysWord(left, 'Urlaubstag', 'Urlaubstage')}</b> frei.</>
              )}
            </p>
          );
        })
      )}
      <div className="actions">
        <button onClick={calendar}>In den Kalender</button>
      </div>
      <p role="status">{notice}</p>
      <div className="detail-foot">
        <label className="field">
          Stand
          <select value={r.status} onChange={(e) => setStatus(e.target.value as Status)}>
            {Object.entries(STATUSES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <button
          className="danger"
          onClick={() => {
            if (confirm(`Antrag vom ${fmtDate(r.from)} löschen?`))
              update((d) => ({ ...d, requests: d.requests.filter((x) => x.id !== r.id) }));
          }}
        >
          Antrag löschen
        </button>
      </div>
    </div>
  );
}
