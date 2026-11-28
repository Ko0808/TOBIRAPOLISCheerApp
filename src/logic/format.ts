/** 数を「3,986.5」の形にする（小数は1けたまで） */
export function fmt(n: number): string {
  return n.toLocaleString('ja-JP', { maximumFractionDigits: 1 });
}

export function pct(v: number, max: number): string {
  return Math.round(Math.min(1, max ? v / max : 0) * 100) + '%';
}

export function nowLabel(d: Date = new Date()): string {
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
}
