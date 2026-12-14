// 管理画面の入力のそろえ方。全角で入れても受け付ける
/** 読み違えやすい 0/O・1/I を除いた文字で、イベントのコードを作る */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function makeEventCode(): string {
  const r = new Uint32Array(4);
  crypto.getRandomValues(r);
  return 'TOBIRA-' + Array.from(r, (n) => CODE_CHARS[n % CODE_CHARS.length]).join('');
}
/** 全角の数字や記号を半角にそろえる */
export const half = (v: string) => v.normalize('NFKC');

/** 時刻を「22:00」の形にそろえる。「２２：００」「2200」「22時」「22時30分」「9:5」も受け付ける。読めなければ null */
export function normTime(v: string): string | null {
  const s = half(v).trim().replace(/\s+/g, '').replace(/時半$/, '時30');
  let hh: string | undefined, mm: string | undefined;
  const sep = /^(\d{1,2})[:時](\d{1,2})?分?$/.exec(s);
  const digits = /^(\d{1,4})$/.exec(s);
  if (sep) { hh = sep[1]; mm = sep[2]; }
  else if (digits) { const d = digits[1]; hh = d.length <= 2 ? d : d.slice(0, -2); mm = d.length <= 2 ? '0' : d.slice(-2); }
  if (hh === undefined) return null;
  const h = Number(hh), mi = Number(mm || 0);
  if (h > 23 || mi > 59) return null;
  return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
}

/** 手で打ったイベントのコードをそろえる。全角や小文字も受け付け、空なら ''（自動で作る）。使えない形なら null */
export function normCode(v: string): string | null {
  const s = half(v).trim().toUpperCase();
  if (s === '') return '';
  return /^[A-Z0-9-]{4,40}$/.test(s) ? s : null;
}
