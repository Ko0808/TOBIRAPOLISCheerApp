// 報酬（節目で権利が開く案A）。
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';
import { Bar } from '../components/parts';

export function RewardsScreen() {
  const { reward } = useApp();
  return (
    <div className="stack g14 w-760">
      <div className="note-warn">中身と数字は仮の値です。</div>
      <div className="stack g10">
        <div className="t-md t-sub">累計の{POINT_NAME}が節目に届くと、権利が開きます。ポイントは減りません。</div>
        {reward.lines.map((l) => (
          <div key={l.at} className="card stack g6 pad" style={{ background: l.got ? 'var(--c-ok-bg)' : undefined }}>
            <div className="row g10" style={{ alignItems: 'baseline' }}>
              <span className="t-bold" style={{ fontSize: 'var(--fs-xl)', letterSpacing: '0.02em' }}>{l.atText}</span>
              <span className={'push t-md t-bold ' + (l.got ? 't-ok' : 't-sub')}>{l.state}</span>
            </div>
            <div className="t-bold">{l.title}</div>
            <div className="t-sm t-sub">{l.note}</div>
            <Bar w={l.w} />
          </div>
        ))}
      </div>
    </div>
  );
}
