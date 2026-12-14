// 子猫の広場。達成の数だけ子猫がいて、ぴょんぴょん跳ねたり歩いたり休んだりする。
// big のときは画面幅いっぱいの大きな広場にして段差を置き、猫が段から段へ跳び移る。
// たくさんいるときは出せる数まで出し、残りは数で書く。
// 5秒を超えて動くので「猫を止める」ボタンを付ける（WCAG 2.2.2）。動きを減らす設定のときは止めた状態で始める。
// 画面の外にあるときとタブが隠れているときも止める。
import { useEffect, useRef, useState } from 'react';
import { makeKit, poseKit, type Pose } from '../logic/kitten';
import { useApp } from '../state/AppContext';

type Mode = 'hop' | 'walk' | 'rest' | 'leap';
interface Ledge { a: number; b: number; h: number }   // 左端・右端（幅に対する割合）と高さ（px）
interface Cat {
  el: HTMLElement; svg: SVGSVGElement; x: number; dir: 1 | -1; mode: Mode; t: number; until: number; phase: number;
  on: number;                                         // 乗っている段
  leap?: { x0: number; y0: number; x1: number; y1: number; to: number; dur: number };
}

/** 段差（0 は地面）。PC とスマホで高さを変える */
function ledges(wide: boolean): Ledge[] {
  const u = wide ? 1 : 0.62;
  return [
    { a: 0, b: 1, h: 0 },
    { a: 0.06, b: 0.3, h: 78 * u }, { a: 0.38, b: 0.62, h: 140 * u }, { a: 0.7, b: 0.94, h: 78 * u },
    { a: 0.2, b: 0.4, h: 196 * u }, { a: 0.6, b: 0.8, h: 196 * u },
  ];
}

