// 子猫の広場の匹数。Supabase につながっているときは本物の達成の数（全体とミッションごと）を取る。
// つながっていないとき（デモ）は null を返し、画面は見本の数を使う。自分が達成したら取り直す。
import { useEffect, useState } from 'react';
import { supabase } from '../supabase/client';

export interface AchievementCounts { total: number; byMission: Record<string, number> }

export function useAchievementCounts(refresh: number): AchievementCounts | null {
  const [counts, setCounts] = useState<AchievementCounts | null>(null);
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void supabase.rpc('achievement_counts').then(({ data, error }) => {
      if (!alive || error || !Array.isArray(data)) return;
      const byMission: Record<string, number> = {};
      let total = 0;
      for (const r of data as { mission_id: string; n: number | string }[]) { const n = Number(r.n) || 0; byMission[r.mission_id] = n; total += n; }
      setCounts({ total, byMission });
    }, () => { /* 取れないときは見本の数のまま */ });
    return () => { alive = false; };
  }, [refresh]);
  return counts;
}
