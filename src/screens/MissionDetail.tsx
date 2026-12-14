// ミッションの詳細（挑戦の入口）。チャレンジ後の「達成の報告」は MissionReport に分けてある。
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';
import type { MissionView } from '../types';
import { Bar } from '../components/parts';
import { MissionReport } from './MissionReport';
import { HelpRequest } from '../components/HelpRequest';

export function MissionDetail({ m }: { m: MissionView }) {
  const { act, wide } = useApp();
  const help = m.flow === 'help';
  return (
    <section aria-label="ミッションの詳細" className="detail">
      <div className="row g8">
        {!wide && <button type="button" className="btn btn-back" onClick={act.goBack}>‹ もどる</button>}
        <span className="t-kicker">{m.catLabel}</span>
        {wide && (
          <button type="button" className="btn btn-icon push" aria-label="詳細を閉じる" style={{ fontSize: 'var(--fs-3xl)' }} onClick={act.closeDetail}>×</button>
        )}
      </div>
      <h2 style={{ fontSize: 'var(--fs-2xl)', lineHeight: 1.5, fontWeight: 700, letterSpacing: '0.04em' }}>{m.title}</h2>
      <p className="t-md t-sub">{help ? '手伝った内容を申請すると、運営が確認してポイントとお礼を届けます。' : m.desc}</p>
      {!help && <div className="stack g6">
        <div className="spread t-md"><span>進み具合</span><span className="t-bold">{m.progText}</span></div>
        <Bar w={m.progW} />
      </div>}
      <dl className="dl">
        <dt>もらえる{POINT_NAME}</dt><dd className="t-bold t-point">{help ? '運営が確認して決定' : m.ptShow}</dd>
        <dt>確かめ方</dt><dd>{m.how}</dd>
        <dt>回数</dt><dd>{help ? '依頼ごとに申請' : '1回'}</dd>
      </dl>
      {!help && m.needLogin && m.showChallenge && <div className="dashed">ゲストでも見られます。チャレンジするとログイン画面に進みます。</div>}
      {help && <HelpRequest />}
      {m.showChallenge && (
        <button type="button" className="btn btn-lg btn-primary" style={{ letterSpacing: '0.06em' }} onClick={() => act.challenge(m.id)}>{m.challengeLabel}</button>
      )}
      <MissionReport m={m} />
      {m.isFull && <div className="note-ok">✓ 達成しました</div>}
    </section>
  );
}
