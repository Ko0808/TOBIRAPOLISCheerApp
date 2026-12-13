export function DataStatus({ status, label, retry }: {
  status: 'loading' | 'ready' | 'error'; label: string; retry: () => void;
}) {
  if (status === 'loading') return <p role="status" className="t-sm t-sub">{label}を読み込み中…</p>;
  if (status === 'error') return (
    <div className="stack g6">
      <p role="alert" className="note-warn">{label}を取得できませんでした。</p>
      <button type="button" className="btn btn-outline self-start" onClick={retry}>再読み込み</button>
    </div>
  );
  return null;
}
