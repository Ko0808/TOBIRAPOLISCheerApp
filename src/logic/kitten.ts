// 達成のたびに出る子猫。形（SVG の文字列）、姿勢の付け方、色、出す合図をまとめる。React には依存しない。
// 形はこのアプリ用に描いた単色のシルエット。右向き、viewBox 0 0 120 100、地面 y=92。
// 頭・首・胴・脚4本・しっぽを同じ色で重ねて1つの影にし、脚としっぽは付け根を軸に回して動かす。
// 色は明るい画面とダークモードで同じ。クロとシロは画面に溶けないよう、外側だけに細いふちを付ける。

export interface KitColor { key: string; name: string; fill: string; edge?: string }

export const KIT_COLORS: KitColor[] = [
  { key: 'choco', name: 'チョコ', fill: '#8a5a3c' },
  { key: 'caramel', name: 'キャラメル', fill: '#d08a45' },
  { key: 'gray', name: 'グレー', fill: '#8f8a84' },
  { key: 'cream', name: 'クリーム', fill: '#d8b47e' },
  { key: 'sakura', name: 'さくら', fill: '#d0898a' },
  { key: 'kuro', name: 'クロ', fill: '#2f2a2c', edge: '#9a8a74' },
  { key: 'shiro', name: 'シロ', fill: '#fffdf8', edge: '#b9a98a' },
];

