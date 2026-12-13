import { useEffect, useState } from 'react';
import { supabase } from '../supabase/client';
import { useApp } from '../state/AppContext';
import { half } from '../logic/admin-input';

/** link・user_id・ach・helps_approved は 20261213070000_admin_review.sql を入れたあとに来る（入れる前は無い） */
interface Request { id: string; name: string; description: string; created_at: string; link?: string | null; user_id?: string; ach?: number; helps_approved?: number }

/** 押して開いてよいリンクか（https だけ） */
const safeLink = (v?: string | null) => (v && /^https:\/\/\S+$/.test(v) ? v : null);
const linkKind = (v: string) => (/drive\.google\.com|docs\.google\.com/.test(v) ? 'Googleドライブ' : new URL(v).hostname);

export function AdminHelp() {
  const { act } = useApp();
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
    const amount = Number(half(points[id] || ''));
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
      {requests?.map((r) => {
        const link = safeLink(r.link);
        const amount = Number(half(points[r.id] || ''));
        const okAmount = Number.isInteger(amount) && amount >= 1 && amount <= 100000;
        return <article key={r.id} className="help-card stack g8" aria-label={r.name + 'さんの申請'}>
          <div className="row g8" style={{ flexWrap: 'wrap', alignItems: 'baseline' }}>
            <span className="t-bold" style={{ fontSize: 'var(--fs-lg)' }}>{r.name}</span>
            <span className="t-xs t-sub">{new Date(r.created_at).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} に申請</span>
            {r.ach !== undefined && <span className="t-xs t-sub">達成 {r.ach}回・これまで承認された手伝い {r.helps_approved ?? 0}回</span>}
            {r.user_id && <button type="button" className="btn-link t-sm push" onClick={() => act.openMemberFrom(r.user_id!)}>この人のまとめを見る ›</button>}
          </div>
          <div className="help-desc">
            <span className="label">手伝った内容</span>
            <p className="t-md" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{r.description}</p>
          </div>
          {link
            ? <a className="btn btn-outline self-start help-link" href={link} target="_blank" rel="noopener noreferrer">成果物を開く（{linkKind(link)}）↗</a>
            : <p className="t-xs t-sub" style={{ margin: 0 }}>成果物のリンクはありません。</p>}
          <div className="row g8" style={{ flexWrap: 'wrap' }}>
            <label className="row g8">付与ポイント <input className="input" style={{ width: 120 }} type="text" inputMode="numeric" value={points[r.id] || ''} aria-invalid={!!points[r.id] && !okAmount} onChange={(e) => setPoints({ ...points, [r.id]: e.target.value })} /></label>
            <button type="button" className="btn btn-primary" disabled={!!busy || !okAmount || !thanks.trim()} onClick={() => void approve(r.id)}>{busy === r.id ? '承認中…' : '承認してお礼を送る'}</button>
          </div>
        </article>;
      })}
    </section>
  </div>;
}
