// ログイン・新規登録（任意）。今はどこにもつながず、押すとログインした体（てい）になる。
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';

export function LoginScreen() {
  const { st, act } = useApp();
  return (
    <div className="stack g20" style={{ maxWidth: 420, margin: '0 auto', paddingTop: 8 }}>
      <button type="button" className="btn btn-back" onClick={act.loginBack}>‹ ログインせずに見る</button>
      <div className="stack g6">
        <div className="t-sm t-bold t-link" style={{ letterSpacing: '0.16em' }}>TOBIRAPOLIS</div>
        <h1 style={{ fontSize: 'var(--fs-4xl)', lineHeight: 1.4, fontWeight: 700, letterSpacing: '0.06em' }}>ログイン・新規登録</h1>
        <p className="t-sub">
          {st.pendingId ? 'チャレンジするにはログインが必要です。ログインすると、そのまま続けられます。' : 'ログインすると、応援や参加で' + POINT_NAME + 'がたまります。見るだけならログインはいりません。'}
        </p>
      </div>
      <div className="stack g12">
        <button type="button" className="btn btn-lg btn-x" onClick={() => act.login('X')}>Xでログイン</button>
        <button type="button" className="btn btn-lg btn-surface" onClick={() => act.login('Google')}>Googleでログイン</button>
        <button type="button" className="btn btn-lg btn-discord" onClick={() => act.login('Discord')}>Discordでログイン</button>
        <p className="t-sm t-sub">ほかのログイン方法は、あとでアカウント管理からつなげられます。シミュレーションなので、押してもどこにもログインしません。</p>
        <button type="button" className="btn btn-text self-start" style={{ padding: '0 4px' }} onClick={() => act.login('Discord', true)}>運営アカウントでログイン（デモ）</button>
      </div>
    </div>
  );
}
