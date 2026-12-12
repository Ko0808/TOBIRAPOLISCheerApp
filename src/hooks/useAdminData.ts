// 管理画面に出す数。Supabase の関数から取れればそれを、取れなければ仮のデータ（mock_admin）を返す。
import { useEffect, useState } from 'react';
import { mockAdmin } from '../data';
import { adminApi } from '../supabase/admin';
import type { AdminStats, DailyRow, Participant } from '../supabase/admin-api';
import { sampleDaily } from '../logic/daily-sample';

/** データ画面で比べるために、前の期間の分も取る（90日＋90日） */
export const DAILY_SPAN = 180;

export interface AdminView {
  live: boolean;
  summary: { opened: number; anon: number; google: number; achievements: number; thanks: number | null };
  entries: { ref: string; label: string; opened: number; google: number }[];
  depth: { label: string; n: number }[];
  /** 日ごとの数（古い順、DAILY_SPAN 日分）。live が false のときは見本 */
  daily: DailyRow[];
  participants: { id: string; name: string; google: boolean; ref: string; ach: number; pt: number | null; depth: string; title: string; want: string; x: string; last: string }[];
}

const REF_LABEL: Record<string, string> = Object.fromEntries(mockAdmin.entries.map((e) => [e.ref, e.label]));

const SAMPLE = sampleDaily(DAILY_SPAN, { ...mockAdmin.summary, entries: mockAdmin.entries });

function mockView(): AdminView {
  const A = mockAdmin;
  return { live: false, summary: { ...A.summary }, entries: A.entries, depth: A.depth, participants: A.participants, daily: SAMPLE };
}

function liveView(s: AdminStats, ps: Participant[], daily: DailyRow[]): AdminView {
  return {
    live: true,
    daily,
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
      title: '', want: '', x: '', last: p.last,
    })),
  };
}

/** 管理者のときだけ本物を取りに行く */
export function useAdminData(admin: boolean): AdminView {
  const [view, setView] = useState<AdminView>(mockView);
  useEffect(() => {
    if (!admin || !adminApi) return;
    let alive = true;
    const api = adminApi;
    void Promise.all([api.stats(), api.participants(), api.daily(DAILY_SPAN)]).then(([s, ps, dl]) => {
      if (alive && s && ps && dl) setView(liveView(s, ps, dl));
    });
    return () => { alive = false; };
  }, [admin]);
  return view;
}
