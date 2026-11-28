// 画面の切りかえ。スマホは下のタブ、PC は左の帯。中身（NAV_DEFS）は同じ。
import { useApp } from '../state/AppContext';
import { NAV_DEFS, NAV_OF_VIEW, POINT_NAME, APP_NAME_SHORT } from '../logic/constants';
import { fmt } from '../logic/format';
import { Icon } from './Icon';
import { Bar } from './parts';

function useNavKey() {
  const { st } = useApp();
  return NAV_OF_VIEW[st.view] || st.view;
}

export function BottomNav() {
  const { act } = useApp();
  const cur = useNavKey();
  return (
    <nav aria-label="メインメニュー" className="bnav">
      {NAV_DEFS.map((n) => {
        const on = cur === n.key;
        return (
          <button key={n.key} type="button" className="bnav-btn" aria-current={on ? 'page' : undefined} onClick={() => act.navPick(n.key)}>
            <Icon name={n.icon} color={on ? 'var(--c-icon-on)' : 'var(--c-icon)'} />
            <span>{n.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function Sidebar() {
  const { st, act, reward } = useApp();
  const cur = useNavKey();
  return (
    <aside className="side">
      <div className="stack g4" style={{ padding: '0 8px' }}>
        <div className="t-sm t-bold" style={{ color: 'var(--c-side-sub)', letterSpacing: '0.16em' }}>TOBIRAPOLIS</div>
        <div className="t-bold" style={{ fontSize: 'var(--fs-title)', letterSpacing: '0.06em' }}>{APP_NAME_SHORT}</div>
      </div>
      <nav aria-label="メインメニュー" className="stack g6">
        {NAV_DEFS.map((n) => {
          const on = cur === n.key;
          return (
            <button key={n.key} type="button" className="side-nav-btn" aria-current={on ? 'page' : undefined} onClick={() => act.navPick(n.key)}>
              <Icon name={n.icon} size={22} color={on ? 'var(--c-side-on-text)' : 'var(--c-side-fg)'} />
              {n.label}
            </button>
          );
        })}
      </nav>
      {st.logged ? (
        <button type="button" className="side-card" onClick={() => act.go('rewards')}>
          <span className="t-md t-sub">{st.name}さん</span>
          <span className="t-bold t-nowrap" style={{ fontSize: 'var(--fs-3xl)', letterSpacing: '0.02em' }}>
            {fmt(st.pt)} <span className="t-sm t-point">{POINT_NAME}</span>
          </span>
          <Bar w={reward.barW} accent />
          <span className="t-sm t-sub">次の節目 {reward.nextLineText}　報酬を見る ›</span>
        </button>
      ) : (
        <div className="side-card" style={{ gap: 10 }}>
          <span className="t-md t-sub">ゲストで見ています。ログインすると{POINT_NAME}がたまります。</span>
          <button type="button" className="btn btn-primary" style={{ borderRadius: 10, fontSize: 'var(--fs-body)', letterSpacing: '0.06em' }} onClick={act.goLogin}>ログイン</button>
        </div>
      )}
    </aside>
  );
}
