import { useApp } from '../state/AppContext';
import type { MissionView } from '../types';

export function MissionReport({ m }: { m: MissionView }) {
  const { st, act } = useApp();
  return m.needCode ? (
        <form className="stack g8" onSubmit={(e) => { e.preventDefault(); act.finish(m.id); }}>
          <label htmlFor="report-code" className="label">配られたコード</label>
          <input id="report-code" type="text" className="input" style={{ letterSpacing: '0.08em' }} value={st.code} maxLength={80}
            disabled={st.codePending} autoCapitalize="characters" spellCheck={false} autoComplete="off"
            onChange={(e) => act.set({ code: e.target.value, codeError: '' })} />
          {st.codeError && <p role="alert" className="note-warn">{st.codeError}</p>}
          <button type="submit" className="btn btn-lg btn-hi" disabled={st.codePending || !st.code.trim()}>
            {st.codePending ? 'コードを確認中…' : 'コードを送る'}
          </button>
        </form>
  ) : null;
}
