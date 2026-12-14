// 管理画面に出す数。接続時は実データを取得し、失敗したときはエラーを表示する。
import { useEffect, useState } from 'react';
import { adminApi } from '../supabase/admin';
import type { AdminStats, DailyRow, Participant, PersonRow } from '../supabase/admin-api';

/** データ画面で比べるために、前の期間の分も取る（90日＋90日） */
export const DAILY_SPAN = 180;

export interface AdminView {
  status: 'loading' | 'ready' | 'error';
  summary: { opened: number; anon: number; google: number; achievements: number; thanks: number | null };
  entries: { ref: string; label: string; opened: number; google: number }[];
  depth: { label: string; n: number }[];
  /** 日ごとの数（古い順、DAILY_SPAN 日分） */
  daily: DailyRow[];
  /** 1人ずつの記録（内訳と流れの図）。年代は集めていないため age は null */
  people: PersonRow[];
  participants: { id: string; name: string; google: boolean; ref: string; ach: number; pt: number | null; depth: string; title: string; want: string; x: string; last: string; days: number | null; cats: Record<string, number> }[];
}

const REF_LABEL: Record<string, string> = { A: 'イベント', B: 'X', C: 'YouTube', D: 'Discord' };

const emptyView: AdminView = { status: 'loading', summary: { opened: 0, anon: 0, google: 0, achievements: 0, thanks: null }, entries: [], depth: [], daily: [], people: [], participants: [] };

function liveView(s: AdminStats, ps: Participant[], daily: DailyRow[]): AdminView {
  return {
    status: 'ready',
    daily,
    people: ps.map((p) => ({ id: p.id, ref: p.ref, google: p.google, depth: p.ach > 0 ? 1 : 0, age: null, first: p.first, ach: p.ach, cats: p.cats })),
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
      title: '', want: '', x: '', last: p.last, days: p.days, cats: p.cats,
    })),
  };
}

/** 管理者のときだけ本物を取りに行く */
export function useAdminData(admin: boolean) {
  const [revision, setRevision] = useState(0);
  const [view, setView] = useState<AdminView>(emptyView);
  useEffect(() => {
    if (!admin || !adminApi) return;
    let alive = true;
    const api = adminApi;
    void Promise.all([api.stats(), api.participants(), api.daily(DAILY_SPAN)]).then(([s, ps, dl]) => {
      if (alive) setView(s && ps && dl ? liveView(s, ps, dl) : { ...emptyView, status: 'error' });
    }).catch(() => { if (alive) setView({ ...emptyView, status: 'error' }); });
    return () => { alive = false; };
  }, [admin, revision]);
  return { ...view, reload: () => { setView(emptyView); setRevision((value) => value + 1); } };
}