export function KittenYard({ count, cap = 12, label, big = false }: { count: number; cap?: number; label: string; big?: boolean }) {
  const { wide } = useApp();
  const box = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const pausedRef = useRef(paused);
  const kick = useRef<() => void>(() => {});
  const shown = Math.min(count, big ? (wide ? 40 : 16) : wide ? cap : Math.min(cap, 8));
  const W = big ? (wide ? 60 : 46) : wide ? 56 : 44, H = Math.round(W * 50 / 60);
  const L = big ? ledges(wide) : [{ a: 0, b: 1, h: 0 }];
  const height = big ? L.reduce((m, l) => Math.max(m, l.h), 0) + H + (wide ? 70 : 46) : H + (wide ? 44 : 30);

  useEffect(() => { pausedRef.current = paused; kick.current(); }, [paused]);

  useEffect(() => {
    const host = box.current;
    if (!host) return;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const width = () => host.clientWidth;
    const span = (i: number) => { const l = L[i]; return [l.a * width(), l.b * width() - W] as const; };
    const nextMode = (): Mode => { const r = Math.random(); return r < 0.15 ? 'hop' : r < 0.75 ? 'walk' : 'rest'; };   // 歩くのを多く、跳ねるのは少しだけ
    const cats: Cat[] = [];
    for (let i = 0; i < shown; i++) {
      const { el, svg } = makeKit(i, 'kit-yard-cat');
      el.style.width = W + 'px'; el.style.height = H + 'px';
      host.appendChild(el);
      const on = big ? i % L.length : 0;
      const [a, b] = span(on);
      cats.push({ el, svg, x: rnd(a, Math.max(a, b)), dir: Math.random() < 0.5 ? 1 : -1, mode: nextMode(), t: rnd(0, 400), until: rnd(1200, 3200), phase: rnd(0, 6), on });
    }
    const draw = (c: Cat, y: number, pose: Pose) => {
      poseKit(c.svg, pose);
      c.el.style.transform = `translate(${c.x.toFixed(1)}px, ${(-y).toFixed(1)}px) scale(${c.dir}, 1)`;
    };
    cats.forEach((c) => draw(c, L[c.on].h, { swing: 0 }));

    /** すぐ隣の段へだけ跳び移る（届く高さで、横にも近い段だけ。1回の跳びは短く） */
    function startLeap(c: Cat) {
      const here = L[c.on].h;
      const maxDy = wide ? 80 : 55, maxDx = wide ? 44 : 30;
      const cands = L.map((l, i) => ({ l, i })).filter(({ l, i }) => {
        if (i === c.on || Math.abs(l.h - here) > maxDy) return false;
        const [a, b] = span(i);
        const near = Math.min(Math.max(c.x, a), Math.max(a, b));   // その段でいちばん近い位置
        return Math.abs(near - c.x) <= maxDx;
      });
      if (!cands.length) return false;
      const { i } = cands[Math.floor(Math.random() * cands.length)];
      const [a, b] = span(i);
      const want = c.x + (Math.random() < 0.5 ? -1 : 1) * rnd(8, maxDx);
      const x1 = Math.min(Math.max(want, a), Math.max(a, b));
      if (Math.abs(x1 - c.x) > maxDx) return false;
      c.dir = x1 >= c.x ? 1 : -1;
      c.leap = { x0: c.x, y0: here, x1, y1: L[i].h, to: i, dur: 650 + Math.abs(x1 - c.x) * 3 };
      c.mode = 'leap'; c.t = 0;
      return true;
    }

    let running = false, visible = false, raf = 0, last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(50, now - last); last = now;
      for (const c of cats) {
        c.t += dt;
        let y = L[c.on].h, pose: Pose = { swing: 0 };
        if (c.mode === 'leap' && c.leap) {             // 段から段へ
          const k = Math.min(1, c.t / c.leap.dur), lp = c.leap;
          c.x = lp.x0 + (lp.x1 - lp.x0) * k;
          y = lp.y0 + (lp.y1 - lp.y0) * k + Math.sin(Math.PI * k) * (wide ? 22 : 16);
          pose = { jump: Math.min(1, Math.sin(Math.PI * k) * 1.6), tilt: -20 * Math.cos(Math.PI * k) };
          if (k >= 1) { c.on = lp.to; c.leap = undefined; c.mode = 'rest'; c.t = 0; c.until = rnd(300, 900); y = L[c.on].h; }
        } else {
          if (c.t > c.until) {
            c.t = 0;
            if (!(big && Math.random() < 0.12 && startLeap(c))) {
              c.mode = nextMode(); c.until = c.mode === 'rest' ? rnd(900, 2000) : c.mode === 'walk' ? rnd(3000, 6000) : rnd(900, 1600);
              if (Math.random() < 0.3) c.dir = c.dir === 1 ? -1 : 1;
            }
          }
          if (c.mode === 'hop') {                     // ぴょんぴょん
            const period = wide ? 520 : 460, hk = (c.t % period) / period, air = Math.sin(Math.PI * hk);
            c.x += c.dir * dt * 0.05;
            y += air * (wide ? 10 : 7);
            pose = { jump: Math.min(1, air * 1.3), tilt: -14 * Math.cos(Math.PI * hk) };
          } else if (c.mode === 'walk') {             // トコトコ
            c.phase += dt * 0.02;
            c.x += c.dir * dt * 0.035;
            y += Math.abs(Math.sin(c.phase)) * 2;
            pose = { phase: c.phase, swing: 1 };
          }
          if (c.mode !== 'leap') {
            const [a, b] = span(c.on);
            if (c.x < a || c.x > b) {                 // 段の端に来たら、跳び移るか向きを変える
              c.x = Math.min(Math.max(c.x, a), Math.max(a, b));
              if (!(big && startLeap(c))) c.dir = c.x <= a ? 1 : -1;
            }
          }
        }
        draw(c, y, pose);
      }
      raf = requestAnimationFrame(frame);
    };
    const sync = () => {
      const go = visible && !document.hidden && !pausedRef.current;
      if (go && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
      if (!go && running) { running = false; cancelAnimationFrame(raf); }
    };
    kick.current = sync;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); });
    io.observe(host);
    document.addEventListener('visibilitychange', sync);
    return () => {
      running = false; cancelAnimationFrame(raf); io.disconnect(); kick.current = () => {};
      document.removeEventListener('visibilitychange', sync); cats.forEach((c) => c.el.remove());
    };
  // L は big と wide から決まる
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, W, H, wide, big]);

  const rest = count - shown;
  return (
    <div className="kit-yard-wrap">
      <div ref={box} className={'kit-yard' + (big ? ' big' : '')} style={{ height }} role="img"
        aria-label={`${label}　子猫${count.toLocaleString('ja-JP')}匹`}>
        {big && L.slice(1).map((l, i) => (
          <span key={i} className="kit-ledge" style={{ left: `${l.a * 100}%`, width: `${(l.b - l.a) * 100}%`, bottom: l.h }} />
        ))}
      </div>
      <div className="row g8 t-sm t-sub" style={{ flexWrap: 'wrap' }}>
        <span>子猫 <b>{count.toLocaleString('ja-JP')}</b>匹（{label}）</span>
        {rest > 0 && <span className="t-nowrap">ほかに{rest.toLocaleString('ja-JP')}匹</span>}
        <button type="button" className="btn btn-outline kit-pause push" onClick={() => setPaused((p) => !p)}>
          {paused ? '猫を動かす' : '猫を止める'}
        </button>
      </div>
    </div>
  );
}
