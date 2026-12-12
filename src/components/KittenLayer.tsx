// 達成のたびに子猫を1匹出す層。押したボタンからひょこっと出て、トコトコ歩き、
// PC は左下の応援ポイントの箱、スマホは下のタブの「マイページ」にぴょんと飛びこんで消える。
// 届いたときに預かっていたポイントを返すので、箱の数はそこで増える。続けて達成したら順に出る。
// 動きを減らす設定のときは出さず、ポイントはすぐ増える。
import { useEffect, useRef } from 'react';
import { KIT_DEFS, kittenBus, makeKit, poseKit } from '../logic/kitten';
import { isWideNow } from '../hooks/useIsWide';

const W = 60, H = 50;            // 画面での猫の大きさ（px）
const T_POP = 520, T_JUMP = 600; // 飛び出す・飛びこむ時間（ms）
const SPEED = 0.36;              // 歩く速さ（px/ms）
const T_HOP = 430, HOP_H = 34;   // PC で跳ねる1回の時間（ms）と高さ（px）
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const easeIn = (t: number) => t * t;

function visible(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement) || !el.isConnected) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

/** 飛びこむ先。PC は応援ポイントの箱、無ければ（帯をたたんでいるときなど）マイページのボタン */
function findTarget(): HTMLElement | null {
  const box = document.querySelector('[data-kit-target="points"]');
  if (visible(box)) return box;
  const tabs = [...document.querySelectorAll('[data-kit-target="mypage"]')];
  return (tabs.find(visible) as HTMLElement | undefined) ?? null;
}

