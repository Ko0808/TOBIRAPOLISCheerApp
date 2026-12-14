// 管理画面「投稿とご意見」。URLを貼るミッションで届いたURLと、ご意見箱に届いた文を新しい順に並べる（admin_submissions）
import { useEffect, useState } from 'react';
import { supabase } from '../supabase/client';
import { useApp } from '../state/AppContext';

interface Submission { user_id: string; name: string; mission_id: string; title: string; kind: 'url' | 'form'; body: string; created_at: string }
type Filter = 'all' | 'url' | 'form';

/** https で始まり URL として読めるものだけをリンクにする */
const safeLink = (v: string) => {
  if (!/^https:\/\/\S+$/.test(v)) return null;
  try { return new URL(v).protocol === 'https:' ? v : null; } catch { return null; }
};
const when = (iso: string) => new Date(iso).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' });

export function AdminSubmissions() {
  const { act } = useApp();
  const [rows, setRows] = useState<Submission[] | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  async function load() {
    if (!supabase) return;
    const { data, error: failure } = await supabase.rpc('admin_submissions');
    if (failure || !Array.isArray(data)) { setError('投稿とご意見を取得できませんでした。ページを再読み込みしてください。'); return; }
    setRows(data as Submission[]); setError('');
  }
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => { void load(); }, []);
  const shown = (rows ?? []).filter((r) => filter === 'all' || r.kind === filter);
  const n = (k: Filter) => (rows ?? []).filter((r) => k === 'all' || r.kind === k).length;
  return (
    <div className="stack g12">
      {error && <p role="alert" className="note-warn">{error}</p>}
      <div className="row g8" role="group" aria-label="しぼりこみ">
        {([['all', 'すべて'], ['url', '貼られたURL'], ['form', 'ご意見']] as const).map(([k, label]) => (
          <button key={k} type="button" className="pill" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label} {n(k)}</button>
        ))}
      </div>
      <section className="card stack pad">
        <h2 className="h-card">届いたもの {shown.length}件<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　新しい順。名前を押すとその人のまとめを開きます</span></h2>
        {rows === null && !error && <p role="status" className="t-sub">読み込んでいます…</p>}
        {rows !== null && shown.length === 0 && <p className="t-sub">まだ届いていません。</p>}
        <ul className="submission-list">
          {shown.map((r, i) => {
            const href = r.kind === 'url' ? safeLink(r.body) : null;
            return (
              <li key={r.user_id + r.mission_id + i} className="submission-row">
                <div className="row g8 t-sm" style={{ flexWrap: 'wrap' }}>
                  <button type="button" className="btn-link t-bold" onClick={() => act.openMemberFrom(r.user_id)}>{r.name}</button>
                  <span className={'status ' + (r.kind === 'url' ? 'ok' : 'repeat')}>{r.kind === 'url' ? 'URL' : 'ご意見'}</span>
                  <span className="t-sub">{r.title}</span>
                  <time className="t-xs t-sub push" dateTime={r.created_at}>{when(r.created_at)}</time>
                </div>
                {r.kind === 'url'
                  ? (href ? <a className="t-md submission-url" href={href} target="_blank" rel="noopener noreferrer">{r.body} ↗</a> : <span className="t-md t-sub">{r.body}（リンクとして開けません）</span>)
                  : <p className="t-md" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{r.body}</p>}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
