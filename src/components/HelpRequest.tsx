import { useState, type FormEvent } from 'react';
import { useApp } from '../state/AppContext';
import { supabase } from '../supabase/client';

export function HelpRequest() {
  const { st, act } = useApp();
  const [description, setDescription] = useState('');
  const [link, setLink] = useState('');
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const linkOk = !link.trim() || /^https:\/\/\S+$/.test(link.trim());
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || busy || description.trim().length < 3 || !linkOk) return;
    setBusy(true); setMessage('');
    try {
      const url = link.trim();
      // リンクがあるときだけ3つ目の引数つきで呼ぶ（20261213070000_admin_review.sql で足した形）
      const { error } = url
        ? await supabase.rpc('submit_help_request', { p_id: requestId, p_description: description.trim(), p_link: url })
        : await supabase.rpc('submit_help_request', { p_id: requestId, p_description: description.trim() });
      if (error) throw error;
      setDescription(''); setLink(''); setRequestId(crypto.randomUUID()); setMessage('申請しました。運営の確認をお待ちください。');
    } catch { setMessage('申請を確認できませんでした。内容を変えずにもう一度送信してください。'); }
    finally { setBusy(false); }
  }
  if (!st.logged) return <button type="button" className="btn btn-primary" onClick={act.goLogin}>ログインして申請</button>;
  return <form className="stack g8" onSubmit={(e) => void submit(e)}>
    <label className="label" htmlFor="help-description">手伝った内容</label>
    <textarea id="help-description" className="textarea" rows={4} minLength={3} maxLength={500} required disabled={busy} value={description} onChange={(e) => { setDescription(e.target.value); setRequestId(crypto.randomUUID()); }} />
    <p className="t-sm t-sub">依頼が分かるように書いてください。内容は運営が確認します。</p>
    <label className="label" htmlFor="help-link">成果物のリンク（任意）</label>
    <input id="help-link" className="input" type="url" inputMode="url" maxLength={500} placeholder="https://drive.google.com/…" disabled={busy} value={link} aria-invalid={!linkOk} onChange={(e) => { setLink(e.target.value); setRequestId(crypto.randomUUID()); }} />
    <p className="t-sm t-sub">作ったものを置いた Googleドライブのフォルダなどのリンクです。運営だけが見ます。{!linkOk && <span role="alert">　https:// で始まるリンクを入れてください。</span>}</p>
    <button className="btn btn-primary self-start" type="submit" disabled={busy || description.trim().length < 3 || !linkOk}>{busy ? '送信中…' : '手伝いを申請する'}</button>
    {message && <p role="status">{message}</p>}
  </form>;
}
