// みんなの達成のタイムライン（掲示板）。上に子猫の広場を置く。
import { useApp } from '../state/AppContext';
import { mockMissions } from '../data';
import { timeline } from '../logic/timeline';
import { KittenYard } from './KittenYard';
import { POINT_NAME } from '../logic/constants';

export function Timeline({ missionId, title, catCount, catLabel, limit = 8, yard = true }: { missionId?: string; title: string; catCount: number; catLabel: string; limit?: number; yard?: boolean }) {
  const { st } = useApp();
  const rows = timeline(mockMissions, st, missionId, limit);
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
        {rows.length === 0 && <p className="t-sm t-sub">まだ誰も達成していません。</p>}
      </div>
      <p className="t-xs t-sub">ほかの人の名前と時刻は見本です。あなたが達成すると先頭に出ます。</p>
    </section>
  );
}
