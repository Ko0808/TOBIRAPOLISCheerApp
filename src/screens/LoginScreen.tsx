import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword, GoogleAuthProvider, reload, sendEmailVerification,
  signInWithEmailAndPassword, signInWithPopup, type Auth,
} from 'firebase/auth';
import { firebaseAuth, firebaseEmulator } from '../firebase/client';
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';
import { supabase } from '../supabase/client';

function loginError(error: unknown) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'メールアドレスとパスワードを確認してください。';
    case 'auth/email-already-in-use':
      return 'このメールアドレスは登録済みです。ログインしてください。';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'パスワードが短いか、設定された条件を満たしていません。';
    case 'auth/popup-blocked':
      return 'ポップアップを許可してから、もう一度お試しください。';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Googleログインを閉じました。';
    case 'auth/account-exists-with-different-credential':
      return 'このメールアドレスは別の方法で登録済みです。以前と同じ方法でログインしてください。';
    case 'auth/too-many-requests':
      return '時間をおいてから、もう一度お試しください。';
    default:
      return 'ログインを完了できませんでした。もう一度お試しください。';
  }
}

function FirebaseLogin({ auth }: { auth: Auth }) {
  const { st, act } = useApp();
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function run(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try { await action(); }
    catch (error) { setError(loginError(error)); }
    finally { setBusy(false); }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void run(async () => {
      if (!signup) {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(user);
        setNotice('確認メールを送信しました。');
      }
      setPassword('');
    });
  }

  const verify = () => run(async () => {
    const user = auth.currentUser;
    if (!user) return;
    await reload(user);
    if (!user.emailVerified) { setError('メールアドレスの確認がまだ完了していません。'); return; }
    await user.getIdToken(true);
  });
  const resend = () => run(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    setNotice('確認メールを送信しました。');
  });

  if (!st.authReady) return <p role="status" className="t-sub">ログイン状態を確認しています…</p>;
  return (
    <div className="stack g12">
      {st.accountId && !st.logged ? (
        <>
          <p>確認メールのリンクを開いてから、この画面に戻ってください。</p>
          <p className="t-sm t-sub">{st.accountEmail}</p>
          <button type="button" className="btn btn-lg btn-primary" disabled={busy} onClick={verify}>メールを確認しました</button>
          <button type="button" className="btn btn-outline" disabled={busy} onClick={resend}>確認メールを再送</button>
          <button type="button" className="btn btn-text self-start" disabled={busy} onClick={act.logout}>別のアカウントを使う</button>
        </>
      ) : (
        <>
          <button type="button" className="btn btn-lg btn-surface" disabled={busy} onClick={() => run(() => signInWithPopup(auth, new GoogleAuthProvider()))}>
            Googleでログイン
          </button>
          <form className="stack g8" onSubmit={submit}>
            <label className="label" htmlFor="login-email">メールアドレス</label>
            <input className="input" id="login-email" type="email" autoComplete="email" required disabled={busy} value={email} onChange={(e) => setEmail(e.target.value)} />
            <label className="label" htmlFor="login-password">パスワード</label>
            <input className="input" id="login-password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={signup ? 6 : undefined} disabled={busy} value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="submit" className="btn btn-lg btn-primary" disabled={busy}>
              {busy ? '処理中…' : signup ? 'メールで新規登録' : 'メールでログイン'}
            </button>
          </form>
          <button type="button" className="btn btn-text self-start" disabled={busy} onClick={() => { setSignup(!signup); setError(''); setPassword(''); }}>
            {signup ? 'ログインに戻る' : 'メールでアカウントを作る'}
          </button>
        </>
      )}
      {notice && <p role="status" className="t-sm t-sub">{notice}</p>}
      {error && <p role="alert" className="note-warn">{error}</p>}
    </div>
  );
}

