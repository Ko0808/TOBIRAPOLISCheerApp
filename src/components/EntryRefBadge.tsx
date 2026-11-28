// 入口リンクのパラメータ（?ref=A〜D）を、画面の端に小さく出すだけの部品（開発用）。
import { useMemo } from 'react';
import { readEntryRef } from '../logic/entryRef';

export function EntryRefBadge() {
  const r = useMemo(() => readEntryRef(), []);
  const text = r.raw === null ? 'なし' : r.ref ?? '対象外（' + r.raw + '）';
  return <div className="entry-ref" aria-label={'入口リンク ' + text}>ref: {text}</div>;
}
