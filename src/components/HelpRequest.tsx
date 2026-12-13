import { useState, type FormEvent } from 'react';
import { useApp } from '../state/AppContext';
import { supabase } from '../supabase/client';

export function HelpRequest() {
  const { st, act } = useApp();
  const [description, setDescription] = useState('');
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || busy || description.trim().length < 3) return;
    setBusy(true); setMessage('');
    try {
      const { error } = await supabase.rpc('submit_help_request', { p_id: requestId, p_description: description.trim() });
      if (error) throw error;
      setDescription(''); setRequestId(crypto.randomUUID()); setMessage('申請しました。運営の確認をお待ちください。');
    } catch { setMessage('申請を確認できませんでした。内容を変えずにもう一度送信してください。'); }
    finally { setBusy(false); }
  }
  if (!st.logged) return <button type="button" className="btn btn-primary" onClick={act.goLogin}>ログインして申請</button>;
  return <form className="stack g8" onSubmit={(e) => void submit(e)}>
    <label className="label" htmlFor="help-description">手伝った内容</label>
    <textarea id="help-description" className="textarea" rows={4} minLength={3} maxLength={500} required disabled={busy} value={description} onChange={(e) => { setDescription(e.target.value); setRequestId(crypto.randomUUID()); }} />
    <p className="t-sm t-sub">依頼が分かるように書いてください。内容は運営が確認します。</p>
    <button className="btn btn-primary self-start" type="submit" disabled={busy || description.trim().length < 3}>{busy ? '送信中…' : '手伝いを申請する'}</button>
    {message && <p role="status">{message}</p>}
  </form>;
}