/** クロとシロの外側のふち（胴と頭の重なりには線が出ない） */
export const KIT_DEFS = KIT_COLORS.filter((c) => c.edge).map((c) =>
  `<filter id="kit-edge-${c.key}" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.3" result="d"/><feFlood flood-color="${c.edge}"/><feComposite in2="d" operator="in" result="e"/><feMerge><feMergeNode in="e"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
).join('');

const head = (x: number, y: number) => `<path d="M${x - 16} ${y + 4} C${x - 18} ${y - 4} ${x - 16.5} ${y - 10} ${x - 13} ${y - 13} C${x - 14} ${y - 19} ${x - 14.5} ${y - 24} ${x - 13} ${y - 27} Q${x - 12.2} ${y - 28.8} ${x - 10.6} ${y - 27.6} C${x - 8} ${y - 24} ${x - 5.5} ${y - 20.5} ${x - 3.5} ${y - 18.2} C${x - 0.5} ${y - 19.3} ${x + 3.5} ${y - 19.3} ${x + 6.5} ${y - 18.2} C${x + 8.5} ${y - 20.5} ${x + 11} ${y - 24} ${x + 13.6} ${y - 27.6} Q${x + 15.2} ${y - 28.8} ${x + 16} ${y - 27} C${x + 17.5} ${y - 24} ${x + 17} ${y - 19} ${x + 16} ${y - 13} C${x + 19.5} ${y - 10} ${x + 21} ${y - 4} ${x + 19} ${y + 4} C${x + 17} ${y + 11.5} ${x + 9} ${y + 14} ${x + 1.5} ${y + 14} C${x - 6} ${y + 14} ${x - 14} ${y + 11.5} ${x - 16} ${y + 4} Z"/>`;
/** 脚：上は丸く胴に隠れ、下は丸い足先 */
const legPath = (x: number, top: number, bottom: number) => `<path d="M${x - 5.5} ${top + 2} C${x - 5.5} ${top - 5} ${x + 5.5} ${top - 5} ${x + 5.5} ${top + 2} L${x + 4.5} ${bottom - 4.5} C${x + 4.7} ${bottom + 1.2} ${x - 4.7} ${bottom + 1.2} ${x - 4.5} ${bottom - 4.5} Z"/>`;
const leg = (cls: string, x: number, top: number, bottom: number) => `<g class="${cls}" data-px="${x}" data-py="${top + 3}">${legPath(x, top, bottom)}</g>`;

/** 歩く・跳ぶ姿（姿勢は poseKit で付ける） */
export const KIT_WALK = `<svg class="kit" viewBox="0 0 120 100" overflow="visible" aria-hidden="true" focusable="false"><g class="kit-edge"><g class="kit-body" fill="currentColor">
<g class="kit-tail" data-px="36" data-py="54"><path d="M42 55 C29 54.5 20 48 19.5 37 C19.3 32 24 29.5 26.6 33" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></g>
${leg('kit-b1', 39, 62, 91)}${leg('kit-f1', 73, 62, 91)}
<path d="M40 47.8 C48 47.6 56 50.2 62 50.6 C64.5 50.7 66.5 50.5 68 50.3 C75 49.8 80.5 51 80.5 56.5 C80.5 63 79.5 69 76.5 72.5 C74.5 74 72 74 69 74 L42 74 C35 74 30.5 69.5 30.5 61.5 C30.5 53.5 34 48 40 47.8 Z"/>
${leg('kit-b2', 46, 62, 91)}${leg('kit-f2', 66, 62, 91)}
<path d="M67 51 C68 47 71 45 75 44.5 L80.5 50 C79.5 53 76.5 54.5 72.5 54.5 Z"/>
${head(81, 45)}
</g></g></svg>`;

export interface Pose { phase?: number; swing?: number; jump?: number; tilt?: number }

/** 脚としっぽの角度、体の傾きを付ける。jump=1 で脚を前後に伸ばした跳ぶ姿 */
export function poseKit(svg: SVGSVGElement, { phase = 0, swing = 1, jump = 0, tilt = 0 }: Pose) {
  const rot = (sel: string, a: number) => svg.querySelectorAll<SVGGElement>(sel).forEach((g) =>
    g.setAttribute('transform', `rotate(${a.toFixed(2)} ${g.dataset.px} ${g.dataset.py})`));
  const s = Math.sin(phase) * 20 * swing;
  const lerp = (a: number, b: number) => a + (b - a) * jump;
  rot('.kit-f1', lerp(s, -62)); rot('.kit-f2', lerp(-s, -48));
  rot('.kit-b1', lerp(-s, 62)); rot('.kit-b2', lerp(s, 50));
  rot('.kit-tail', Math.sin(phase * 0.5) * 7 * swing + lerp(0, 18));
  svg.querySelector('.kit-body')?.setAttribute('transform', `rotate(${tilt.toFixed(2)} 60 62)`);
}

// ---- 出す合図と、猫が届くまで数を足さずに待つための「預かり」 ----
// 達成の処理（actions）が launch を呼ぶ。画面に子猫の層が無いとき、動きを減らす設定のときは false を返し、預からない。
type Launcher = (points: number) => boolean;
let launcher: Launcher | null = null;
let held = 0;      // 表示から引いている分（少しずつ target に近づく）
let target = 0;    // まだ届いていない分
let running = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());
function animate() {
  if (running) return;
  running = true;
  let last = performance.now();
  const step = (now: number) => {
    const dt = now - last; last = now;
    held += (target - held) * Math.min(1, dt / 120);
    if (Math.abs(held - target) < 0.5) held = target;
    notify();
    if (held !== target) requestAnimationFrame(step); else running = false;
  };
  requestAnimationFrame(step);
}

export const kittenBus = {
  /** 子猫を1匹出す。出したら points を預かり、届いたときに release で返す */
  launch(points: number) {
    if (!launcher || !(points > 0)) return false;
    if (!launcher(points)) return false;
    held += points; target += points; notify();
    return true;
  },
  /** 届いた分を返す。表示の数は少しずつ増える */
  release(points: number) { target = Math.max(0, target - points); animate(); },
  /** 今預かっている分（表示はこれを引く。整数に丸める） */
  held: () => Math.round(held),
  subscribe(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; },
  setLauncher(f: Launcher | null) { launcher = f; if (!f && (held || target)) { held = 0; target = 0; notify(); } },
};

/** 子猫1匹の要素を作る（n 番目の色）。className は置く場所に合わせて付ける */
export function makeKit(n: number, className: string) {
  const el = document.createElement('div');
  el.className = className;
  el.innerHTML = KIT_WALK;
  const C = KIT_COLORS[((n % KIT_COLORS.length) + KIT_COLORS.length) % KIT_COLORS.length];
  el.style.color = C.fill;
  if (C.edge) el.querySelector('.kit-edge')?.setAttribute('filter', `url(#kit-edge-${C.key})`);
  return { el, svg: el.querySelector('svg') as SVGSVGElement };
}
