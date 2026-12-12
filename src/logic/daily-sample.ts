// データ画面の見本の数。本物の admin_daily() と admin_participants() が取れないときだけ使う。
// 1人ずつの見本（入口、登録、深さ、年齢層、初めて来た日）を作り、日ごとの数はそこから数える。
// 合計は mock_admin.json の summary と depth と入口ごとの人数にそろえる。乱数は種を固定しているので、開くたびに同じ形になる。
import type { DailyRow, HistoryRow, PersonRow } from '../supabase/admin-api';

export function rng(seed: number) {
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

export const AGE_BANDS = ['〜18歳', '19〜22歳', '23〜29歳', '30代', '40代〜', '答えていない'];
/** 入口ごとの年齢層のかたより（見本）。並びは AGE_BANDS と同じ */
const AGE_W: Record<string, number[]> = {
  A: [1, 3, 4, 3, 2, 2], B: [1, 3, 5, 3, 1, 2], C: [4, 5, 3, 1, 1, 2], D: [2, 4, 4, 2, 1, 1], '': [1, 1, 2, 2, 2, 3],
};
/** 入口ごとの深く関わりやすさ（見本）。イベントのページと Discord から来た人は参加まで行きやすい */
const DEPTH_BONUS: Record<string, number> = { A: 0.35, B: 0, C: -0.1, D: 0.45, '': -0.2 };

export interface Totals {
  opened: number; google: number; achievements: number;
  entries: { ref: string; opened: number }[];
  depth: { n: number }[];
}

export function sample(days: number, t: Totals): { daily: DailyRow[]; people: PersonRow[] } {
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
  // 入口は入口ごとの人数どおりに配る
  const refs = t.entries.flatMap((e) => Array.from({ length: e.opened }, () => e.ref)).slice(0, t.opened);
  while (refs.length < t.opened) refs.push('');
  const ppl = refs.map((ref, k) => ({ k, ref, day: pick(w, r()), score: r() + (DEPTH_BONUS[ref] ?? 0), age: AGE_BANDS[pick(AGE_W[ref] || AGE_W[''], r())] }));
  // 深さは depth の人数どおりに、score の高い人から深くする（[開いただけ, 応援, 参加, 制作]）
  const [, d1 = 0, d2 = 0, d3 = 0] = t.depth.map((x) => x.n);
  const byScore = [...ppl].sort((a, b) => b.score - a.score);
  const depthOf = new Map<number, number>();
  byScore.forEach((p, i) => depthOf.set(p.k, i < d3 ? 3 : i < d3 + d2 ? 2 : i < d3 + d2 + d1 ? 1 : 0));
  // 達成した人はみな Google でつないでいる（コードの記録は Google でつないだ人だけ）。残りの登録は開いただけの人から
  const achievers = d1 + d2 + d3;
  const rest = byScore.slice(achievers).sort(() => r() - 0.5).slice(0, Math.max(0, t.google - achievers)).map((p) => p.k);
  const googleSet = new Set([...byScore.slice(0, achievers).map((p) => p.k), ...rest]);
  // 達成の数は summary の合計を、深い人ほど多く配る
  const achOf = new Map<number, number>();
  const achW = byScore.slice(0, achievers).map((p) => depthOf.get(p.k)!);
  byScore.slice(0, achievers).forEach((p) => achOf.set(p.k, 1));
  for (let n = achievers; n < t.achievements; n++) {
    const p = byScore[pick(achW.map((d) => d * d), r())];
    achOf.set(p.k, (achOf.get(p.k) || 0) + 1);
  }
  const people: PersonRow[] = ppl.map((p) => ({
    id: 's' + p.k, ref: p.ref, google: googleSet.has(p.k), depth: depthOf.get(p.k) || 0,
    age: p.age, first: ds[p.day], ach: achOf.get(p.k) || 0,
  }));

  const rows: DailyRow[] = ds.map((day) => ({ day, visitors: 0, visitorsGoogle: 0, newUsers: 0, google: 0, achievements: 0, achievementsGoogle: 0, byRef: {} }));
  people.forEach((p, k) => {
    const i0 = ppl[k].day;
    const row = rows[i0];
    row.newUsers++;
    if (p.google) row.google++;
    row.byRef[p.ref] = (row.byRef[p.ref] || 0) + 1;
    // 来訪：初めての日は必ず。そのあとは深い人ほどよく戻る
    const back = [0.03, 0.12, 0.2, 0.3][p.depth] + (p.google ? 0.03 : 0);
    for (let i = i0; i < days; i++) {
      if (i === i0 || r() < back * Math.min(2.5, w[i])) {
        rows[i].visitors++;
        if (p.google) rows[i].visitorsGoogle++;
      }
    }
    // 達成：初めて来た日より後の日に
    for (let n = 0; n < p.ach; n++) {
      const i = i0 + pick(w.slice(i0), r());
      rows[i].achievements++;
      rows[i].achievementsGoogle++;
    }
  });
  return { daily: rows, people };
}

/** 参加者のマイページの見本：達成の履歴。ミッションの一覧から、その人の達成の数だけ選ぶ */
export function sampleHistory(id: string, ach: number, missions: { id: string; title: string; pt: number }[]): HistoryRow[] {
  const seed = [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
  const r = rng(seed);
  const ds = jstDays(75);
  const out: HistoryRow[] = [];
  for (let n = 0; n < ach; n++) {
    const m = missions[Math.floor(r() * missions.length)];
    out.push({ mission: m.id, title: m.title, pt: m.pt, at: ds[Math.floor(Math.pow(r(), 0.7) * ds.length)] });
  }
  return out.sort((a, b) => a.at.localeCompare(b.at));
}
