import { useState } from 'react';
import { Planner } from './Planner';
import { Requests } from './Requests';
import { SettingsView } from './SettingsView';
import { useData } from './store';
import { Welcome } from './Welcome';

const TABS = { plan: 'Planen', requests: 'Anträge', settings: 'Einstellungen' } as const;
type Tab = keyof typeof TABS;

export function App() {
  const { data, update, saveFailed } = useData();
  const [tab, setTab] = useState<Tab>('plan');
  const [openId, setOpenId] = useState<string | null>(null);

  if (!data.settings) return <Welcome update={update} />;
  const settings = data.settings;

  const go = (t: Tab) => {
    setTab(t);
    window.scrollTo(0, 0);
  };

  return (
    <div className="app">
      <nav className="tabs" aria-label="Bereiche">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button key={t} aria-current={tab === t ? 'page' : undefined} onClick={() => go(t)}>
            {TABS[t]}
          </button>
        ))}
      </nav>
      <main>
        {saveFailed && (
          <p className="warning" role="alert">
            Deine Änderungen lassen sich nicht speichern. Beende den privaten Modus oder gib im
            Browser Speicherplatz frei.
          </p>
        )}
        {tab === 'plan' && (
          <Planner
            data={data}
            settings={settings}
            update={update}
            onSaved={(id) => {
              setOpenId(id);
              go('requests');
            }}
          />
        )}
        {tab === 'requests' && (
          <Requests
            data={data}
            settings={settings}
            update={update}
            openId={openId}
            setOpenId={setOpenId}
            onPlan={() => go('plan')}
          />
        )}
        {tab === 'settings' && <SettingsView data={data} settings={settings} update={update} />}
      </main>
    </div>
  );
}
