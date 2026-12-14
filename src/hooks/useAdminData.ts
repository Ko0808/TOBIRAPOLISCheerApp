// 管理画面に出す数。接続時は実データを取得し、失敗したときはエラーを表示する。
import { useEffect, useState } from 'react';
import { mockAdmin } from '../data';
import { adminApi } from '../supabase/admin';
import type { AdminStats, DailyRow, Participant, PersonRow } from '../supabase/admin-api';
import { sample } from '../logic/daily-sample';

/** データ画面で比べるために、前の期間の分も取る（90日＋90日） */
export const DAILY_SPAN = 180;

export interface AdminView {
  status: 'demo' | 'loading' | 'ready' | 'error';
  live: boolean;
  summary: { opened: number; anon: number; google: number; achievements: number; thanks: number | null };
  entries: { ref: string; label: string; opened: number; google: number }[];
  depth: { label: string; n: number }[];
  /** 日ごとの数（古い順、DAILY_SPAN 日分）。live が false のときは見本 */
  daily: DailyRow[];
  /** 1人ずつの記録（内訳と流れの図）。live のとき age は null（まだ集めていない） */
  people: PersonRow[];
  participants: { id: string; name: string; google: boolean; ref: string; ach: number; pt: number | null; depth: string; title: string; want: string; x: string; last: string; days: number | null }[];
}

const REF_LABEL: Record<string, string> = Object.fromEntries(mockAdmin.entries.map((e) => [e.ref, e.label]));

const SAMPLE = sample(DAILY_SPAN, { ...mockAdmin.summary, entries: mockAdmin.entries, depth: mockAdmin.depth });

function mockView(): AdminView {
  const A = mockAdmin;
  return { status: 'demo', live: false, summary: { ...A.summary }, entries: A.entries, depth: A.depth, participants: A.participants.map((p, i) => ({ ...p, days: demoDays(p.ach, i) })), daily: SAMPLE.daily, people: SAMPLE.people };
}

/** 見本の「来た日数」。達成が多い人ほど多く来た形にする（同じ人は毎回同じ数） */
const demoDays = (ach: number, i: number) => (ach === 0 ? 1 + (i % 2) : Math.min(28, Math.round(ach * 0.6) + 1 + (i % 3)));

function liveView(s: AdminStats, ps: Participant[], daily: DailyRow[]): AdminView {
  return {
    status: 'ready',
    live: true,
    daily,
    people: ps.map((p) => ({ id: p.id, ref: p.ref, google: p.google, depth: p.ach > 0 ? 1 : 0, age: null, first: p.first, ach: p.ach })),
    summary: { opened: s.opened, anon: s.anon, google: s.google, achievements: s.achievements, thanks: null },
    entries: ['A', 'B', 'C', 'D', ''].map((ref) => {
      const e = s.entries.find((x) => x.ref === ref);
      return { ref, label: REF_LABEL[ref] || '入口なし（直接）', opened: e?.opened || 0, google: e?.google || 0 };
    }),
    depth: [
      { label: '開いただけ', n: Math.max(0, s.opened - s.achievers) },
      { label: '達成まで', n: s.achievers },
    ],
    participants: ps.map((p) => ({
      id: p.id, name: p.name, google: p.google, ref: p.ref, ach: p.ach, pt: p.pt, depth: p.ach > 0 ? '達成あり' : '開いただけ',
      title: '', want: '', x: '', last: p.last, days: p.days,
    })),
  };
}

/** 管理者のときだけ本物を取りに行く */
export function useAdminData(admin: boolean): AdminView {
  const [view, setView] = useState<AdminView>(() => ({ ...mockView(), status: adminApi ? 'loading' : 'demo' }));
  useEffect(() => {
    if (!admin || !adminApi) return;
    let alive = true;
    const api = adminApi;
    void Promise.all([api.stats(), api.participants(), api.daily(DAILY_SPAN)]).then(([s, ps, dl]) => {
      if (alive) setView(s && ps && dl ? liveView(s, ps, dl) : { ...mockView(), status: 'error' });
    }).catch(() => { if (alive) setView({ ...mockView(), status: 'error' }); });
    return () => { alive = false; };
  }, [admin]);
  return view;
}
