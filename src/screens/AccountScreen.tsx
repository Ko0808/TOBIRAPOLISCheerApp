import { useApp } from '../state/AppContext';
import { BackButton } from '../components/parts';

export function AccountScreen() {
  const { st, act } = useApp();
  return (
    <div className="stack g14 w-640">
      <BackButton onClick={() => act.go('mypage')}>マイページ</BackButton>
      {st.logged && <section className="card stack g10 pad-l">
        <h2 className="h-card">ログイン中のアカウント</h2>
        <p>{st.accountEmail}</p>
        <button type="button" className="btn btn-outline self-start" onClick={act.logout}>ログアウト</button>
      </section>}
    </div>
  );
}
