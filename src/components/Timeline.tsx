// みんなの達成のタイムライン（掲示板）。上に子猫の広場を置く。
import { useApp } from '../state/AppContext';
import { mockMissions } from '../data';
import { timeline } from '../logic/timeline';
import { KittenYard } from './KittenYard';
import { POINT_NAME } from '../logic/constants';
import { supabase } from '../supabase/client';
import { useEffect, useState } from 'react';
import type { TimelineRow } from '../logic/timeline';

export function Timeline({ missionId, title, catCount, catLabel, limit = 8, yard = true }: { missionId?: string; title: string; catCount: number; catLabel: string; limit?: number; yard?: boolean }) {
  const { st } = useApp();
  const feedKey = (missionId || '') + ':' + limit;
  const [feed, setFeed] = useState<{ key: string; rows: TimelineRow[]; error: boolean } | null>(null);
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void supabase.rpc('recent_achievements', { p_mission: missionId || null, p_limit: limit }).then(({ data, error }) => {
      if (!alive) return;
      if (error || !Array.isArray(data)) { setFeed({ key: feedKey, rows: [], error: true }); return; }
      setFeed({ key: feedKey, error: false, rows: data.map((r, i) => ({ key: String(i), who: '参加者', mission: r.title, missionId: r.mission_id, ago: r.day, me: false, pt: String(r.pt) })) });
    }, () => { if (alive) setFeed({ key: feedKey, rows: [], error: true }); });
    return () => { alive = false; };
  }, [missionId, limit, feedKey, st.history.length]);
  const currentFeed = feed?.key === feedKey ? feed : null;
  const rows = supabase ? currentFeed?.rows ?? [] : timeline(mockMissions, st, missionId, limit);
  return (
    <section className="card stack g10 pad" aria-label={title}>
      <h2 className="h-card">{title}</h2>
      {yard && <KittenYard count={catCount} cap={missionId ? 8 : 14} label={catLabel} />}
      <div className="timeline" aria-live="polite">
        {rows.map((r) => (
          <div key={r.key} className={'timeline-row' + (r.me ? ' me' : '')}>
            <span className="t-md"><b>{r.who}</b> が「{r.mission}」を達成</span>
            <span className="t-sm t-sub t-nowrap">{r.ago}</span>
            <span className="t-sm t-point t-bold">+{r.pt}{POINT_NAME}</span>
          </div>
        ))}
        {supabase && !currentFeed ? <p role="status" className="t-sm t-sub">達成を読み込んでいます…</p> : currentFeed?.error ? <p role="alert" className="t-sm t-sub">達成を取得できませんでした。</p> : rows.length === 0 && <p className="t-sm t-sub">まだ誰も達成していません。</p>}
      </div>
      <p className="t-xs t-sub">{supabase ? '参加者の名前を伏せて表示しています。日付は日本時間です。' : 'ほかの人の名前と時刻は見本です。あなたが達成すると先頭に出ます。'}</p>
    </section>
  );
}
