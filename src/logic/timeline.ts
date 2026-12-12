// みんなの達成のタイムラインと、子猫の数のもとになる達成数。
// ほかの人の達成はまだ読めないので見本（決まった式で作る仮の行）。自分がこの画面で達成した分は先頭に本物を足す。
import type { AppState, Mission } from '../types';
import { mockRanking, mockUser } from '../data';

export interface TimelineRow { key: string; who: string; mission: string; missionId: string; ago: string; me: boolean; pt: string }

/** 自分の達成の合計（ランキングの「達成した数」と同じ数え方） */
export function myAchievementTotal(st: AppState) {
  let mine = 0;
  Object.values(st.count).forEach((c) => { mine += c; });
  return st.connected ? mine : mockRanking.me.all.count + mine;
}

const AGO = ['1分前', '3分前', '6分前', '12分前', '25分前', '40分前', '1時間前', '1時間前', '2時間前', '3時間前', '5時間前', '昨日', '昨日', '昨日'];

/** みんなの達成（新しい順）。missionId を渡すとそのミッションだけ */
export function timeline(all: Mission[], st: AppState, missionId?: string, limit = 8): TimelineRow[] {
  const f = mockRanking.filler;
  const names = [...mockRanking.people.month, ...mockRanking.people.all].map((p) => p.name)
    .concat(Array.from({ length: 12 }, (_, k) => 'メンバー' + (k + f.startNumber) + '（仮）'))
    .filter((n, i, a) => a.indexOf(n) === i);
  // 人気のミッションほど多く出る（みんなの達成数 n の重み）
  const pool = all.filter((m) => m.n > 0);
  const weight = pool.reduce((s, m) => s + m.n, 0) || 1;
  const pick = (r: number) => { let acc = 0; for (const m of pool) { acc += m.n / weight; if (r < acc) return m; } return pool[pool.length - 1]; };
  const others: TimelineRow[] = [];
  for (let i = 0; others.length < 40 && i < 400; i++) {
    const h = Math.sin(i * 12.9898 + 4.1) * 43758.5453; const r = h - Math.floor(h);   // 決まった並びの乱数
    const m = missionId ? pool.find((x) => x.id === missionId) : pick(r);
    if (!m) break;
    const who = names[(i * 7 + (missionId ? missionId.length : 0) + 3) % names.length] ?? 'メンバー（仮）';
    others.push({ key: 'o' + i, who, mission: m.short || m.title, missionId: m.id, ago: AGO[Math.min(AGO.length - 1, Math.floor(others.length * (missionId ? 2.2 : 0.9)))], me: false, pt: String(m.pt) });
  }
  // この画面を開いてから自分が達成した分（履歴の先頭の増えた分）
  const fresh = Math.max(0, st.history.length - (st.connected ? 0 : mockUser.history.length));
  const mineRows: TimelineRow[] = st.logged ? st.history.slice(0, Math.min(fresh, 5)).map((h, i) => {
    const m = all.find((x) => h.title.startsWith(x.title) || h.title.startsWith(x.short || '\u0000'));
    return { key: 'me' + i + h.t, who: st.name + '（あなた）', mission: h.title, missionId: m?.id ?? '', ago: 'たった今', me: true, pt: h.pt };
  }).filter((r) => !missionId || r.missionId === missionId) : [];
  return [...mineRows, ...others].slice(0, limit);
}
