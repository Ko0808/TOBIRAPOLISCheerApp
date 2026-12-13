import { useEffect, useState } from 'react';
import { supabase } from '../supabase/client';

interface Request { id: string; name: string; description: string; created_at: string }

export function AdminHelp() {
  const [requests, setRequests] = useState<Request[] | null>(null);
  const [error, setError] = useState('');
  const [points, setPoints] = useState<Record<string, string>>({});
  const [thanks, setThanks] = useState('お手伝いありがとうございます！');
  const [busy, setBusy] = useState('');
  async function load() {
    if (!supabase) return;
    try {
      const { data, error: failure } = await supabase.rpc('admin_help_requests');
      if (failure || !Array.isArray(data)) throw failure;
      setRequests(data); setError('');
    } catch { setError('申請を取得できませんでした。ページを再読み込みしてください。'); }
  }
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => { void load(); }, []);
  async function approve(id: string) {
    if (!supabase || busy) return;
    const amount = Number(points[id]);
    if (!Number.isInteger(amount) || amount < 1 || amount > 100000 || !thanks.trim()) return;
    setBusy(id); setError('');
    try {
      const { error: failure } = await supabase.rpc('admin_approve_help', { p_id: id, p_points: amount, p_thanks: thanks.trim() });
      if (failure) throw failure;
      await load();
    } catch { setError('承認を確認できませんでした。一覧を再読み込みして結果を確認してください。'); }
    finally { setBusy(''); }
  }
  return <div className="stack g12">
    <section className="card stack g8 pad">
      <label htmlFor="help-thanks" className="h-card">承認時に届けるお礼</label>
      <textarea id="help-thanks" className="textarea" rows={2} maxLength={120} value={thanks} onChange={(e) => setThanks(e.target.value)} />
      <p className="t-xs t-sub">この画面で入力した文章を、承認するたびに本人へ届けます。</p>
    </section>
    <section className="card stack g8 pad">
      <h2 className="h-card">承認待ち {requests ? requests.length + '件' : ''}</h2>
      {error && <p role="alert">{error}</p>}
      {!requests && !error && <p role="status">読み込んでいます…</p>}
      {requests?.length === 0 && <p>承認待ちの申請はありません。</p>}
      {requests?.map((r) => <div key={r.id} className="stack g8 line-item" style={{ padding: '10px 0' }}>
        <span className="t-bold">{r.name}</span><span>{r.description}</span>
        <span className="t-xs t-sub">{new Date(r.created_at).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })}</span>
        <label className="row g8">付与ポイント <input className="input" type="number" min={1} max={100000} step={1} value={points[r.id] || ''} onChange={(e) => setPoints({ ...points, [r.id]: e.target.value })} /></label>
        <button type="button" className="btn btn-primary self-start" disabled={!!busy || !Number.isInteger(Number(points[r.id])) || Number(points[r.id]) < 1 || Number(points[r.id]) > 100000 || !thanks.trim()} onClick={() => void approve(r.id)}>{busy === r.id ? '承認中…' : '承認してお礼を送る'}</button>
      </div>)}
    </section>
  </div>;
}
