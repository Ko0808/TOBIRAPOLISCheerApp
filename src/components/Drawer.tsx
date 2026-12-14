// 右上のメニュー（右から出る）。
import { useApp } from '../state/AppContext';
import { Icon } from './Icon';

export function Drawer() {
  const { st, act } = useApp();
  const items: { icon: string; label: string; note: string; go: () => void }[] = [];
  if (st.logged) items.push({ icon: 'key', label: 'アカウント管理', note: 'ログイン情報、ログアウト', go: () => act.go('account') });
  items.push({ icon: 'gift', label: '称号', note: '達成状況を見る', go: () => act.go('rewards') });
  items.push({ icon: 'gear', label: '設定', note: 'ダークモード', go: () => act.go('settings') });
  if (st.logged) items.push({ icon: 'out', label: 'ログアウト', note: '', go: act.logout });
  else items.push({ icon: 'out', label: 'ログイン', note: 'ゲストで見ています', go: act.drawerLogin });

  return (
    <>
      <div className={'scrim' + (st.drawer ? ' on' : '')} onClick={act.closeDrawer} />
      <aside aria-label="メニュー" aria-hidden={!st.drawer} className={'drawer' + (st.drawer ? ' on' : '')}>
        <nav className="stack">
          {items.map((d) => (
            <button key={d.label} type="button" className="drawer-item" tabIndex={st.drawer ? 0 : -1} onClick={d.go}>
              <Icon name={d.icon} size={22} color="var(--c-icon)" />
              <span className="grow stack">
                <span>{d.label}</span>
                {d.note && <span className="t-xs t-sub">{d.note}</span>}
              </span>
            </button>
          ))}
        </nav>
      </aside>
    </>
  );
}
