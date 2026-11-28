// 運営の管理画面（運営アカウントでログインしたときだけ、マイページから入れる）。
import { useApp } from '../state/AppContext';
import { mockStats } from '../data';
import { BackButton } from '../components/parts';

export function AdminScreen() {
  const { st, act } = useApp();
  return (
    <div className="stack g14 w-760">
      <BackButton onClick={() => act.go('mypage')}>マイページ</BackButton>
      <section className="card stack g4 pad">
        <h2 className="t-bold" style={{ fontSize: 'var(--fs-body)' }}>承認待ちの手伝い</h2>
        {mockStats.approvals.map((a) => {
          const ok = !!st.approved[a.id];
          return (
            <div key={a.id} className="row g8 line-item" style={{ justifyContent: 'space-between', minHeight: 'var(--tap-lg)' }}>
              <span className="grow t-md">{a.text}</span>
              <button
                type="button"
                className="btn"
                style={{ padding: '0 14px', fontWeight: 700, background: ok ? 'var(--c-ok-bg)' : 'var(--c-accent)', color: ok ? 'var(--c-ok-text)' : 'var(--c-accent-text)' }}
                onClick={() => act.approve(a.id)}
              >
                {ok ? '承認済み' : '承認する'}
              </button>
            </div>
          );
        })}
      </section>
      <section className="card row g12 pad" style={{ flexWrap: 'wrap' }}>
        <h2 className="t-bold" style={{ fontSize: 'var(--fs-body)' }}>イベントのコード</h2>
        <button type="button" className="btn btn-primary" onClick={act.issueCode}>発行する</button>
        <span className="t-bold" style={{ fontSize: 'var(--fs-3xl)', letterSpacing: '0.1em' }}>{st.issued}</span>
      </section>
      <section className="card stack g8 pad">
        <label htmlFor="admin-feat" className="t-bold">今週の注目ミッション</label>
        <select id="admin-feat" className="select">
          {mockStats.featuredOptions.map((o) => <option key={o}>{o}</option>)}
        </select>
      </section>
      <section className="card stack g8 pad">
        <h2 className="t-bold" style={{ fontSize: 'var(--fs-body)' }}>お知らせとご意見</h2>
        <div className="row g8" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline" onClick={act.postNotice}>見本のお知らせを出す</button>
          <span className="t-md t-sub">届いたご意見 {st.opCount}件</span>
        </div>
      </section>
    </div>
  );
}
