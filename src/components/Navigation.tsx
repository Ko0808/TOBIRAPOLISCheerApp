// 画面の切りかえ。スマホは下のタブ、PC は左の帯。中身（NAV_DEFS）は同じ。
// 管理者のときだけ、マイページの下に「管理」のタブが増える（スマホは右端）。
import { useApp } from '../state/AppContext';
import { ADMIN_NAV, NAV_DEFS, NAV_OF_VIEW, POINT_NAME, APP_NAME_SHORT } from '../logic/constants';
import { fmt } from '../logic/format';
import { Icon } from './Icon';
import { Bar } from './parts';
import { useShownPoints } from '../hooks/useShownPoints';

function useNavKey() {
  const { st } = useApp();
  return NAV_OF_VIEW[st.view] || st.view;
}

function useNavDefs() {
  const { st } = useApp();
  return st.logged && st.admin ? [...NAV_DEFS, ADMIN_NAV] : NAV_DEFS;
}

export function BottomNav() {
  const { act } = useApp();
  const cur = useNavKey();
  const defs = useNavDefs();
  return (
    <nav aria-label="メインメニュー" className="bnav" style={{ gridTemplateColumns: `repeat(${defs.length}, minmax(0, 1fr))` }}>
      {defs.map((n) => {
        const on = cur === n.key;
        return (
          <button key={n.key} type="button" data-kit-target={n.key === 'mypage' ? 'mypage' : undefined} className={'bnav-btn' + (n.key === 'admin' ? ' is-admin' : '')} aria-current={on ? 'page' : undefined} onClick={() => act.navPick(n.key)}>
            <Icon name={n.icon} color={on ? 'var(--c-icon-on)' : 'var(--c-icon)'} />
            <span>{n.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function Sidebar() {
  const { st, act, reward, titlesStatus } = useApp();
  const cur = useNavKey();
  const defs = useNavDefs();
  const min = st.sideMin;
  const shownPt = useShownPoints(st.pt);
  return (
    <aside className={'side' + (min ? ' min' : '')} aria-label="左のメニュー">
      <div className="side-top">
        {!min && (
          <div className="stack g4 grow" style={{ padding: '0 8px', minWidth: 0 }}>
            <div className="t-sm t-bold" style={{ color: 'var(--c-side-sub)', letterSpacing: '0.16em' }}>TOBIRAPOLIS</div>
            <div className="t-bold" style={{ fontSize: 'var(--fs-title)', letterSpacing: '0.06em' }}>{APP_NAME_SHORT}</div>
          </div>
        )}
        <button
          type="button"
          className="btn btn-icon side-toggle"
          onClick={act.toggleSide}
          aria-label={min ? '左のメニューを広げる' : '左のメニューを閉じる'}
          aria-expanded={!min}
          title={min ? '広げる' : '閉じる'}
        >
          <Icon name={min ? 'sideOpen' : 'sideClose'} size={22} color="var(--c-side-fg)" />
        </button>
      </div>
      <nav aria-label="メインメニュー" className="stack g6">
        {defs.map((n) => {
          const on = cur === n.key;
          return (
            <button
              key={n.key}
              type="button"
              className={'side-nav-btn' + (n.key === 'admin' ? ' is-admin' : '')}
              data-kit-target={n.key === 'mypage' ? 'mypage' : undefined}
              aria-current={on ? 'page' : undefined}
              aria-label={min ? n.label : undefined}
              title={min ? n.label : undefined}
              onClick={() => act.navPick(n.key)}
            >
              <Icon name={n.icon} size={22} color={on ? 'var(--c-side-on-text)' : 'var(--c-side-fg)'} />
              {!min && n.label}
            </button>
          );
        })}
      </nav>
      {min ? null : st.logged ? (
        <button type="button" className="side-card" data-kit-target="points" onClick={() => act.go('rewards')}>
          <span className="t-md t-sub">{st.name}さん</span>
          <span className="t-bold t-nowrap" style={{ fontSize: 'var(--fs-3xl)', letterSpacing: '0.02em' }}>
            {st.pointsStatus === 'ready' ? fmt(shownPt) : '—'} <span className="t-sm t-point">{POINT_NAME}</span>
          </span>
          {st.pointsStatus === 'ready' && titlesStatus === 'ready' && <Bar w={reward.barW} accent />}
          <span className="t-sm t-sub">{st.pointsStatus === 'ready' && titlesStatus === 'ready' && reward.nextLineText}　称号を見る ›</span>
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
