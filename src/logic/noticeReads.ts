import type { AppState } from '../types';

function storageKey(accountId: string | null) {
  return 'tobira.notices.read.' + (accountId ?? 'guest');
}

export function noticeKeys(st: AppState) {
  return [...st.notices.map((item) => 'notice:' + item.id), ...st.helpNotifications.map((item) => 'thanks:' + item.id)];
}

export function readNoticeKeys(accountId: string | null): Set<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey(accountId)) ?? '[]');
    if (Array.isArray(stored)) return new Set(stored.filter((key) => typeof key === 'string'));
  } catch { /* ストレージが利用できないときは未読として扱う */ }
  return new Set();
}

export function markNoticesRead(accountId: string | null, keys: string[]) {
  if (!keys.length) return;
  try {
    const read = readNoticeKeys(accountId);
    keys.forEach((key) => { read.delete(key); read.add(key); });
    localStorage.setItem(storageKey(accountId), JSON.stringify([...read].slice(-400)));
  } catch { /* ストレージが利用できなくてもお知らせは表示する */ }
}
