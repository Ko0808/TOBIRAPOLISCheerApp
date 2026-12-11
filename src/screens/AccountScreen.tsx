// アカウント管理（アイコン、表示名、生年月日、連携、削除）。
import { useApp } from '../state/AppContext';
import type { LoginVia } from '../types';
import { BackButton } from '../components/parts';
import { Avatar } from './MypageScreen';

// ログインは Google だけ。X はXのミッションを確かめるための連携として残す（Discord の連携は提出後）
const LINKS: LoginVia[] = ['Google', 'X'];

export function AccountScreen() {
  const { st, act } = useApp();
  if (st.connected) {
    return (
      <div className="stack g14 w-640">
        <BackButton onClick={() => act.go('mypage')}>マイページ</BackButton>
        {st.logged && (
          <section className="card stack g10 pad-l">
            <h2 className="h-card">ログイン中のアカウント</h2>
            <p>{st.accountEmail}</p>
            <button type="button" className="btn btn-outline self-start" onClick={act.logout}>ログアウト</button>
          </section>
        )}
      </div>
    );
  }
  const linkedCount = LINKS.filter((k) => st.via === k || st.linked[k]).length;
  return (
    <div className="stack g14 w-640">
      <BackButton onClick={() => act.go('mypage')}>マイページ</BackButton>
      <section className="card stack g10 pad-l">
        <div className="row g14">
          <Avatar big />
          <div className="grow stack g2">
            <span className="t-md t-bold">アイコン（任意）</span>
            <span className="t-sm t-sub">設定しないと名前の頭文字になります</span>
          </div>
        </div>
        <div className="row g8">
          <label className="btn btn-outline grow" style={{ cursor: 'pointer', position: 'relative' }}>
            画像を選ぶ
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => act.pickAvatar(e.target.files?.[0])} />
          </label>
          <button type="button" className="btn btn-outline grow" onClick={() => act.set({ avatar: '' })}>頭文字に戻す</button>
        </div>
      </section>
      <section className="card pad-l" style={{ display: 'grid', gap: 8 }}>
        <label htmlFor="acc-name" className="label">表示名</label>
        <div className="row g8">
          <input id="acc-name" type="text" className="input grow" value={st.nameDraft} onChange={(e) => act.set({ nameDraft: e.target.value })} />
          <button type="button" className="btn btn-primary" style={{ padding: '0 18px' }} onClick={act.saveName}>保存</button>
        </div>
        <label htmlFor="acc-birth" className="label" style={{ marginTop: 4 }}>生年月日（任意）</label>
        <input id="acc-birth" type="date" className="input" value={st.birth} onChange={(e) => act.set({ birth: e.target.value })} />
        <span className="t-sm t-sub">他の人には見せません。年代ごとの集計にだけ使います。</span>
      </section>
      <section className="card stack g6 pad-l">
        <h2 className="t-bold" style={{ fontSize: 'var(--fs-body)' }}>アカウント連携</h2>
        <span className="t-sm t-sub">ログインには Google アカウントを使います。Xのミッションには、Xの連携が必要です（Xではログインしません）。YouTubeの登録とコメントは、Googleで確かめます。</span>
        {LINKS.map((n) => {
          const isLogin = st.logged && st.via === n;
          const on = isLogin || !!st.linked[n];
          return (
            <div key={n} className="row line-item" style={{ flexWrap: 'wrap', gap: '4px 8px', minHeight: 'var(--tap-lg)', padding: '4px 0' }}>
              <span className="t-bold" style={{ flex: '1 1 auto', minWidth: 0 }}>{n === 'Google' ? 'Google（YouTube）' : n}</span>
              <span className={'t-sm ' + (on ? 't-ok' : 't-sub')}>{isLogin ? 'ログインに使用中' : on ? '連携済み' : '未連携'}</span>
              <button
                type="button"
                className={'btn ' + (on ? 'btn-outline' : 'btn-primary')}
                style={{ padding: '0 14px', fontWeight: 400, border: '1.5px solid var(--c-strong)' }}
                disabled={isLogin || (on && linkedCount <= 1)}
                onClick={() => act.flipLink(n)}
              >
                {on ? '解除' : '連携する'}
              </button>
            </div>
          );
        })}
      </section>
      <button type="button" className="btn btn-danger-outline self-start" style={{ padding: '0 14px' }} onClick={() => act.set({ delOpen: true })}>アカウントを削除する</button>
    </div>
  );
}
