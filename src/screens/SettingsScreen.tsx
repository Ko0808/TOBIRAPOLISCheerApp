// 設定（ダークモード、通知、チャレンジ前の確認）。
import { useApp } from '../state/AppContext';

type Field = 'dark' | 'notify' | 'confirmOn';
const SWITCHES: { field: Field; label: string; note: string }[] = [
  { field: 'dark', label: 'ダークモード', note: '暗い色で表示します' },
  { field: 'notify', label: '通知', note: '新着ミッションとお知らせ' },
  { field: 'confirmOn', label: 'チャレンジ前の確認', note: '外のページを開く前に確かめます' },
];

export function SettingsScreen() {
  const { st, act } = useApp();
  return (
    <div className="stack g14 w-640">
      <section className="card" style={{ padding: '0 16px' }}>
        {SWITCHES.map((s) => (
          <button key={s.field} type="button" role="switch" aria-checked={st[s.field]} className="switch-row" onClick={() => act.set({ [s.field]: !st[s.field] })}>
            <span className="stack"><span>{s.label}</span><span className="t-sm t-sub">{s.note}</span></span>
            <span className="switch-track"><span className="switch-knob" /></span>
          </button>
        ))}
      </section>
      <p className="t-sm t-sub">アカウント管理とお問い合わせは右上のメニューに、ご意見箱はミッションの「声を届ける」にあります。</p>
    </div>
  );
}
