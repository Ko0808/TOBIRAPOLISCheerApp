// 報酬（節目で権利が開く案A）と称号。TOBIRA NEKO は外した（12-10）。
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';
import { titleList } from '../logic/ranking';
import { Bar } from '../components/parts';
import { Icon } from '../components/Icon';

export function RewardsScreen() {
  const { st, act, reward } = useApp();
  if (st.logged && st.pointsStatus === 'loading') return <p role="status">報酬と称号を読み込み中…</p>;
  if (st.logged && st.pointsStatus === 'error') {
    return (
      <div className="stack g8 w-760">
        <p role="alert" className="note-warn">報酬と称号を読み込めませんでした。</p>
        <button type="button" className="btn btn-outline self-start" onClick={act.refreshPoints}>再読み込み</button>
      </div>
    );
  }
  const titles = titleList(st);
  return (
    <div className="stack g20 w-760">
      <div className="note-warn">{st.connected ? '報酬の内容や称号の名前、獲得条件は案です。' : '中身と数字は仮の値です。称号の名前は案です。'}</div>
      <section className="stack g10">
        <h2 className="h-section">節目の報酬</h2>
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
      </section>
      <section className="stack g10">
        <h2 className="h-section">称号</h2>
        <div className="t-md t-sub">関わり方の数と深さで称号がもらえます。まだの物も灰色で並べています。</div>
        <div className="title-grid">
          {titles.list.map((t) => (
            <div key={t.id} className={'card title-card' + (t.got ? ' got' : '')}>
              <span className="title-badge" aria-hidden="true"><Icon name="shield" size={22} color={t.got ? 'var(--c-accent-text)' : 'var(--c-sub)'} /></span>
              <span className="grow stack g2" style={{ minWidth: 0 }}>
                <span className="t-bold">{t.name}</span>
                <span className="t-sm t-sub">{t.how}</span>
                {!t.got && <Bar w={t.w} />}
              </span>
              <span className={'t-sm t-bold t-nowrap ' + (t.got ? 't-ok' : 't-sub')}>{st.logged ? t.progText : 'ログインで記録'}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
