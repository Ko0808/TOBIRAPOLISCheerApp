import { useCallback } from 'react';
import { readMissionTotals } from '../supabase/content';
import { useLiveData } from './useLiveData';

export function useAchievementCounts(refresh: number) {
  const load = useCallback(async () => {
    void refresh;
    const rows = await readMissionTotals(false);
    return {
      byMission: Object.fromEntries(rows.map((row) => [row.mission_id, row.n])),
      total: rows.reduce((sum, row) => sum + row.n, 0),
    };
  }, [refresh]);
  return useLiveData(load);
}
