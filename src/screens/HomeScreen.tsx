import { useApp } from '../state/AppContext';
import { POINT_NAME, WEEKDAYS } from '../logic/constants';
import { mockEvents, mockStats } from '../data';
import { Icon } from '../components/Icon';
import { Bar } from '../components/parts';

export function HomeScreen() {
  const { st, act, list, reward } = useApp();
  const E = mockEvents;
  const nextE = E.events.find((e) => e.d >= E.today) || E.events[E.events.length - 1];
  const wd = WEEKDAYS[(nextE.d - 1 + E.firstWeekday) % 7];
  return (
    <div className="stack g20">
      <div className="grid-hero">
        <section className="hero-accent">
          <h2 className="h-card" style={{ letterSpacing: '0.08em' }}>みんなの今月の達成</h2>
          <div className="grid-3" style={{ gap: 4 }}>
            {mockStats.homeMonthly.map((s) => (
              <div key={s.label} className="stack" style={{ alignItems: 'center' }}>
                <span className="hero-num">{s.n}</span>
                <span className="t-md">{s.label}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="hero-hi">
          <div className="grow stack g4">
            <div className="t-sm t-bold" style={{ letterSpacing: '0.08em' }}>{st.connected ? '会場コード' : '今週の注目　' + POINT_NAME + '2倍'}</div>
            <div className="t-bold" style={{ fontSize: 'var(--fs-lg)', lineHeight: 1.5 }}>Clusterのイベントに参加する</div>
            <div className="t-md">{st.connected ? 'イベントで配られたコードを入力' : '+400' + POINT_NAME + '　11/30まで'}</div>
          </div>
          <button type="button" className="btn" onClick={() => act.openMission('j_ev')}>くわしく</button>
        </section>
      </div>

      <div className="grid-hero">
        <button type="button" className="tile-btn" onClick={() => act.go('events')}>
          <span className="datebox">
            <span className="t-xs t-sub">{E.month}月</span>
            <span className="t-bold" style={{ fontSize: 'var(--fs-2xl)' }}>{nextE.d}</span>
          </span>
          <span className="grow stack g2">
            <span className="t-kicker">次のイベント</span>
            <span className="t-bold">{nextE.title}</span>
            <span className="t-md t-sub">{wd}曜 {nextE.time}　{nextE.place}</span>
          </span>
          <span className="chev" aria-hidden="true">›</span>
        </button>
        {st.logged ? (
          <button type="button" className="tile-btn" onClick={() => act.go('rewards')}>
            <Icon name="gift" size={40} color="var(--c-icon-on)" />
            <span className="grow stack g4">
              <span className="t-kicker">報酬</span>
              <span className="t-bold">次の節目 {reward.nextLineText}</span>
              <Bar w={reward.lineW} accent />
            </span>
            <span className="chev" aria-hidden="true">›</span>
          </button>
        ) : (
          <div className="panel row g12" style={{ padding: '14px 16px' }}>
            <span className="grow t-md t-sub">ログインすると、応援や参加で{POINT_NAME}がたまります。</span>
            <button type="button" className="btn btn-primary" style={{ padding: '0 18px' }} onClick={act.goLogin}>ログイン</button>
          </div>
        )}
      </div>

      <section className="stack g10">
        <div className="spread">
          <h2 className="h-section">今日のデイリー</h2>
          <span className="t-md t-sub">今日 {list.dailyDone} / {list.dailyMax} 回</span>
        </div>
        <div className="grid-1 grid-daily">
          {list.daily.map((m) => (
            <div key={m.id} className="card daily-row">
              <button type="button" className="daily-row-open" onClick={() => act.openMission(m.id)}>
                <span className="t-bold ellipsis" style={{ maxWidth: '100%' }}>{m.shortTitle}</span>
                <span className="t-sm t-sub">{m.countText}　+{m.ptLabel}</span>
              </button>
              {m.showChallenge && <button type="button" className="btn btn-primary" onClick={() => act.challenge(m.id)}>チャレンジ</button>}
              {m.isStarted && <button type="button" className="btn btn-hi" style={{ padding: '0 14px' }} onClick={() => act.openMission(m.id)}>{m.nextLabel}</button>}
              {m.isFull && <span className="t-md t-bold t-ok t-nowrap" style={{ padding: '0 12px' }}>✓ 達成</span>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