export function LoginScreen() {
  const { st, act, oauthError, clearOauthError } = useApp();
  const [supabaseError, setSupabaseError] = useState('');
  const [supabaseBusy, setSupabaseBusy] = useState(false);
  async function googleLogin(existingAccount = false) {
    if (!supabase || supabaseBusy) return;
    setSupabaseBusy(true);
    setSupabaseError('');
    clearOauthError();
    try {
      if (st.pendingId) sessionStorage.setItem('tobira.pendingMission', st.pendingId);
      else sessionStorage.removeItem('tobira.pendingMission');
      sessionStorage.setItem('tobira.oauthPending', '1');
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const options = { redirectTo: window.location.origin + '/' };
      const result = data.session?.user.is_anonymous && !existingAccount
        ? await supabase.auth.linkIdentity({ provider: 'google', options })
        : await supabase.auth.signInWithOAuth({ provider: 'google', options });
      if (result.error) throw result.error;
    } catch {
      sessionStorage.removeItem('tobira.oauthPending');
      setSupabaseError('Googleログインを開始できませんでした。時間をおいて再度お試しください。');
      setSupabaseBusy(false);
    }
  }
  return (
    <div className="stack g20" style={{ maxWidth: 420, margin: '0 auto', paddingTop: 8 }}>
      <button type="button" className="btn btn-back" onClick={() => { clearOauthError(); sessionStorage.removeItem('tobira.pendingMission'); act.loginBack(); }}>‹ ログインせずに見る</button>
      <div className="stack g6">
        <div className="t-sm t-bold t-link" style={{ letterSpacing: '0.16em' }}>TOBIRAPOLIS</div>
        <h1 style={{ fontSize: 'var(--fs-4xl)', lineHeight: 1.4, fontWeight: 700, letterSpacing: '0.06em' }}>ログイン・新規登録</h1>
        {firebaseEmulator && <p className="t-sm t-sub">ローカルテスト用です。テスト用のアカウントを使ってください。</p>}
        <p className="t-sub">
          {st.pendingId ? '達成を記録するにはログインが必要です。ログインすると、そのまま続けられます。' : 'ログインすると、応援や参加で' + POINT_NAME + 'がたまります。見るだけならログインはいりません。'}
        </p>
      </div>
      {supabase ? <div className="stack g12">
        {oauthError && <p role="alert" className="note-warn">{oauthError === 'identity_already_exists'
          ? 'この Google アカウントは登録済みです。「登録済みアカウントでログイン」を押してください。この端末の仮IDの記録は引き継がれません。'
          : 'Googleログインを完了できませんでした。もう一度お試しください。'}</p>}
        {oauthError === 'identity_already_exists' && <button type="button" className="btn btn-lg btn-primary" disabled={supabaseBusy} onClick={() => void googleLogin(true)}>登録済みアカウントでログイン</button>}
        <button type="button" className="btn btn-lg btn-google" disabled={supabaseBusy} onClick={() => void googleLogin()}>Googleでログイン</button>
        <button type="button" className="btn btn-text" disabled={supabaseBusy} onClick={() => void googleLogin(true)}>すでに登録したGoogleアカウントでログイン</button>
        <p className="t-sm t-sub">登録済みのアカウントでログインすると、この端末の仮IDの記録は引き継がれません。</p>
        {supabaseError && <p role="alert" className="note-warn">{supabaseError}</p>}
      </div> : firebaseAuth ? <FirebaseLogin auth={firebaseAuth} /> : (
      <div className="stack g12">
        <button type="button" className="btn btn-lg btn-google" onClick={() => act.login('Google')}>

          <span>Googleでログイン</span>
        </button>
        <p className="t-sm t-sub">ログインの前に見ていた記録は、そのまま引き継がれます。ログインに使えるのは Google アカウントだけです。</p>
        <p className="t-xs t-sub">試作なので、押してもどこにもログインしません。</p>
        <button type="button" className="btn btn-text self-start" style={{ padding: '0 4px' }} onClick={() => act.login('Google', true)}>管理者としてログイン（デモ）</button>
      </div>
      )}
    </div>
  );
}
