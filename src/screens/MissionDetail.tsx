// ミッションの詳細（挑戦の入口）。チャレンジ後の「達成の報告」は MissionReport に分けてある。
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';
import type { MissionView } from '../types';
import { Bar } from '../components/parts';
import { MissionReport } from './MissionReport';
import { EVENT_CODE_MISSION_ID } from '../logic/missions';
import { Timeline } from '../components/Timeline';
import { useAchievementCounts } from '../hooks/useAchievementCounts';
import { supabase } from '../supabase/client';
import { HelpRequest } from '../components/HelpRequest';

export function MissionDetail({ m }: { m: MissionView }) {
  const { act, st, wide } = useApp();
  const available = !st.connected || m.id === EVENT_CODE_MISSION_ID;
  const real = useAchievementCounts(st.history.length);   // 本番はこのミッションの本物の達成の数
  const help = !!supabase && m.id === 'm_help';
  return (
    <section aria-label="ミッションの詳細" className="detail">
      <div className="row g8">
        {!wide && <button type="button" className="btn btn-back" onClick={act.goBack}>‹ もどる</button>}
        <span className="t-kicker">{m.catLabel}</span>
        {m.hasPeriod && <span className="t-sm t-sub">{m.period}</span>}
        {wide && (
          <button type="button" className="btn btn-icon push" aria-label="詳細を閉じる" style={{ fontSize: 'var(--fs-3xl)' }} onClick={act.closeDetail}>×</button>
        )}
      </div>
      <h2 style={{ fontSize: 'var(--fs-2xl)', lineHeight: 1.5, fontWeight: 700, letterSpacing: '0.04em' }}>{m.title}</h2>
      <p className="t-md t-sub">{help ? '手伝った内容を申請すると、運営が確認してポイントとお礼を届けます。' : m.desc}</p>
      <div className="stack g6">
        <div className="spread t-md"><span>進み具合</span><span className="t-bold">{m.progText}</span></div>
        <Bar w={m.progW} />
      </div>
      <dl className="dl">
        <dt>もらえる{POINT_NAME}</dt><dd className="t-bold t-point">{help ? '運営が確認して決定' : m.ptShow}</dd>
        <dt>確かめ方</dt><dd>{m.how}</dd>
        <dt>回数</dt><dd>{help ? '依頼ごとに申請' : m.limitText}</dd>
        <dt>みんなの達成</dt><dd>{real ? (real.byMission[m.id] || 0).toLocaleString('ja-JP') + '回' : m.nText}</dd>
      </dl>
      {m.needLogin && available && <div className="dashed">ゲストでも見られます。チャレンジするとログイン画面に進みます。</div>}
      {!available && !help && <div className="dashed">このミッションは準備中です。</div>}
      {help && <HelpRequest />}
      {m.needX && available && (
        <div className="stack g8" style={{ border: '1.5px solid var(--c-accent)', borderRadius: 12, padding: '10px 14px' }}>
          <span className="t-md">Xのミッションは、Xの連携が必要です。</span>
          <button type="button" className="btn btn-x" onClick={() => act.go('account')}>アカウント管理でXを連携する</button>
        </div>
      )}
      {m.locked && available && <div className="dashed">はじめの一歩をすべて達成すると挑戦できます</div>}
      {m.showChallenge && (
        <button type="button" className="btn btn-lg btn-primary" style={{ letterSpacing: '0.06em' }} onClick={() => act.challenge(m.id)}>{m.challengeLabel}</button>
      )}
      <MissionReport m={m} />
      {m.isFull && <div className="note-ok">✓ {m.fullText}</div>}
      <Timeline missionId={m.id} title="このミッションのみんなの達成" catCount={real ? real.byMission[m.id] || 0 : m.n + (st.count[m.id] || 0)} catLabel="このミッションの達成の数" limit={5} />
    </section>
  );
}
