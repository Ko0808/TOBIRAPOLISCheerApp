import type { SiteEvent } from '../supabase/content';

export const TOKYO = 'Asia/Tokyo';
const tokyoDate = new Intl.DateTimeFormat('sv-SE', { timeZone: TOKYO, year: 'numeric', month: '2-digit', day: '2-digit' });

export function todayInTokyo(now = new Date()) {
  return tokyoDate.format(now);
}

export function calendarMonth(month: string, offset = 0) {
  const [year, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(year, m - 1 + offset, 1));
  const last = new Date(Date.UTC(year, m + offset, 0));
  const key = first.toISOString().slice(0, 7);
  const cells = Array.from({ length: Math.ceil((first.getUTCDay() + last.getUTCDate()) / 7) * 7 }, (_, index) => {
    const day = index - first.getUTCDay() + 1;
    return day >= 1 && day <= last.getUTCDate() ? key + '-' + String(day).padStart(2, '0') : null;
  });
  return { key, from: key + '-01', year: first.getUTCFullYear(), month: first.getUTCMonth() + 1, cells };
}

export function eventTime(event: SiteEvent) {
  return event.starts_at.slice(0, 5) + '〜' + (event.ends_at?.slice(0, 5) ?? '');
}
