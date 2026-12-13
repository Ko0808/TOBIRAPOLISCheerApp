// マイページ（ゲストのときはログインの案内）。
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';
import { fmt } from '../logic/format';
import { mockUser } from '../data';
import { titleList } from '../logic/ranking';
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
  const { st, act, list, reward } = useApp();
  if (!st.logged) {
    return (
      <div className="panel stack g14" style={{ maxWidth: 520, padding: 24 }}>
        <h2 style={{ fontSize: 'var(--fs-title)', fontWeight: 700, letterSpacing: '0.06em' }}>ゲストで見ています</h2>
        <p className="t-sub">ミッションやランキングはログインしなくても見られます。ログインすると、チャレンジして{POINT_NAME}をためられます。</p>
        <button type="button" className="btn btn-lg btn-primary" style={{ letterSpacing: '0.08em' }} onClick={act.goLogin}>ログイン・新規登録</button>
      </div>
    );
  }
  const title = st.pointsStatus === 'ready' ? titleList(st).current : null;
  const vals = [...mockUser.chart.values, st.todayGain];
  const maxC = Math.max(1, ...vals);
  const days = mockUser.chart.days;
  return (
    <div className="mypage-wrap">
      <div className="mypage-left">
        <div className="row g14">
          <Avatar />
          <div className="grow">
            <DisplayNameEditor key={st.accountId || 'demo'} />
            <div className="t-sm t-sub">{st.via}でログイン中{st.admin ? '（管理者）' : ''}</div>
            <div className={title ? 't-sm t-bold t-link' : 't-sm t-sub'}>
              称号　{st.pointsStatus === 'loading' ? '読み込み中…' : st.pointsStatus === 'error' ? '取得できませんでした' : title?.name ?? '未取得'}
            </div>
          </div>
          <button type="button" className="btn btn-outline" style={{ padding: '0 14px' }} onClick={() => act.go('account')}>アカウント管理</button>
        </div>
        <div className={st.connected ? 'stack g8' : 'grid-3'}>
          <div className="card stat" aria-live="polite">
            <span className="t-sm t-sub">{st.connected ? POINT_NAME : '累計'}</span>
            <span className="stat-num">{st.pointsStatus === 'ready' ? fmt(st.pt) : '—'}</span>
          </div>
          {st.pointsStatus === 'loading' && <p role="status" className="t-sm t-sub">ポイントを読み込み中…</p>}
          {st.pointsStatus === 'error' && (
            <div className="stack g8">
              <p role="alert" className="note-warn">ポイントを読み込めませんでした。</p>
              <button type="button" className="btn btn-outline self-start" onClick={act.refreshPoints}>再読み込み</button>
            </div>
          )}
          {!st.connected && <>
            <div className="card stat"><span className="t-sm t-sub">達成</span><span className="stat-num">{list.achCount}</span></div>
            <div className="card stat"><span className="t-sm t-sub">未達成</span><span className="stat-num">{list.notCount}</span></div>
          </>}
        </div>
        <section className="card stack g6 pad" aria-label="あなたの子猫">
          <h2 className="h-card">あなたの子猫</h2>
          <KittenYard count={myAchievementTotal(st)} cap={12} label="あなたが達成した数" />
        </section>
        <button type="button" className="tile-btn" style={{ minHeight: 'var(--tap-lg)', padding: '0 16px', gap: 12, borderRadius: 'var(--r-card)' }} onClick={() => act.go('rewards')}>
          <Icon name="gift" color="var(--c-icon-on)" />
          <span className="grow t-bold">報酬</span>
          {st.pointsStatus === 'ready' && <span className="t-sm t-sub t-nowrap">{reward.nextLineShort}</span>}
          <span aria-hidden="true">›</span>
        </button>
        {!st.connected && <section className="card stack g6 pad">
          <h2 className="h-card">{POINT_NAME}の推移（この7日）</h2>
          <div className="chart" role="img" aria-label={'この7日の' + POINT_NAME + '　' + vals.map((v, i) => days[i] + ' ' + v).join('、')}>
            {vals.map((v, i) => (
              <div key={days[i]} className="chart-col">
                <span className="t-xs t-bold">{fmt(v)}</span>
                <div className={'chart-bar' + (i === 6 ? ' today' : '')} style={{ height: Math.max(3, Math.round((v / maxC) * 56)) }} />
                <span className="t-xs t-sub">{days[i]}</span>
              </div>
            ))}
          </div>
        </section>}
      </div>
      <section className="card history">
        <h2 className="h-card">達成の履歴</h2>
        <div className="noscroll" tabIndex={0} aria-label="達成の履歴（スクロールできます）" style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {st.connected && st.pointsStatus === 'ready' && st.history.length === 0 && <p className="t-sm t-sub">達成の履歴はまだありません。</p>}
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
