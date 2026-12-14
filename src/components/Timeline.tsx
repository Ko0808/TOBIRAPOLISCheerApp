import { useCallback } from 'react';
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';
import { supabase } from '../supabase/client';
import { useLiveData } from '../hooks/useLiveData';
import { DataStatus } from './DataStatus';

export function Timeline({ limit = 8 }: { limit?: number }) {
  const { st } = useApp();
  const load = useCallback(async () => {
    void st.history.length;
    if (!supabase) throw new Error('Supabase is not configured');
    const { data, error } = await supabase.rpc('recent_achievements', { p_mission: null, p_limit: limit });
    if (error) throw error;
    return data as { title: string; day: string; pt: number }[];
  }, [limit, st.history.length]);
  const feed = useLiveData(load);
  return <section className="card stack g10 pad" aria-label="みんなの達成">
    <h2 className="h-card">みんなの達成</h2>
    <DataStatus status={feed.status} label="達成履歴" retry={feed.reload} />
    {feed.data?.length === 0 && <p>まだ達成がありません。</p>}
    <div className="timeline">
      {feed.data?.map((row, i) => <div key={i} className="timeline-row">
        <span>参加者が「{row.title}」を達成</span>
        <time className="t-sm t-sub" dateTime={row.day}>{row.day}</time>
        <span className="t-sm t-point t-bold">+{row.pt}{POINT_NAME}</span>
      </div>)}
    </div>
  </section>;
}
