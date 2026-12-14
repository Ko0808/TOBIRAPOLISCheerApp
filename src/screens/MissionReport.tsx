// 達成の報告（チャレンジ中に出る入力）。照合・コード・URL・購入・ご意見・承認待ち。
// Firebase 接続時は会場コードを API で照合する。
import { useApp } from '../state/AppContext';
import { fmt } from '../logic/format';
import type { MissionView } from '../types';

export function MissionReport({ m }: { m: MissionView }) {
  const { st, act } = useApp();
  const send = (label: string) => (
    <button type="button" className="btn btn-lg btn-hi" onClick={() => act.finish(m.id)}>{label}</button>
  );
  const yen = parseFloat(st.yen) || 0;
  return (
    <>
      {m.needCheck && (
        <div className="stack g8">
          <p className="t-md t-sub">{m.checkNote}</p>
          {send(m.checkLabel)}
        </div>
      )}
      {m.needCode && (
        <form className="stack g8" onSubmit={(e) => { e.preventDefault(); act.finish(m.id); }}>
          <label htmlFor="report-code" className="label">{st.connected || m.eventCode ? '配られたコード' : '配られたコード（何を入れても通ります）'}</label>
          <input id="report-code" type="text" className="input" style={{ letterSpacing: '0.08em' }} value={st.code} maxLength={80}
            disabled={st.codePending} autoCapitalize="characters" spellCheck={false} autoComplete="off"
            onChange={(e) => act.set({ code: e.target.value, codeError: '' })} placeholder="例 TOBIRA-1115" />
          {st.codeError && <p role="alert" className="note-warn">{st.codeError}</p>}
          <button type="submit" className="btn btn-lg btn-hi" disabled={st.codePending || (st.connected && !st.code.trim())}>
            {st.codePending ? 'コードを確認中…' : 'コードを送る'}
          </button>
        </form>
      )}
      {m.needUrl && (
        <div className="stack g8">
          <label htmlFor="report-url" className="label">投稿したURL</label>
          <input id="report-url" type="url" className="input" value={st.url} onChange={(e) => act.set({ url: e.target.value })} placeholder="https://x.com/…" />
          {send('URLを送る')}
        </div>
      )}
      {m.needBuy && (
        <div className="stack g8">
          <label htmlFor="report-order" className="label">Clusterの購入番号（何を入れても通ります）</label>
          <input id="report-order" type="text" className="input" value={st.order} onChange={(e) => act.set({ order: e.target.value })} placeholder="例 CL-2026-0001" />
          <label htmlFor="report-yen" className="label">払った額（円）</label>
          <input id="report-yen" type="number" inputMode="numeric" className="input" value={st.yen} onChange={(e) => act.set({ yen: e.target.value })} placeholder="例 1200" />
          <span className="t-sm t-sub">
            {yen > 0 ? '戻るポイント ' + fmt(Math.round(yen * 0.1 * 10) / 10) + '（1ポイント＝1円の目安で10%）' : '払った額の10%（仮）がポイントで戻ります。'}
          </span>
          {send('購入を送る')}
        </div>
      )}
      {m.needText && (
        <div className="stack g8">
          <label htmlFor="report-op" className="label">ご意見（運営だけが読みます）</label>
          <textarea id="report-op" rows={4} className="textarea" value={st.op} onChange={(e) => act.set({ op: e.target.value })} placeholder="例 イベントの時間をもう少し早くしてほしい" />
          {send('送る')}
        </div>
      )}
      {m.needApprove && (
        <div className="stack g8">
          <div className="t-md" style={{ background: 'var(--c-warn-bg)', border: '1.5px solid var(--c-point)', borderRadius: 12, padding: '10px 14px' }}>{m.pendingText}</div>
          <button type="button" className="btn btn-lg btn-surface" onClick={() => act.finish(m.id)}>（シミュレーション）{m.approveLabel}</button>
        </div>
      )}
    </>
  );
}
