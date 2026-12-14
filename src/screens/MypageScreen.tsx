// マイページ（ゲストのときはログインの案内）。
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';
import { fmt } from '../logic/format';
import { Icon } from '../components/Icon';
import { KittenYard } from '../components/KittenYard';
import { myAchievementTotal } from '../logic/timeline';
import { DisplayNameEditor } from '../components/DisplayNameEditor';

export function Avatar({ big }: { big?: boolean }) {
  const { st } = useApp();
  if (st.avatar) return <img src={st.avatar} alt="" className="avatar" />;
  const initial = (st.name || '?').trim().charAt(0) || '?';
  return <span aria-hidden="true" className="avatar-initial" style={big ? { fontSize: 'var(--fs-4xl)' } : undefined}>{initial}</span>;
}

export function MypageScreen() {
  const { st, act, reward, titles, titlesStatus } = useApp();
  if (!st.logged) {
    return (
      <div className="panel stack g14" style={{ maxWidth: 520, padding: 24 }}>
        <h2 style={{ fontSize: 'var(--fs-title)', fontWeight: 700, letterSpacing: '0.06em' }}>ゲストで見ています</h2>
        <p className="t-sub">ミッションやランキングはログインしなくても見られます。ログインすると、チャレンジして{POINT_NAME}をためられます。</p>
        <button type="button" className="btn btn-lg btn-primary" style={{ letterSpacing: '0.08em' }} onClick={act.goLogin}>ログイン・新規登録</button>
      </div>
    );
  }
  const title = st.pointsStatus === 'ready' && titlesStatus === 'ready' && st.catalogStatus === 'ready' ? titles.current : null;
  const pendingTitle = [st.pointsStatus, titlesStatus, st.catalogStatus];
  return (
    <div className="mypage-wrap">
      <div className="mypage-left">
        <div className="row g14">
          <Avatar />
          <div className="grow">
            <DisplayNameEditor key={st.accountId} />
            <div className="t-sm t-sub">Googleでログイン中{st.admin ? '（管理者）' : ''}</div>
            <div className={title ? 't-sm t-bold t-link' : 't-sm t-sub'}>
              称号　{pendingTitle.includes('error') ? '取得できませんでした' : pendingTitle.includes('loading') ? '読み込み中…' : title?.name ?? '未取得'}
            </div>
          </div>
          <button type="button" className="btn btn-outline" style={{ padding: '0 14px' }} onClick={() => act.go('account')}>アカウント管理</button>
        </div>
        <div className="stack g8">
          <div className="card stat" aria-live="polite">
            <span className="t-sm t-sub">{POINT_NAME}</span>
            <span className="stat-num">{st.pointsStatus === 'ready' ? fmt(st.pt) : '—'}</span>
          </div>
          {st.pointsStatus === 'loading' && <p role="status" className="t-sm t-sub">ポイントを読み込み中…</p>}
          {st.pointsStatus === 'error' && (
            <div className="stack g8">
              <p role="alert" className="note-warn">ポイントを読み込めませんでした。</p>
              <button type="button" className="btn btn-outline self-start" onClick={act.refreshPoints}>再読み込み</button>
            </div>
          )}
        </div>
        <section className="card stack g6 pad" aria-label="あなたの子猫">
          <h2 className="h-card">あなたの子猫</h2>
          {st.pointsStatus === 'ready' && <KittenYard count={myAchievementTotal(st)} cap={12} label="あなたが達成した数" />}
        </section>
        <button type="button" className="tile-btn" style={{ minHeight: 'var(--tap-lg)', padding: '0 16px', gap: 12, borderRadius: 'var(--r-card)' }} onClick={() => act.go('rewards')}>
          <Icon name="gift" color="var(--c-icon-on)" />
          <span className="grow t-bold">称号</span>
          {st.pointsStatus === 'ready' && <span className="t-sm t-sub t-nowrap">{reward.nextLineShort}</span>}
          <span aria-hidden="true">›</span>
        </button>
      </div>
      <section className="card history">
        <h2 className="h-card">達成の履歴</h2>
        <div className="noscroll" tabIndex={0} aria-label="達成の履歴（スクロールできます）" style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {st.pointsStatus === 'ready' && st.history.length === 0 && <p className="t-sm t-sub">達成の履歴はまだありません。</p>}
          {st.history.map((h, i) => (
            <div key={i} className="history-row">
              <span className="t-sub">{h.t}</span>
              <span>{h.title}</span>
              <span className="t-bold t-point t-nowrap">+{h.pt}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
