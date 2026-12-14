import { useApp } from '../state/AppContext';
import type { MissionView } from '../types';

/** チャレンジ中の報告の欄。確かめ方（コード、リンクを開く、URLを貼る、ご意見箱）ごとに出し分ける */
export function MissionReport({ m }: { m: MissionView }) {
  const { st, act } = useApp();
  if (!m.needCode) return null;
  if (m.flow === 'link') {
    return (
      <div className="stack g8">
        <p className="t-sm t-sub">リンクを開くと、その場で記録します。開いた先でフォローや登録をしてください。</p>
        {st.codeError && <p role="alert" className="note-warn">{st.codeError}</p>}
        <a className="btn btn-lg btn-hi" href={m.link || '#'} target="_blank" rel="noopener noreferrer"
          aria-disabled={st.codePending || !m.link} onClick={(e) => { if (st.codePending || !m.link) { e.preventDefault(); return; } act.finish(m.id); }}>
          {st.codePending ? '記録しています…' : 'リンクを開いて記録する ↗'}
        </a>
      </div>
    );
  }
  const url = m.flow === 'url', form = m.flow === 'form';
  const label = url ? '投稿や作品のURL' : form ? 'ご意見' : '配られたコード';
  const filled = st.code.trim() !== '';
  return (
    <form className="stack g8" onSubmit={(e) => { e.preventDefault(); act.finish(m.id); }}>
      <label htmlFor="report-code" className="label">{label}</label>
      {form ? (
        <textarea id="report-code" className="textarea" rows={4} value={st.code} maxLength={1000} disabled={st.codePending}
          placeholder="TOBIRAPOLISへのご意見や、やってほしいことを自由に書いてください"
          onChange={(e) => act.set({ code: e.target.value, codeError: '' })} />
      ) : (
        <input id="report-code" type={url ? 'url' : 'text'} className="input" style={url ? undefined : { letterSpacing: '0.08em' }} value={st.code}
          maxLength={url ? 500 : 80} disabled={st.codePending} autoCapitalize={url ? 'off' : 'characters'} spellCheck={false} autoComplete="off"
          placeholder={url ? 'https://' : undefined}
          onChange={(e) => act.set({ code: e.target.value, codeError: '' })} />
      )}
      {form && <span className="t-xs t-sub">{st.code.length} / 1000字</span>}
      {st.codeError && <p role="alert" className="note-warn">{st.codeError}</p>}
      <button type="submit" className="btn btn-lg btn-hi" disabled={st.codePending || !filled}>
        {st.codePending ? (form || url ? '送っています…' : 'コードを確認中…') : url ? 'URLを送る' : form ? 'ご意見を送る' : 'コードを送る'}
      </button>
    </form>
  );
}
