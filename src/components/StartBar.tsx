// はじめの一歩の帯（ログイン後、すべて終わるまで出る）。
import { useApp } from '../state/AppContext';
import { Icon } from './Icon';
import { Bar } from './parts';

export function StartBar() {
  const { st, act, start } = useApp();
  const show = st.logged && !st.connected && !start.clear && !st.startMin && ['home', 'missions', 'detail', 'ranking', 'mypage', 'events'].includes(st.view);
  if (!show) return null;
  return (
    <section aria-label="はじめの一歩" className="startbar">
      <div className="row g8">
        <button type="button" className="startbar-head" onClick={act.goStartList}>
          <span className="t-bold t-nowrap" style={{ letterSpacing: '0.06em' }}>はじめの一歩</span>
          <span className="t-md t-nowrap">{start.done}/{start.total}</span>
          <span className="t-sm t-link t-nowrap" style={{ textDecoration: 'underline' }}>一覧へ</span>
        </button>
        <button type="button" className="btn btn-icon" onClick={act.toggleStartBar} aria-label="はじめの一歩を右上に小さくする">
          <Icon name="shrink" size={20} color="var(--c-icon)" />
        </button>
      </div>
      <Bar w={Math.round((start.done / start.total) * 100) + '%'} accent />
      <div className="row g8" style={{ minWidth: 0 }}>
        <span className="grow t-sm t-sub ellipsis">次は「{start.next ? start.next.title : ''}」</span>
        <button type="button" className="btn btn-primary t-sm" style={{ padding: '0 14px', fontSize: 'var(--fs-sm)' }} onClick={act.startNextGo}>次へ進む</button>
      </div>
    </section>
  );
}
