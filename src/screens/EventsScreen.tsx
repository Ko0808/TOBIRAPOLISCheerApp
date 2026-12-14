import { EventCalendar } from '../components/EventCalendar';
import { DataStatus } from '../components/DataStatus';
import { useCalendar } from '../hooks/useCalendar';
import { eventTime, todayInTokyo } from '../logic/calendar';
import { useApp } from '../state/AppContext';

export function EventsScreen() {
  const { act, byId } = useApp();
  const { month, day, setDay, changeMonth, events } = useCalendar();
  const all = events.data ?? [];
  const rows = all.filter((event) => day === null || event.day === day);
  return (
    <div className="events-layout">
      <EventCalendar month={month} selected={day} events={all} onMonth={changeMonth}
        onDay={(value) => setDay(day === value ? null : value)} />
      <section className="stack g10">
        <div className="spread">
          <h2 className="h-section">{day ? Number(day.slice(8)) + '日の予定' : '今月の予定'}</h2>
          {day && <button type="button" className="btn btn-text" onClick={() => setDay(null)}>今月の予定</button>}
        </div>
        <DataStatus status={events.status} label="予定" retry={events.reload} />
        {events.status === 'ready' && rows.length === 0 && <p className="t-sub">予定はありません。</p>}
        {rows.map((event) => {
          const missionId = event.mission_id;
          return (
          <article key={event.id} className="card row g14 pad">
            <time dateTime={event.day} className="ev-badge">{Number(event.day.slice(8))}日</time>
            <div className="grow stack">
              <strong>{event.title}</strong>
              <span className="t-sm t-sub">{eventTime(event)}　{event.place}</span>
            </div>
            {event.day >= todayInTokyo() && missionId && byId[missionId] && (
              <button type="button" className="btn btn-outline" onClick={() => act.openMission(missionId)}>ミッション</button>
            )}
          </article>
          );
        })}
      </section>
    </div>
  );
}
