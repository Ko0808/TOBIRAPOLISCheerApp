import { useState, type FormEvent } from 'react';
import { updateProfile } from 'firebase/auth';
import { firebaseAuth } from '../firebase/client';
import { supabase } from '../supabase/client';
import { useApp } from '../state/AppContext';

export function DisplayNameEditor() {
  const { st, act } = useApp();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = draft.trim();
    if (busy || !name || name.length > 40) return;
    const accountId = st.accountId;
    setBusy(true); setError('');
    try {
      if (supabase) {
        const { data: current, error: sessionError } = await supabase.auth.getUser();
        if (sessionError || !current.user || current.user.id !== accountId) throw new Error('account_changed');
        const { data, error: failure } = await supabase.auth.updateUser({ data: { display_name: name } });
        if (failure || data.user?.id !== accountId) throw failure || new Error('account_changed');
      } else if (firebaseAuth) {
        const user = firebaseAuth.currentUser;
        if (!user || user.uid !== accountId) throw new Error('account_changed');
        await updateProfile(user, { displayName: name });
      }
      if (act.get().accountId !== accountId || !act.get().logged) return;
      act.set({ name, nameDraft: name });
      setEditing(false);
      act.toast('表示名を変更しました');
    } catch {
      setError('表示名を保存できませんでした。時間をおいて再度お試しください。');
    } finally { setBusy(false); }
  }

  if (!editing) return <div className="mypage-name">
    <span className="t-bold" style={{ fontSize: 'var(--fs-xl)', letterSpacing: '0.04em' }}>{st.name}</span>
    <button type="button" className="btn btn-icon" aria-label="表示名を変更" title="表示名を変更" onClick={() => { setDraft(st.name); setError(''); setEditing(true); }}>
      <img src={`${import.meta.env.BASE_URL}icons/edit_24dp_1F1F1F_FILL0_wght400_GRAD0_opsz24.svg`} alt="" width="20" height="20" />
    </button>
  </div>;
  return <form className="stack g8" onSubmit={(e) => void save(e)}>
    <label htmlFor="mypage-display-name" className="label">表示名</label>
    <input id="mypage-display-name" className="input" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={40} required disabled={busy} autoComplete="nickname" autoFocus />
    <span className="t-xs t-sub">1〜40文字で入力してください。</span>
    {error && <p role="alert" className="note-warn">{error}</p>}
    <div className="row g8">
      <button type="submit" className="btn btn-primary" disabled={busy || !draft.trim()}>{busy ? '保存中…' : '保存'}</button>
      <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setEditing(false)}>キャンセル</button>
    </div>
  </form>;
}
