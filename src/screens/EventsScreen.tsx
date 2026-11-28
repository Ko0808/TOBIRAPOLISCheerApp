// イベントカレンダー（下のタブの「イベント」）。
import { useApp } from '../state/AppContext';
import { WEEKDAYS } from '../logic/constants';
import { mockEvents } from '../data';

export function EventsScreen() {
  const { st, act } = useApp();
  const E = mockEvents;
  const today = E.today;
  const cells = Array.from({ length: 35 }, (_, i) => i - E.firstWeekday + 1);
  const dayEvents = st.day ? E.events.filter((e) => e.d === st.day) : E.events.filter((e) => e.d >= today).slice(0, 4);
  const wd = (d: number) => WEEKDAYS[(d - 1 + E.firstWeekday) % 7];

  return (
    <div className="events-layout">
      <section className="panel stack g12" style={{ padding: 16 }}>
        <div className="row g8">
          <button type="button" className="btn btn-icon" aria-label="前の月" style={{ fontSize: 'var(--fs-2xl)' }} onClick={() => act.set({ toast: '本番では月を切り替えられます' })}>‹</button>
          <h2 className="grow" style={{ textAlign: 'center', fontSize: 'var(--fs-lg)', fontWeight: 700, letterSpacing: '0.08em' }}>{E.year}年{E.month}月</h2>
          <button type="button" className="btn btn-icon" aria-label="次の月" style={{ fontSize: 'var(--fs-2xl)' }} onClick={() => act.set({ toast: '本番では月を切り替えられます' })}>›</button>
        </div>
        <div className="cal">
          {WEEKDAYS.map((w, i) => (
            <span key={w} className={'t-xs t-bold ' + (i === 0 ? 'sun' : i === 6 ? 'sat' : 't-sub')}>{w}</span>
          ))}
          {cells.map((d, i) => {
            const blank = d < 1 || d > E.daysInMonth;
            const has = E.events.some((e) => e.d === d);
            const on = st.day === d;
            const col = i % 7 === 0 ? ' sun' : i % 7 === 6 ? ' sat' : '';
            return (
              <button
                key={i}
                type="button"
                className={'cal-day' + (d === today ? ' today' : '') + (blank ? ' blank' : '') + (on ? '' : col)}
                aria-label={blank ? undefined : E.month + '月' + d + '日' + (has ? '　予定あり' : '')}
                aria-pressed={on}
                disabled={blank}
                onClick={() => act.pickDay(d)}
              >
                <span>{blank ? '' : d}</span>
                <span className="cal-dot" style={{ background: has ? (on ? 'var(--c-accent-text)' : 'var(--c-accent)') : 'transparent' }} />
              </button>
            );
          })}
        </div>
        <button type="button" className="btn btn-text self-start" style={{ padding: '0 4px' }} onClick={() => act.set({ toast: '本番では公開カレンダー（チームみらいはNotionの公開ページ）につなぎます' })}>公開カレンダーで見る</button>
      </section>
      <section className="stack g10">
        <div className="spread">
          <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 700, letterSpacing: '0.06em' }}>{st.day ? E.month + '月' + st.day + '日の予定' : 'これからの予定'}</h2>
          {!!st.day && <button type="button" className="btn t-link" style={{ padding: 0 }} onClick={() => act.set({ day: 0 })}>これからの予定に戻る</button>}
        </div>
        {dayEvents.map((e) => {
          const past = e.d < today;
          return (
            <div key={e.d + e.title} className="card row g14" style={{ padding: '12px 16px' }}>
              <span className={'ev-badge' + (e.d === today ? ' today' : past ? ' past' : '')}>
                <span className="t-xs">{wd(e.d)}</span>
                <span className="t-bold" style={{ fontSize: 'var(--fs-xl)' }}>{e.d}</span>
              </span>
              <span className="grow stack">
                <span className="t-bold">{e.title}</span>
                <span className="t-sm t-sub">{e.time}　{e.place}</span>
              </span>
              {!!e.mid && !past && (
                <button type="button" className="btn btn-outline-accent t-sm" style={{ padding: '0 14px', fontSize: 'var(--fs-sm)' }} onClick={() => act.openMission(e.mid)}>ミッション</button>
              )}
            </div>
          );
        })}
        {dayEvents.length === 0 && <div className="dashed-light">この日の予定はありません。</div>}
        <p className="t-sm t-sub">予定は仮の値です。</p>
      </section>
    </div>
  );
}
