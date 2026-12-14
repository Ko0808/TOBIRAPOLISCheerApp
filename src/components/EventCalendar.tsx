import { WEEKDAYS } from '../logic/constants';
import { calendarMonth, todayInTokyo } from '../logic/calendar';
import type { SiteEvent } from '../supabase/content';

export function EventCalendar({ month, selected, events, onMonth, onDay }: {
  month: string; selected: string | null; events: SiteEvent[];
  onMonth: (month: string) => void; onDay: (day: string) => void;
}) {
  const view = calendarMonth(month);
  const today = todayInTokyo();
  return (
    <section className="card stack g8 pad ev-calendar">
      <div className="spread">
        <button type="button" className="btn btn-icon" aria-label="前の月" onClick={() => onMonth(calendarMonth(month, -1).key)}>‹</button>
        <h2 className="h-card">{view.year}年{view.month}月</h2>
        <button type="button" className="btn btn-icon" aria-label="次の月" onClick={() => onMonth(calendarMonth(month, 1).key)}>›</button>
      </div>
      <div className="mcal" role="group" aria-label={view.month + '月のカレンダー'}>
        {WEEKDAYS.map((day) => <div key={day} className="mcal-wd">{day}</div>)}
        {view.cells.map((day, index) => {
          if (!day) return <div key={index} className="mcal-cell blank" aria-hidden="true" />;
          const entries = events.filter((event) => event.day === day);
          return (
            <button key={day} type="button" className={'mcal-cell' + (day === today ? ' today' : '')}
              aria-pressed={selected === day} onClick={() => onDay(day)} aria-label={day + entries.map((event) => '、' + event.title).join('')}>
              <span className="mcal-num">{Number(day.slice(8))}</span>
              {entries.slice(0, 2).map((event) => <span key={event.id} className="mcal-ev">{event.starts_at.slice(0, 5)} {event.title}</span>)}
              {entries.length > 2 && <span className="mcal-more">ほか{entries.length - 2}件</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