export function KittenLayer() {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let pressed: HTMLElement | null = null;    // 最後に押したボタン（猫が出てくる場所）
    const onPress = (e: Event) => {
      const b = (e.target as Element | null)?.closest?.('button, a, [role="button"]');
      if (b instanceof HTMLElement) pressed = b;
    };
    document.addEventListener('pointerdown', onPress, true);
    document.addEventListener('keydown', onPress, true);

    let nth = 0;
    let raf = 0;                                 // 飛んでいる猫のコマ（片付けで止める）
    const hostEl = layer.current;
    const queue: { points: number; from: DOMRect | null }[] = [];
    let busy = false;

    function next() {
      if (busy) return;
      const job = queue.shift();
      if (!job) return;
      busy = true;
      fly(job.points, job.from, () => { busy = false; next(); });
    }

    function fly(points: number, fromRect: DOMRect | null, done: () => void) {
      const host = layer.current;
      const target = findTarget();
      if (!host || !target) { kittenBus.release(points); done(); return; }
      const vw = window.innerWidth, vh = window.innerHeight;
      const B = fromRect ?? new DOMRect(vw / 2 - 40, vh / 2 - 20, 80, 40);
      const T = target.getBoundingClientRect();

      const { el, svg } = makeKit(nth++, 'kit-runner');
      host.appendChild(el);
      const hop = isWideNow();   // PC は広いので、ぴょんぴょん大きく跳ねながら進む

      // 進む向き（箱が左なら左を向く）
      const tcx = T.left + T.width / 2, tcy = T.top + T.height / 2;
      const dir = tcx < B.left + B.width / 2 ? -1 : 1;
      const x0 = B.left + B.width / 2 - W / 2, y0 = B.top + B.height / 2 - H / 2;
      const ground0 = Math.min(vh - H - 4, B.bottom - H + 6);           // ボタンの下の線に降りる
      const walkStart = x0 + dir * 46;
      const tx = tcx - W / 2, ty = tcy - H / 2;
      const jumpFrom = tx - dir * (W + 36);                              // 箱の手前で踏み切る
      const ground1 = Math.min(vh - H - 4, Math.max(T.top - H * 0.55, 4)); // 踏み切るときの高さ
      const dist = Math.hypot(jumpFrom - walkStart, ground1 - ground0);
      let tWalk = Math.min(2000, Math.max(350, dist / SPEED));
      if (hop) tWalk = Math.max(1, Math.round(tWalk / T_HOP)) * T_HOP;   // 跳ねの途中で踏み切らない
      const t0 = performance.now();
      let last = t0, phase = 0;

      const frame = (now: number) => {
        const t = now - t0, dt = now - last; last = now;
        let x: number, y: number, sc = 1, op = 1;
        let pose = { phase: 0, swing: 0, jump: 0, tilt: 0 };
        if (t < T_POP) {                                   // ボタンからひょこっと飛び出す
          const k = t / T_POP;
          x = x0 + (walkStart - x0) * ease(k);
          y = y0 + (ground0 - y0) * k - Math.sin(Math.PI * k) * 60;
          sc = 0.35 + 0.65 * ease(Math.min(1, k * 1.6)); op = Math.min(1, k * 4);
          pose = { phase: 0, swing: 0, jump: 1 - k, tilt: -20 * (1 - k) + 10 * Math.sin(Math.PI * k) };
        } else if (t < T_POP + tWalk && hop) {             // PC: ぴょんぴょん跳ねて進む
          const k = (t - T_POP) / tWalk;
          const hk = ((t - T_POP) % T_HOP) / T_HOP;          // 1回の跳ねの中の位置
          const air = Math.sin(Math.PI * hk);
          x = walkStart + (jumpFrom - walkStart) * k;
          y = ground0 + (ground1 - ground0) * k - air * HOP_H;
          sc = 1 + 0.05 * air;
          pose = { phase: 0, swing: 0, jump: Math.min(1, air * 1.3), tilt: -14 * Math.cos(Math.PI * hk) };
        } else if (t < T_POP + tWalk) {                    // スマホ: トコトコ歩く
          const k = (t - T_POP) / tWalk;
          x = walkStart + (jumpFrom - walkStart) * k;
          phase += dt * 0.022;
          y = ground0 + (ground1 - ground0) * k - Math.abs(Math.sin(phase)) * 3;
          pose = { phase, swing: 1, jump: 0, tilt: Math.sin(phase * 2) * 1.5 };
        } else if (t < T_POP + tWalk + T_JUMP) {           // 箱の真ん中へぴょんと飛びこむ
          const k = (t - T_POP - tWalk) / T_JUMP;
          x = jumpFrom + (tx - jumpFrom) * ease(k);
          y = ground1 + (ty - ground1) * easeIn(k) - Math.sin(Math.PI * Math.min(1, k * 1.15)) * 55;
          sc = 1 - 0.75 * easeIn(Math.max(0, (k - 0.45) / 0.55));
          op = 1 - Math.max(0, (k - 0.75) / 0.25);
          const up = Math.min(1, k * 3);
          pose = { phase: 0, swing: 0, jump: up, tilt: k < 0.5 ? -22 * up : -22 + 50 * (k - 0.5) };
        } else {
          el.remove();
          kittenBus.release(points);
          target.animate(
            [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(.98)' }, { transform: 'scale(1)' }],
            { duration: 420, easing: 'ease-out' },
          );
          done();
          return;
        }
        poseKit(svg, pose);
        el.style.opacity = String(op);
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(sc * dir).toFixed(3)}, ${sc.toFixed(3)})`;
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }

    kittenBus.setLauncher((points) => {
      if (reduce.matches || !findTarget()) return false;
      const from = visible(pressed) ? pressed.getBoundingClientRect() : null;
      queue.push({ points, from });
      next();
      return true;
    });
    return () => {
      cancelAnimationFrame(raf);
      hostEl?.querySelectorAll('.kit-runner').forEach((el) => el.remove());
      kittenBus.setLauncher(null);
      document.removeEventListener('pointerdown', onPress, true);
      document.removeEventListener('keydown', onPress, true);
    };
  }, []);

  return (
    <div ref={layer} className="kit-layer" aria-hidden="true">
      <svg width="0" height="0" style={{ position: 'absolute' }} dangerouslySetInnerHTML={{ __html: `<defs>${KIT_DEFS}</defs>` }} />
    </div>
  );
}
