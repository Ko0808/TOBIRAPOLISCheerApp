// ランキングと報酬の計算。称号の条件は mock_rewards.json で定義する。
import type { AppState, Mission } from '../types';
import { missionCatalog, mockMissions, mockRanking, mockRewards, mockUser } from '../data';
import { fmt } from './format';

export interface RankRow { name: string; style: string; v: number; n: number; me: boolean }

export function memberRanking(st: AppState) {
  const R = mockRanking;
  const rows: RankRow[] = R.people[st.span].map((p) => ({ name: p.name, style: p.style, v: p.pt, n: p.count, me: false }));
  const f = R.filler;
  for (let k = 0; k < f.count; k++) {
    const v = Math.round(f.base[st.span] * Math.pow(f.decay, k));
    rows.push({ name: 'メンバー' + (k + f.startNumber) + '（仮）', style: f.styles[k % f.styles.length], v, n: Math.max(1, Math.round(v / f.ptPerCount)), me: false });
  }
  let myAch = 0;
  Object.values(st.count).forEach((c) => { myAch += c; });
  const base = R.me[st.span];
  if (st.logged && !st.connected) rows.push({ name: st.name + '（あなた）', style: 'いろいろ', v: base.pt + (st.pt - mockRanking.me.all.pt), n: base.count + myAch, me: true });
  const key = st.rkind === 'pt' ? 'v' : 'n';
  rows.sort((a, b) => b[key] - a[key]);
  const val = (r: RankRow) => (st.rkind === 'pt' ? fmt(r.v) : r.n + '回');
  const meIdx = rows.findIndex((r) => r.me);
  return { rows, val, meIdx };
}

export function missionRanking(all: Mission[], st: AppState) {
  const mult = mockRanking.missionMultiplier[st.span];
  const mr = all.map((m) => ({ title: m.short || m.title, n: Math.round(m.n * mult) + (st.count[m.id] || 0) }));
  mr.sort((a, b) => b.n - a.n);
  const maxN = Math.max(1, mr[0]?.n || 0);
  const total = mr.reduce((s, r) => s + r.n, 0);
  return { rows: mr.slice(0, 8).map((r) => ({ ...r, w: Math.round((r.n / maxN) * 100) + '%' })), total };
}

export function rewardLines(pt: number) {
  const defs = mockRewards.lines;
  const next = defs.find((l) => pt < l.at) || null;
  let prevAt = 0;
  defs.forEach((l) => { if (pt >= l.at) prevAt = l.at; });
  const lines = defs.map((l) => ({
    ...l, got: pt >= l.at, atText: fmt(l.at), state: pt >= l.at ? '届いた' : 'あと ' + fmt(l.at - pt),
    w: Math.round(Math.min(1, pt / l.at) * 100) + '%',
  }));
  return {
    lines,
    nextLineText: next ? fmt(next.at) + 'まで あと' + fmt(next.at - pt) : 'すべて届きました',
    nextLineShort: next ? 'あと' + fmt(next.at - pt) : '',
    lineW: next ? Math.round(((pt - prevAt) / (next.at - prevAt)) * 100) + '%' : '100%',
    barW: Math.min(100, (pt / mockRewards.goal) * 100).toFixed(1) + '%',
  };
}

export interface TitleView { id: string; name: string; how: string; got: boolean; progText: string; w: string }

/** 称号。達成の数（ジャンル別）とお礼の数と累計から計算する。取れていない物も並べる（灰色で出す） */
export function titleList(st: AppState): { list: TitleView[]; current: TitleView | null } {
  const catCount: Record<string, number> = st.connected ? {} : { ...mockUser.achieved };
  let thanks = st.connected ? 0 : mockUser.thanks;
  if (st.logged) {
    const missions = st.connected ? missionCatalog : mockMissions;
    const categories = new Map(missions.map((m) => [m.id, m.cat]));
    for (const [id, count] of Object.entries(st.count)) {
      // admin_approve_help は承認ごとに本人の履歴に help_<申請ID> を1件作る。
      const isThanks = st.connected && id.startsWith('help_');
      if (isThanks) thanks += count;
      const category = categories.get(isThanks ? 'm_help' : id);
      if (category) catCount[category] = (catCount[category] || 0) + count;
    }
  }
  const list = mockRewards.titles.map((t) => {
    const have = !st.logged ? 0 : t.type === 'pt' ? st.pt : t.type === 'thanks' ? thanks : catCount[t.cat || ''] || 0;
    const got = have >= t.need;
    const progText = got ? '取得済み' : t.type === 'pt' ? 'あと ' + fmt(t.need - have) : Math.floor(have) + ' / ' + t.need;
    return { id: t.id, name: t.name, how: t.how, got, progText, w: Math.round(Math.min(1, have / t.need) * 100) + '%' };
  });
  const gotList = list.filter((t) => t.got);
  return { list, current: gotList.length ? gotList[gotList.length - 1] : null };
}
