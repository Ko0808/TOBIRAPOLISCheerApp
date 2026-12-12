// 管理画面のデータ画面のグラフ（SVG を手で描く。外の部品は使わない）。
// 決まり（dataviz の手順）: 線は2px、棒の先は4pxの丸み、目盛りの線は細く薄く、軸は1本だけ。
// 色は entity ごとに固定（--viz-1〜5）。文字の色は系列の色にしない。マウスを乗せると値が出る。
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** 目盛りのきりのいい上限と間隔 */
function niceTicks(max: number, count = 4) {
  if (max <= 0) return { top: count, step: 1 };
  const raw = max / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
  const st = Math.max(1, Math.ceil(step));
  return { top: st * Math.ceil(max / st), step: st };
}

export interface Point { label: string; full: string; v: number; prev?: number }

const H = 240;
const PAD = { l: 40, r: 12, t: 12, b: 28 };

function Tooltip({ x, w, children }: { x: number; w: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 70), w - 70);
  return <div className="viz-tip" style={{ left }}>{children}</div>;
}

/** 日付を横軸にしたグラフ。kind で折れ線と棒を切りかえる */
export function TimeChart({ data, kind, unit, name, prevName, what }: { data: Point[]; kind: 'line' | 'bar'; unit: string; name: string; prevName?: string; what: string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hi, setHi] = useState<number | null>(null);
  const showPrev = kind === 'line' && !!prevName && data.some((d) => d.prev !== undefined);
  const max = Math.max(1, ...data.map((d) => Math.max(d.v, showPrev ? d.prev ?? 0 : 0)));
  const { top, step } = niceTicks(max);
  const iw = w - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const n = data.length;
  const slot = iw / Math.max(1, n);
  const xAt = (i: number) => (kind === 'bar' ? PAD.l + slot * i + slot / 2 : PAD.l + (n <= 1 ? iw / 2 : (iw * i) / (n - 1)));
  const yAt = (v: number) => PAD.t + ih - (v / top) * ih;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 64))));
  const path = (vals: number[]) => vals.map((v, i) => (i ? 'L' : 'M') + xAt(i).toFixed(1) + ' ' + yAt(v).toFixed(1)).join(' ');
  const barW = Math.max(2, Math.min(28, slot - 2));
  const r = Math.min(4, barW / 2);

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left;
    const i = kind === 'bar' ? Math.floor(x / slot) : Math.round((x / iw) * (n - 1));
    setHi(Math.min(n - 1, Math.max(0, i)));
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') setHi((h) => Math.min(n - 1, (h ?? -1) + 1));
    else if (e.key === 'ArrowLeft') setHi((h) => Math.max(0, (h ?? n) - 1));
    else if (e.key === 'Escape') setHi(null);
    else return;
    e.preventDefault();
  };
  const p = hi === null ? null : data[hi];

  return (
    <div className="viz" ref={ref}>
      {showPrev && (
        <div className="viz-legend t-sm">
          <span><span className="viz-key line" /> {name}</span>
          <span><span className="viz-key line prev" /> {prevName}</span>
        </div>
      )}
      <svg
        width={w} height={H} role="img" tabIndex={0} onKeyDown={onKey} onBlur={() => setHi(null)}
        aria-label={name + 'の' + (kind === 'line' ? '折れ線' : '棒') + 'グラフ。左右のキーで日を動かすと値が出ます'}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={w - PAD.r} y1={yAt(t)} y2={yAt(t)} className={t === 0 ? 'viz-base' : 'viz-grid'} />
            <text x={PAD.l - 6} y={yAt(t) + 4} textAnchor="end" className="viz-tick">{t}</text>
          </g>
        ))}
        {data.map((d, i) => (i % every === 0 || i === n - 1) && (n - 1 - i >= every || i === n - 1) ? (
          <text key={d.full} x={xAt(i)} y={H - 8} textAnchor="middle" className="viz-tick">{d.label}</text>
        ) : null)}
        {kind === 'bar' && data.map((d, i) => {
          const x = xAt(i) - barW / 2;
          const y = yAt(d.v);
          const h = PAD.t + ih - y;
          if (h <= 0) return null;
          const rr = Math.min(r, h);
          return (
            <path
              key={d.full}
              className={'viz-bar' + (hi !== null && hi !== i ? ' dim' : '')}
              d={`M${x} ${y + h}V${y + rr}Q${x} ${y} ${x + rr} ${y}H${x + barW - rr}Q${x + barW} ${y} ${x + barW} ${y + rr}V${y + h}Z`}
            />
          );
        })}
        {kind === 'line' && (
          <>
            {showPrev && <path d={path(data.map((d) => d.prev ?? 0))} className="viz-line prev" />}
            <path d={path(data.map((d) => d.v))} className="viz-line" />
          </>
        )}
        {p && hi !== null && (
          <g pointerEvents="none">
            {kind === 'line' && <line x1={xAt(hi)} x2={xAt(hi)} y1={PAD.t} y2={PAD.t + ih} className="viz-cross" />}
            {kind === 'line' && showPrev && p.prev !== undefined && <circle cx={xAt(hi)} cy={yAt(p.prev)} r={4} className="viz-dot prev" />}
            {kind === 'line' && <circle cx={xAt(hi)} cy={yAt(p.v)} r={5} className="viz-dot" />}
          </g>
        )}
        <rect
          x={PAD.l} y={PAD.t} width={iw} height={ih} fill="transparent"
          onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHi(null)}
        />
      </svg>
      {p && hi !== null && (
        <Tooltip x={xAt(hi)} w={w}>
          <div className="t-xs t-sub">{p.full}</div>
          <div className="t-bold">{showPrev ? name : what} {p.v}{unit}</div>
          {showPrev && p.prev !== undefined && <div className="t-xs">{prevName} {p.prev}{unit}</div>}
        </Tooltip>
      )}
    </div>
  );
}

