// データ画面（運営）。数字はすべて仮（mock_stats.json）。入口リンク（?ref）の集計にはまだつないでいない。
import { useApp } from '../state/AppContext';
import { mockStats } from '../data';
import { BackButton, Bar } from '../components/parts';

const p1 = (v: number) => (v * 100).toFixed(1) + '%';

export function DataScreen() {
  const { act } = useApp();
  const S = mockStats;
  const kindMax = Math.max(...S.kinds.map((k) => k.n));
  const cross = S.crossRows.map((r) => ({ ...r, n: r.a + r.b + r.c }));
  const crossMax = Math.max(...cross.map((r) => r.n));
  return (
    <div className="stack g14">
      <BackButton onClick={() => act.go('mypage')}>マイページ</BackButton>
      <p className="t-md t-sub">どこから来た人が、どんな関わり方をしているかを自動で集める画面です。アンケートに答えなくても数に入ります。数字は仮の値です。</p>
      <div className="grid-kpi">
        {S.kpis.map((k) => (
          <div key={k.label} className="card kpi">
            <span className="t-sm t-sub">{k.label}</span>
            <span className="kpi-num">{k.v}</span>
            <span className="t-sm t-sub">{k.note}</span>
          </div>
        ))}
      </div>
      <div className="grid-hero">
        <section className="card stack g8 pad">
          <h2 className="t-bold" style={{ fontSize: 'var(--fs-body)' }}>どう関わっているか（今月）</h2>
          {S.kinds.map((k) => (
            <div key={k.label} className="stack g2">
              <div className="spread t-md"><span>{k.label}</span><span className="t-bold">{k.n}回</span></div>
              <Bar w={Math.round((k.n / kindMax) * 100) + '%'} />
            </div>
          ))}
        </section>
        <section className="card stack g8 pad">
          <h2 className="t-bold" style={{ fontSize: 'var(--fs-body)' }}>どこから来た人が、どう関わったか</h2>
          <div className="row t-sm t-sub" style={{ gap: 14 }}>
            <span><span className="sw c-a" /> 応援だけ</span>
            <span><span className="sw c-b" /> 参加まで</span>
            <span><span className="sw c-c" /> 制作まで</span>
          </div>
          {cross.map((r) => (
            <div key={r.key} data-row={r.key} className="stack" style={{ gap: 3, padding: '4px 6px', borderRadius: 8 }}>
              <div className="spread t-md"><span>{r.label}</span><span className="t-bold">{r.n}人</span></div>
              <div className="cross-bar">
                <div style={{ width: p1(r.n / crossMax) }}>
                  <div className="c-a" style={{ width: p1(r.a / r.n) }} />
                  <div className="c-b" style={{ width: p1(r.b / r.n) }} />
                  <div className="c-c" style={{ width: p1(r.c / r.n) }} />
                </div>
              </div>
              <div className="t-xs t-sub">応援だけ {r.a}人　参加まで {r.b}人　制作まで {r.c}人</div>
            </div>
          ))}
          <div className="t-xs t-sub">入口のリンクとミッションの記録から自動で集計。1人を一番深い関わり方で数えます。</div>
        </section>
      </div>
    </div>
  );
}
