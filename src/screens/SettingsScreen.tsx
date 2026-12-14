import { useApp } from '../state/AppContext';

export function SettingsScreen() {
  const { st, act } = useApp();
  return (
    <div className="stack g14 w-640">
      <section className="card" style={{ padding: '0 16px' }}>
        <button type="button" role="switch" aria-checked={st.dark} className="switch-row" onClick={() => act.setDark(!st.dark)}>
          <span>ダークモード</span><span className="switch-track"><span className="switch-knob" /></span>
        </button>
      </section>
    </div>
  );
}
