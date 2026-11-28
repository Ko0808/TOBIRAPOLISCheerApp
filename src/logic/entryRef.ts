// 入口リンクのパラメータ（?ref=A〜D）を読み取る。
// 今は読むだけ。どこから来た人かの記録（データ画面の集計）には、まだつないでいない。

export const ENTRY_REFS = ['A', 'B', 'C', 'D'] as const;
export type EntryRef = (typeof ENTRY_REFS)[number];

export interface EntryRefResult {
  /** URL に書かれていたそのままの値（無ければ null） */
  raw: string | null;
  /** A〜D のどれかなら、その値。違えば null */
  ref: EntryRef | null;
}

export function readEntryRef(search: string = typeof window !== 'undefined' ? window.location.search : ''): EntryRefResult {
  const raw = new URLSearchParams(search).get('ref');
  if (raw === null) return { raw: null, ref: null };
  const up = raw.trim().toUpperCase();
  const ref = (ENTRY_REFS as readonly string[]).includes(up) ? (up as EntryRef) : null;
  return { raw, ref };
}