export interface Part { key: string; label: string; v: number; color: string }

/** 内訳の円グラフ。名前と数と割合は横の一覧に必ず出す（色だけで見分けさせない） */
export function PieChart({ parts, unit }: { parts: Part[]; unit: string }) {
  const [hi, setHi] = useState<string | null>(null);
  const total = parts.reduce((a, b) => a + b.v, 0);
  const R = 92;
  const C = 100;
  const shown = parts.filter((p) => p.v > 0);
  const ends = shown.map((_, i) => shown.slice(0, i + 1).reduce((a, b) => a + b.v, 0));
  const arcs = shown.map((p, i) => {
    const a0 = ((ends[i] - p.v) / total) * Math.PI * 2 - Math.PI / 2;
    const a1 = (ends[i] / total) * Math.PI * 2 - Math.PI / 2;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const d = shown.length === 1
      ? `M${C} ${C - R}A${R} ${R} 0 1 1 ${C - 0.01} ${C - R}Z`
      : `M${C} ${C}L${C + R * Math.cos(a0)} ${C + R * Math.sin(a0)}A${R} ${R} 0 ${large} 1 ${C + R * Math.cos(a1)} ${C + R * Math.sin(a1)}Z`;
    return { ...p, d };
  });
  const pc = (v: number) => (total ? Math.round((v / total) * 100) : 0) + '%';
  return (
    <div className="viz-pie">
      <svg width={200} height={200} viewBox="0 0 200 200" role="img" aria-label={'円グラフ。' + parts.map((p) => p.label + ' ' + p.v + unit).join('、')}>
        {total === 0 && <circle cx={C} cy={C} r={R} className="viz-empty" />}
        {arcs.map((a) => (
          <path
            key={a.key} d={a.d} fill={a.color} className={'viz-slice' + (hi && hi !== a.key ? ' dim' : '')}
            onPointerEnter={() => setHi(a.key)} onPointerLeave={() => setHi(null)}
          />
        ))}
      </svg>
      <ul className="viz-parts">
        {parts.map((p) => (
          <li key={p.key} className={hi === p.key ? 'on' : ''} onPointerEnter={() => setHi(p.key)} onPointerLeave={() => setHi(null)}>
            <span className="viz-key" style={{ background: p.color }} />
            <span className="grow">{p.label}</span>
            <span className="t-bold">{p.v}{unit}</span>
            <span className="t-sub viz-pc">{pc(p.v)}</span>
          </li>
        ))}
      </ul>
      {total === 0 && <p className="t-sm t-sub">この期間はまだいません</p>}
    </div>
  );
}

/** 内訳の横棒。多い順に並べる。名前と数は棒の横に出す */
export function RankBars({ parts, unit }: { parts: Part[]; unit: string }) {
  const sorted = [...parts].sort((a, b) => b.v - a.v);
  const max = Math.max(1, ...sorted.map((p) => p.v));
  const total = parts.reduce((a, b) => a + b.v, 0);
  return (
    <div className="stack g8">
      {sorted.map((p) => (
        <div key={p.key} className="stack g2" title={p.label + ' ' + p.v + unit}>
          <div className="spread t-md">
            <span>{p.label}</span>
            <span className="t-bold t-nowrap">{p.v}{unit} <span className="t-sub" style={{ fontWeight: 400 }}>{total ? Math.round((p.v / total) * 100) : 0}%</span></span>
          </div>
          <div className="viz-hbar"><span style={{ width: (p.v / max) * 100 + '%', background: p.color }} /></div>
        </div>
      ))}
    </div>
  );
}

export interface Col<R> { key: string; label: string; num?: boolean; get: (r: R) => number | string; show?: (r: R) => ReactNode }

/** 見出しを押すと並べかわる表 */
export function SortTable<R>({ rows, cols, initial, caption, rowKey }: { rows: R[]; cols: Col<R>[]; initial: { key: string; desc: boolean }; caption: string; rowKey: (r: R) => string }) {
  const [sort, setSort] = useState(initial);
  const col = cols.find((c) => c.key === sort.key) || cols[0];
  const sorted = [...rows].sort((a, b) => {
    const x = col.get(a);
    const y = col.get(b);
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ja');
    return sort.desc ? -c : c;
  });
  return (
    <div className="card table-wrap">
      <table className="ptable">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {cols.map((c) => {
              const on = c.key === sort.key;
              return (
                <th key={c.key} scope="col" className={c.num ? 'num' : ''} aria-sort={on ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
                  <button type="button" className="sort-btn" onClick={() => setSort({ key: c.key, desc: on ? !sort.desc : !!c.num })}>
                    {c.label}<span aria-hidden="true" className="sort-mark">{on ? (sort.desc ? '▼' : '▲') : '↕'}</span>
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={rowKey(r)}>
              {cols.map((c, i) => {
                const v = c.show ? c.show(r) : c.get(r);
                return i === 0 ? <th key={c.key} scope="row">{v}</th> : <td key={c.key} className={c.num ? 'num' : ''}>{v}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
