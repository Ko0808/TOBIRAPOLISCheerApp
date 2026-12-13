import { useCallback, useState } from 'react';
import { calendarMonth, todayInTokyo } from '../logic/calendar';
import { readEvents } from '../supabase/content';
import { useLiveData } from './useLiveData';

export function useCalendar() {
  const [month, setMonth] = useState(() => todayInTokyo().slice(0, 7));
  const [day, setDay] = useState<string | null>(null);
  const load = useCallback(() => readEvents(calendarMonth(month).from, calendarMonth(month, 1).from), [month]);
  const events = useLiveData(load);
  return {
    month, day, setDay,
    changeMonth: (next: string) => { setDay(null); setMonth(next); },
    events,
  };
}
