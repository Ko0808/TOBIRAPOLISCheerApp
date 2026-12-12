// 子猫の広場。達成の数だけ子猫がいて、ぴょんぴょん跳ねたり歩いたり休んだりする。
// たくさんいるときは cap 匹まで出し、残りは数で書く。画面の外にあるときと、動きを減らす設定のときは止める。
import { useEffect, useRef } from 'react';
import { makeKit, poseKit } from '../logic/kitten';
import { useApp } from '../state/AppContext';

type Mode = 'hop' | 'walk' | 'rest';
interface Cat { el: HTMLElement; svg: SVGSVGElement; x: number; dir: 1 | -1; mode: Mode; t: number; until: number; phase: number }

export function KittenYard({ count, cap = 12, label }: { count: number; cap?: number; label: string }) {
  const { wide } = useApp();
  const box = useRef<HTMLDivElement>(null);
  const shown = Math.min(count, wide ? cap : Math.min(cap, 8));   // スマホは狭いので少なめ
  const W = wide ? 56 : 44, H = Math.round(W * 50 / 60);

  useEffect(() => {
    const host = box.current;
    if (!host) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const nextMode = (): Mode => { const r = Math.random(); return r < 0.5 ? 'hop' : r < 0.8 ? 'walk' : 'rest'; };
    const cats: Cat[] = [];
    const width = () => host.clientWidth - W;
    for (let i = 0; i < shown; i++) {
      const { el, svg } = makeKit(i, 'kit-yard-cat');
      el.style.width = W + 'px'; el.style.height = H + 'px';
      host.appendChild(el);
      const x = shown > 1 ? (width() * i) / (shown - 1) : width() / 2;
      cats.push({ el, svg, x, dir: Math.random() < 0.5 ? 1 : -1, mode: reduce ? 'rest' : nextMode(), t: rnd(0, 400), until: rnd(1200, 3200), phase: rnd(0, 6) });
    }
    const draw = (c: Cat, lift: number, pose: Parameters<typeof poseKit>[1]) => {
      poseKit(c.svg, pose);
      c.el.style.transform = `translate(${c.x.toFixed(1)}px, ${(-lift).toFixed(1)}px) scale(${c.dir}, 1)`;
    };
    cats.forEach((c) => draw(c, 0, { swing: 0 }));
    if (reduce) return () => cats.forEach((c) => c.el.remove());

    let on = true, raf = 0, last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(50, now - last); last = now;
      const maxX = width();
      for (const c of cats) {
        c.t += dt;
        if (c.t > c.until) { c.mode = nextMode(); c.t = 0; c.until = c.mode === 'rest' ? rnd(700, 1800) : rnd(1400, 3600); if (Math.random() < 0.3) c.dir = c.dir === 1 ? -1 : 1; }
        let lift = 0, pose: Parameters<typeof poseKit>[1] = { swing: 0 };
        if (c.mode === 'hop') {                       // ぴょんぴょん
          const period = wide ? 520 : 460, hk = (c.t % period) / period, air = Math.sin(Math.PI * hk);
          c.x += c.dir * dt * (wide ? 0.11 : 0.08);
          lift = air * (wide ? 30 : 20);
          pose = { jump: Math.min(1, air * 1.3), tilt: -14 * Math.cos(Math.PI * hk) };
        } else if (c.mode === 'walk') {               // トコトコ
          c.phase += dt * 0.02;
          c.x += c.dir * dt * 0.045;
          lift = Math.abs(Math.sin(c.phase)) * 2;
          pose = { phase: c.phase, swing: 1 };
        }
        if (c.x < 0) { c.x = 0; c.dir = 1; } else if (c.x > maxX) { c.x = maxX; c.dir = -1; }
        draw(c, lift, pose);
      }
      if (on) raf = requestAnimationFrame(frame);
    };
    const start = () => { if (!on) { on = true; last = performance.now(); raf = requestAnimationFrame(frame); } };
    const stop = () => { on = false; cancelAnimationFrame(raf); };
    on = false;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop()));
    io.observe(host);
    const vis = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', vis);
    return () => { stop(); io.disconnect(); document.removeEventListener('visibilitychange', vis); cats.forEach((c) => c.el.remove()); };
  }, [shown, W, H, wide]);

  const rest = count - shown;
  return (
    <div className="kit-yard-wrap">
      <div ref={box} className="kit-yard" style={{ height: H + (wide ? 44 : 30) }} role="img"
        aria-label={`${label}　子猫${count.toLocaleString('ja-JP')}匹`} />
      <div className="spread t-sm t-sub">
        <span>子猫 <b>{count.toLocaleString('ja-JP')}</b>匹（{label}）</span>
        {rest > 0 && <span className="t-nowrap">ほかに{rest.toLocaleString('ja-JP')}匹</span>}
      </div>
    </div>
  );
}
