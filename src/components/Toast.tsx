import { useApp } from '../state/AppContext';

export function Toast() {
  const { st, act } = useApp();
  if (!st.toast) return null;
  return (
    <div role="status" className="toast">
      <span className="grow">{st.toast}</span>
      <button type="button" className="btn btn-icon" aria-label="閉じる" style={{ color: 'var(--c-on-dark)', fontSize: 'var(--fs-xl)' }} onClick={() => act.set({ toast: '' })}>×</button>
    </div>
  );
}
