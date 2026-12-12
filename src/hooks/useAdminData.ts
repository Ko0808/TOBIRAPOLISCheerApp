// 管理画面に出す数。Supabase の関数から取れればそれを、取れなければ仮のデータ（mock_admin）を返す。
import { useEffect, useState } from 'react';
import { mockAdmin } from '../data';
import { adminApi } from '../supabase/admin';
import type { AdminStats, Participant } from '../supabase/admin-api';

export interface AdminView {
  live: boolean;
  summary: { opened: number; anon: number; google: number; achievements: number; thanks: number | null };
  entries: { ref: string; label: string; opened: number; google: number }[];
  depth: { label: string; n: number }[];
  participants: { id: string; name: string; google: boolean; ref: string; ach: number; pt: number | null; depth: string; title: string; contact: boolean | null; want: string; x: string; last: string }[];
}

const REF_LABEL: Record<string, string> = Object.fromEntries(mockAdmin.entries.map((e) => [e.ref, e.label]));

function mockView(): AdminView {
  const A = mockAdmin;
  return { live: false, summary: { ...A.summary }, entries: A.entries, depth: A.depth, participants: A.participants };
}

function liveView(s: AdminStats, ps: Participant[]): AdminView {
  return {
    live: true,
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
      title: '', contact: null, want: '', x: '', last: p.last,
    })),
  };
}

/** 管理者のときだけ本物を取りに行く */
export function useAdminData(admin: boolean): AdminView {
  const [view, setView] = useState<AdminView>(mockView);
  useEffect(() => {
    if (!admin || !adminApi) return;
    let alive = true;
    void Promise.all([adminApi.stats(), adminApi.participants()]).then(([s, ps]) => {
      if (alive && s && ps) setView(liveView(s, ps));
    });
    return () => { alive = false; };
  }, [admin]);
  return view;
}
