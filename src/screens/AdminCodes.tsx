import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { changeContent, readFeatured, issueMissionCode, codeErrorText } from '../supabase/content';
import { normCode } from '../logic/admin-input';
import { useLiveData } from '../hooks/useLiveData';
import { DataStatus } from '../components/DataStatus';

export function Codes() {
  const { st, act } = useApp();
  const featured = useLiveData(readFeatured);
  const [choice, setChoice] = useState<string | null>(null);
  const [mission, setMission] = useState('');
  const [expiry, setExpiry] = useState('');
  const [issued, setIssued] = useState('');
  const [typed, setTyped] = useState('');
  const want = normCode(typed);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const missions = st.catalog.filter((item) => !item.archived);

  async function saveFeatured() {
    setBusy(true);
    setError('');
    try {
      await changeContent('admin_feature_mission', { p_id: choice || null });
      setChoice(null);
      featured.reload();
      act.toast('注目ミッションを更新しました');
    } catch {
      setError('注目ミッションを保存できませんでした。');
    } finally { setBusy(false); }
  }

  async function issue() {
    setBusy(true);
    setIssued('');
    setError('');
    try {
      const value = new Date(expiry + '+09:00');
      if (!Number.isFinite(value.getTime()) || value.getTime() <= Date.now()) {
        setError('有効期限は現在より後の日時を選んでください。');
        return;
      }
      if (want === null) return;
      if (want && value.getTime() - Date.now() > 720 * 3600000) {   // 手で決めたコードは admin_issue_code の3引数版で、期限は時間単位・最長30日
        setError('自分で決めたコードの有効期限は、30日以内にしてください。');
        return;
      }
      setIssued(await issueMissionCode(mission, value, want));
      setTyped('');
    } catch (e) {
      setError(codeErrorText(e));
    } finally { setBusy(false); }
  }

  return <div className="stack g12">
    <DataStatus status={st.catalogStatus} label="ミッション" retry={act.refreshCatalog} />
    {error && <p role="alert" className="note-warn">{error}</p>}
    <section className="card stack g8 pad">
      <h2 className="h-card">ミッションのコード</h2>
      <label className="stack g4">対象のミッション
        <select className="select" value={mission} disabled={busy} onChange={(event) => { setMission(event.target.value); setIssued(''); }}>
          <option value="">選択してください</option>
          {missions.filter((item) => item.kind === 'code').map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </label>
      <label className="stack g4">有効期限（日本時間）
        <input className="input" type="datetime-local" value={expiry} disabled={busy} onChange={(event) => { setExpiry(event.target.value); setIssued(''); }} />
      </label>
      <label className="stack g4">コード（空なら自動で作ります。自分で決めたコードの期限は1時間単位で、30日まで）
        <input className="input" value={typed} disabled={busy} maxLength={40} placeholder="例　TOBIRA-1220" aria-invalid={want === null} onChange={(event) => { setTyped(event.target.value); setIssued(''); }} />
        {want === null && <span className="t-xs ev-time-err" role="alert">半角の英数字とハイフンで、4〜40字にしてください</span>}
      </label>
      <button type="button" className="btn btn-primary self-start" disabled={busy || !mission || !expiry || want === null} onClick={() => void issue()}>発行する</button>
      {issued && <output className="t-bold" aria-live="polite">{issued}</output>}
    </section>
    <section className="card stack g8 pad">
      <label htmlFor="admin-feat" className="h-card">注目ミッション</label>
      <DataStatus status={featured.status} label="注目ミッション" retry={featured.reload} />
      <select id="admin-feat" className="select" value={choice ?? featured.data ?? ''} disabled={busy || featured.status !== 'ready'}
        onChange={(event) => setChoice(event.target.value)}>
        <option value="">指定なし</option>
        {missions.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
      <button type="button" className="btn btn-primary self-start" disabled={busy || choice === null} onClick={() => void saveFeatured()}>保存</button>
    </section>
    <section className="card stack g8 pad">
      <h2 className="h-card">お知らせを出す</h2>
      <label className="stack g4">見出し
        <input className="input" maxLength={40} value={st.noticeTitle} onChange={(event) => { act.set({ noticeTitle: event.target.value }); setPreview(false); }} />
      </label>
      <label className="stack g4">本文
        <textarea className="textarea" rows={3} maxLength={300} value={st.noticeBody} onChange={(event) => { act.set({ noticeBody: event.target.value }); setPreview(false); }} />
      </label>
      {!preview ? <button type="button" className="btn btn-primary self-start" disabled={!st.noticeTitle.trim() || !st.noticeBody.trim() || st.noticePending} onClick={() => setPreview(true)}>見え方を確かめる</button> :
        <div className="stack g8 notice-preview" role="region" aria-label="お知らせのプレビュー">
          <span className="label">プレビュー</span>
          <div className="card stack g4 pad"><strong>{st.noticeTitle}</strong><div style={{ whiteSpace: 'pre-wrap' }}>{st.noticeBody}</div></div>
          <div className="row g8"><button type="button" className="btn btn-primary" disabled={st.noticePending} onClick={() => { void act.postNotice(); setPreview(false); }}>{st.noticePending ? '公開中…' : 'この内容で出す'}</button>
            <button type="button" className="btn btn-outline" onClick={() => setPreview(false)}>直す</button></div>
        </div>}
    </section>
  </div>;
}
