// ミッションの行（試作の Row8.dc.html）。
import type { MissionView } from '../types';

interface Props {
  m: MissionView;
  onOpen: () => void;
  onChallenge: () => void;
}

export function MissionRow({ m, onOpen, onChallenge }: Props) {
  return (
    <div className={'card mrow' + (m.isDoneCard ? ' done' : '')}>
      <div className="row g8">
        <span className="t-xs t-bold t-link t-nowrap" style={{ letterSpacing: '0.08em' }}>{m.catLabel}</span>
        {m.isNewShown && <span className="badge-new">NEW</span>}
        {m.hasPeriod && <span className="t-xs t-sub t-nowrap">{m.period}</span>}
        <span className="push t-md t-bold t-point t-nowrap">{m.ptShow}</span>
      </div>
      <div className="row g8" style={{ alignItems: 'flex-start' }}>
        {m.isFull && <span className="check-dot" aria-hidden="true">✓</span>}
        <span className="t-bold">{m.title}</span>
      </div>
      <div className="row" style={{ flexWrap: 'wrap', gap: '4px 8px' }}>
        <span className="row g8" style={{ minWidth: 0 }}>
          <span className={'t-sm t-bold t-nowrap tone-' + m.statusTone}>{m.statusText}</span>
          {m.isDaily && <span className="t-sm t-sub t-nowrap">{m.countText}</span>}
        </span>
        <span className="push row g6" style={{ flexShrink: 0 }}>
          <button type="button" className="btn btn-text" onClick={onOpen}>くわしく</button>
          {m.showChallenge && <button type="button" className="btn btn-primary" onClick={onChallenge} style={{ letterSpacing: '0.04em' }}>チャレンジ</button>}
          {m.isStarted && <button type="button" className="btn btn-hi" onClick={onOpen} style={{ padding: '0 14px' }}>{m.nextLabel}</button>}
          {m.locked && <span className="t-sm t-sub t-nowrap">はじめの一歩のあと</span>}
        </span>
      </div>
    </div>
  );
}
