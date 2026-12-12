// データ画面の見本の数（日ごと）。本物の admin_daily() が取れないときだけ使う。
// 合計は mock_admin.json の summary（開いた人、Googleでつないだ人、達成）と入口ごとの人数にそろえる。
// 乱数は種を固定しているので、開くたびに同じ形になる。
import type { DailyRow } from '../supabase/admin-api';

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 日本時間の今日から days 日さかのぼった YYYY-MM-DD の並び（古い順） */
export function jstDays(days: number, today = new Date()): string[] {
  const base = new Date(today.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }) + 'T00:00:00Z');
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() - (days - 1 - i));
    return d.toISOString().slice(0, 10);
  });
}

function pick(weights: number[], r: number) {
  const total = weights.reduce((a, b) => a + b, 0);
  let x = r * total;
  for (let i = 0; i < weights.length; i++) { x -= weights[i]; if (x <= 0) return i; }
  return weights.length - 1;
}

export function sampleDaily(
  days: number,
  totals: { opened: number; google: number; achievements: number; entries: { ref: string; opened: number }[] },
): DailyRow[] {
  const r = rng(20261213);
  const ds = jstDays(days);
  // 週末と、イベントの日（だいたい2〜3週に1回）に山ができる。後ろほど少しずつ増える
  const w = ds.map((d, i) => {
    const dow = new Date(d + 'T00:00:00Z').getUTCDay();
    const trend = 0.4 + (i / days) * 1.2;
    const weekend = dow === 0 || dow === 6 ? 1.6 : 1;
    const event = i % 17 === 11 ? 5 : i % 17 === 12 ? 2.2 : 1;
    return trend * weekend * event * (0.7 + r() * 0.6);
  });
  const rows: DailyRow[] = ds.map((day) => ({ day, visitors: 0, newUsers: 0, google: 0, achievements: 0, byRef: {} }));
  const refW = totals.entries.map((e) => e.opened);
  for (let u = 0; u < totals.opened; u++) {
    const i = pick(w, r());
    const ref = totals.entries[pick(refW, r())]?.ref ?? '';
    const row = rows[i];
    row.newUsers++;
    if (u < totals.google) row.google++;
    row.byRef[ref] = (row.byRef[ref] || 0) + 1;
  }
  for (let k = 0; k < totals.achievements; k++) rows[pick(w, r())].achievements++;
  // 来訪者 = その日に初めて来た人 + 前から来ている人のうち戻ってきた人
  let known = 0;
  rows.forEach((row, i) => {
    const back = Math.round(known * (0.05 + w[i] * 0.03) * (0.6 + r() * 0.8));
    row.visitors = row.newUsers + Math.min(known, back);
    known += row.newUsers;
  });
  return rows;
}
