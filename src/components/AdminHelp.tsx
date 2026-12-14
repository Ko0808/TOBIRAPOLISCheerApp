import { useEffect, useState } from 'react';
import { supabase } from '../supabase/client';
import { useApp } from '../state/AppContext';
import { half } from '../logic/admin-input';

/** link・user_id・ach・helps_approved は 20261213070000_admin_review.sql を入れたあとに来る（入れる前は無い） */
interface Request { id: string; name: string; description: string; created_at: string; link?: string | null; user_id?: string; ach?: number; helps_approved?: number }

/** 押して開いてよいリンクか（https だけ） */
const safeLink = (v?: string | null) => {
  if (!v || !/^https:\/\/\S+$/.test(v)) return null;
  try { return new URL(v).protocol === 'https:' ? v : null; } catch { return null; }   // 壊れたリンクは「リンクなし」にする
};
const linkKind = (v: string) => (/drive\.google\.com|docs\.google\.com/.test(v) ? 'Googleドライブ' : new URL(v).hostname);

/** お礼の定型文。押すと文の欄に入る（そのあと書きかえてもよい） */
const THANKS_TEMPLATES = [
  'お手伝いありがとうございます！とても助かりました。',
  'すてきな作品をありがとうございます！みんなで大切に使わせてもらいます。',
  'あなたの手伝いを運営が確かめました。ありがとうございます！',
];
export function ThanksTemplates({ value, onPick }: { value: string; onPick: (v: string) => void }) {
  return (
    <div role="group" aria-label="お礼の定型文" className="row g6" style={{ flexWrap: 'wrap' }}>
      <span className="t-sm t-sub">定型から選ぶ</span>
      {THANKS_TEMPLATES.map((t, i) => <button key={t} type="button" className="pill" aria-pressed={value === t} title={t} onClick={() => onPick(t)}>{['助かった', '作品へのお礼', 'ていねい'][i]}</button>)}
    </div>
  );
}

/** 手伝った内容。長いときは2行で切って、押すと全文 */
export function HelpText({ text }: { text: string }) {
  const [full, setFull] = useState(false);
  const long = text.length > 60 || text.includes('\n');
  return long
    ? <button type="button" className={'help-text' + (full ? ' full' : '')} aria-expanded={full} onClick={() => setFull(!full)}>{text}</button>
    : <span className="help-text">{text}</span>;
}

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
      <ThanksTemplates value={thanks} onPick={setThanks} />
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
        return <div key={r.id} className="help-row" role="group" aria-label={r.name + 'さんの申請'}>
          <span className="help-who">
            {r.user_id ? <button type="button" className="btn-link help-name" title="この人のまとめを見る" onClick={() => act.openMemberFrom(r.user_id!)}>{r.name}</button> : <span className="t-bold">{r.name}</span>}
            <span className="t-xs t-sub">{new Date(r.created_at).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
          </span>
          <span className="help-body"><HelpText text={r.description} />
          <span className="help-link-cell">{link ? <a className="help-link" href={link} target="_blank" rel="noopener noreferrer" title={link}>成果物 ↗<span className="t-xs t-sub">{linkKind(link)}</span></a> : <span className="t-xs t-sub">リンクなし</span>}</span></span>
          <span className="row g6 help-act">
            <input className="input help-pt" type="text" inputMode="numeric" placeholder="pt" aria-label={r.name + 'さんに付けるポイント'} value={points[r.id] || ''} aria-invalid={!!points[r.id] && !okAmount} onChange={(e) => setPoints({ ...points, [r.id]: e.target.value })} />
            <button type="button" className="btn btn-primary" style={{ padding: '0 14px' }} disabled={!!busy || !okAmount || !thanks.trim()} onClick={() => void approve(r.id)}>{busy === r.id ? '承認中…' : '承認'}</button>
          </span>
        </div>;
      })}
    </section>
  </div>;
}
