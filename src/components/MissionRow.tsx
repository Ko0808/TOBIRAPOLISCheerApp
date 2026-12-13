// ミッションの行（試作の Row8.dc.html）。
import type { MissionCat, MissionView } from '../types';
import { Icon } from './Icon';

const CATEGORY_ICONS: Record<MissionCat, string> = { daily: 'cal', start: 'start', join: 'join', voice: 'voice', make: 'make', buy: 'cart' };

interface Props {
  m: MissionView;
  onOpen: () => void;
  onChallenge: () => void;
}

export function MissionRow({ m, onOpen, onChallenge }: Props) {
  return (
    <div className={'card mrow' + (m.isDoneCard ? ' done' : '')}>
      <button type="button" className="mrow-open" aria-label={`${m.catLabel}、${m.title}の詳細を開く`} title={m.catLabel} onClick={onOpen} />
      <div className="row g8">
        <span className="t-link mrow-category-icon" role="img" aria-label={m.catLabel}><Icon name={CATEGORY_ICONS[m.cat]} size={20} /></span>
        {m.isNewShown && <span className="badge-new">NEW</span>}
        {m.hasPeriod && <span className="t-xs t-sub t-nowrap">{m.period}</span>}
        <span className="push t-md t-bold t-point t-nowrap">{m.ptShow}</span>
      </div>
      <div className="row g8" style={{ alignItems: 'flex-start' }}>
        {m.isFull && <span className="check-dot" aria-hidden="true">✓</span>}
        <span className="t-bold">{m.title}</span>
      </div>
      <div className="row mrow-footer" style={{ flexWrap: 'wrap', gap: '4px 8px' }}>
        <span className="row g8" style={{ minWidth: 0 }}>
          <span className={'t-sm t-bold t-nowrap tone-' + m.statusTone}>{m.statusText}</span>
          {m.isDaily && <span className="t-sm t-sub t-nowrap">{m.countText}</span>}
        </span>
        <span className="push row g6" style={{ flexShrink: 0 }}>
          {m.showChallenge && <button type="button" className="btn btn-primary mrow-action" onClick={onChallenge} style={{ letterSpacing: '0.04em' }}>チャレンジ</button>}
          {m.isStarted && <button type="button" className="btn btn-hi mrow-action" onClick={onOpen} style={{ padding: '0 14px' }}>{m.nextLabel}</button>}
          {m.locked && <span className="t-sm t-sub t-nowrap">はじめの一歩のあと</span>}
        </span>
      </div>
    </div>
  );
}
