import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';
import { supabase } from '../supabase/client';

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
        <p className="t-sub">
          {st.pendingId ? '達成を記録するにはログインが必要です。ログインすると、そのまま続けられます。' : 'ログインすると、応援や参加で' + POINT_NAME + 'がたまります。見るだけならログインはいりません。'}
        </p>
      </div>
      <div className="stack g12">
        {oauthError && <p role="alert" className="note-warn">{oauthError === 'identity_already_exists'
          ? 'この Google アカウントは登録済みです。「登録済みアカウントでログイン」を押してください。この端末の仮IDの記録は引き継がれません。'
          : 'Googleログインを完了できませんでした。もう一度お試しください。'}</p>}
        {oauthError === 'identity_already_exists' && <button type="button" className="btn btn-lg btn-primary" disabled={supabaseBusy} onClick={() => void googleLogin(true)}>登録済みアカウントでログイン</button>}
        <button type="button" className="btn btn-lg btn-google" disabled={supabaseBusy} onClick={() => void googleLogin()}>Googleでログイン</button>
        <button type="button" className="btn btn-text" disabled={supabaseBusy} onClick={() => void googleLogin(true)}>すでに登録したGoogleアカウントでログイン</button>
        <p className="t-sm t-sub">登録済みのアカウントでログインすると、この端末の仮IDの記録は引き継がれません。</p>
        {supabaseError && <p role="alert" className="note-warn">{supabaseError}</p>}
      </div>
    </div>
  );
}
