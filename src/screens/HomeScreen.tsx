import { useCallback } from 'react';
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';
import { eventTime, todayInTokyo } from '../logic/calendar';
import { readEvents, readFeatured, readMissionTotals } from '../supabase/content';
import { useLiveData } from '../hooks/useLiveData';
import { DataStatus } from '../components/DataStatus';
import { Icon } from '../components/Icon';

const GROUPS = [
  { label: '応援', categories: ['daily', 'start', 'voice', 'buy'] },
  { label: '参加', categories: ['join'] },
  { label: '手伝い・制作', categories: ['make'] },
];
const loadMonth = () => readMissionTotals(true);
const loadNext = async () => {
  const date = todayInTokyo();
  const now = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format();
  const events = await readEvents(date, undefined, 1, now);
  return events[0] ?? null;
};

export function HomeScreen() {
  const { st, act, byId, reward, titlesStatus } = useApp();
  const progress = useCallback(() => { void st.history.length; return loadMonth(); }, [st.history.length]);
  const totals = useLiveData(progress);
  const events = useLiveData(loadNext);
  const featured = useLiveData(readFeatured);
  const monthly = totals.data;
  const next = events.data;
  const mission = featured.data ? byId[featured.data] : undefined;

  return (
    <div className="stack g20">
      <div className="grid-hero">
        <section className="hero-accent">
          <h2 className="h-card">みんなの今月の達成</h2>
          <DataStatus status={totals.status} label="達成数" retry={totals.reload} />
          {monthly && <div className="grid-3">
            {GROUPS.map(({ label, categories }) => <div key={label} className="stack" style={{ alignItems: 'center' }}>
              <span className="hero-num">{monthly.filter((row) => categories.includes(row.category)).reduce((sum, row) => sum + row.n, 0).toLocaleString('ja-JP')}</span>
              <span className="t-md">{label}</span>
            </div>)}
          </div>}
        </section>
        <DataStatus status={featured.status} label="注目ミッション" retry={featured.reload} />
        {mission && <section className="hero-hi">
          <div className="grow stack g4">
            <span className="t-sm t-bold">注目ミッション</span>
            <strong>{mission.title}</strong>
            <span>{mission.ptShow}</span>
          </div>
          <button type="button" className="btn" onClick={() => act.openMission(mission.id)}>くわしく</button>
        </section>}
      </div>
      <div className="grid-hero">
        <DataStatus status={events.status} label="次のイベント" retry={events.reload} />
        {events.status === 'ready' && <button type="button" className="tile-btn" onClick={() => act.go('events')}>
          <Icon name="cal" color="var(--c-icon-on)" />
          <span className="grow stack g2">
            <span className="t-kicker">次のイベント</span>
            <strong>{next?.title ?? '予定はありません'}</strong>
            {next && <span className="t-md t-sub">{next.day.replaceAll('-', '/')}　{eventTime(next)}　{next.place}</span>}
          </span>
          <span className="chev" aria-hidden="true">›</span>
        </button>}
        {st.logged ? <button type="button" className="tile-btn" onClick={() => act.go('rewards')}>
          <Icon name="gift" color="var(--c-icon-on)" />
          <span className="grow stack g4"><strong>称号</strong>
            {st.pointsStatus === 'ready' && titlesStatus === 'ready' && reward.nextLineText && <span>{reward.nextLineText}</span>}
          </span>
          <span className="chev" aria-hidden="true">›</span>
        </button> : <div className="panel row g12 pad">
          <span className="grow t-md t-sub">ログインすると、応援や参加で{POINT_NAME}がたまります。</span>
          <button type="button" className="btn btn-primary" onClick={act.goLogin}>ログイン</button>
        </div>}
      </div>
    </div>
  );
}
