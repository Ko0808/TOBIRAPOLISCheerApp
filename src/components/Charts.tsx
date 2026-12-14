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

export interface Series { key: string; name: string; color: string; values: number[] }

const H = 200;
const PAD = { l: 40, r: 132, t: 12, b: 28 };

function Tooltip({ x, w, children }: { x: number; w: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 80), w - 80);
  return <div className="viz-tip" role="status" aria-live="polite" style={{ left }}>{children}</div>;
}

/** 日付を横軸にした折れ線。系列ごとに線を引き、線の右はしに名前を出す。マウスを乗せると縦の線と値が出る。
 *  stack を付けると、系列を下から積み上げた面にする（合計と、その中の内訳の厚みが同時に見える）。
 *  percent を付けると、積み上げを1日ごとの割合（合計＝100%）にする */
export function LineChart({ labels, fulls, series: raw, unit, label, stack = false, percent = false }: { labels: string[]; fulls: string[]; series: Series[]; unit: string; label: string; stack?: boolean; percent?: boolean }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hi, setHi] = useState<number | null>(null);
  const n = labels.length;
  const totals = labels.map((_, i) => raw.reduce((a, s) => a + (s.values[i] || 0), 0));
  const series = percent ? raw.map((s) => ({ ...s, values: s.values.map((v, i) => (totals[i] ? Math.round((v / totals[i]) * 1000) / 10 : 0)) })) : raw;
  // 積み上げのときの、各系列の下の線と上の線
  const lows = series.map((_, k) => labels.map((__, i) => (stack ? series.slice(0, k).reduce((a, s) => a + s.values[i], 0) : 0)));
  const highs = series.map((s, k) => s.values.map((v, i) => (stack ? lows[k][i] + v : v)));
  const max = percent ? 100 : Math.max(1, ...highs.flat());
  const { top, step } = percent ? { top: 100, step: 25 } : niceTicks(max);
  const iw = w - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const xAt = (i: number) => PAD.l + (n <= 1 ? iw / 2 : (iw * i) / (n - 1));
  const yAt = (v: number) => PAD.t + ih - (v / top) * ih;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 64))));
  const path = (vals: number[]) => vals.map((v, i) => (i ? 'L' : 'M') + xAt(i).toFixed(1) + ' ' + yAt(v).toFixed(1)).join(' ');
  const area = (k: number) => highs[k].map((v, i) => (i ? 'L' : 'M') + xAt(i).toFixed(1) + ' ' + yAt(v).toFixed(1)).join(' ')
    + [...lows[k]].reverse().map((v, j) => ' L' + xAt(n - 1 - j).toFixed(1) + ' ' + yAt(v).toFixed(1)).join('') + ' Z';
  // 右はしの名前が重ならないように、近いときは上下にずらす（積み上げは帯のまん中に置く）
  const ends = series.map((s, k) => ({ s, y: yAt(stack ? (lows[k][n - 1] + highs[k][n - 1]) / 2 : s.values[n - 1] ?? 0) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - box.left) / iw) * (n - 1));
    setHi(Math.min(n - 1, Math.max(0, i)));
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') setHi((h) => Math.min(n - 1, (h ?? -1) + 1));
    else if (e.key === 'ArrowLeft') setHi((h) => Math.max(0, (h ?? n) - 1));
    else if (e.key === 'Escape') setHi(null);
    else return;
    e.preventDefault();
  };

  return (
    <div className="viz" ref={ref}>
      {series.length > 1 && <div className="viz-legend t-sm">
        {series.map((s) => <span key={s.key}><span className="viz-key line" style={{ borderTopColor: s.color }} /> {s.name}</span>)}
      </div>}
      <svg width={w} height={H} role="img" tabIndex={0} onKeyDown={onKey} onBlur={() => setHi(null)} aria-label={label + 'の折れ線グラフ。左右のキーで日を動かすと値が出ます'}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={w - PAD.r} y1={yAt(t)} y2={yAt(t)} className={t === 0 ? 'viz-base' : 'viz-grid'} />
            <text x={PAD.l - 6} y={yAt(t) + 4} textAnchor="end" className="viz-tick">{t}{percent ? '%' : ''}</text>
          </g>
        ))}
        {labels.map((l, i) => (i % every === 0 && n - 1 - i >= every / 2) || i === n - 1 ? (
          <text key={fulls[i]} x={xAt(i)} y={H - 8} textAnchor="middle" className="viz-tick">{l}</text>
        ) : null)}
        {stack && series.map((s, k) => <path key={'a' + s.key} d={area(k)} className="viz-area" style={{ fill: s.color }} />)}
        {series.map((s, k) => <path key={s.key} d={path(highs[k])} className="viz-line" style={{ stroke: s.color }} />)}
        {ends.map(({ s, y }) => (
          <text key={s.key} x={w - PAD.r + 8} y={y + 4} className="viz-end">{s.name}</text>
        ))}
        {hi !== null && (
          <g pointerEvents="none">
            <line x1={xAt(hi)} x2={xAt(hi)} y1={PAD.t} y2={PAD.t + ih} className="viz-cross" />
            {series.map((s, k) => <circle key={s.key} cx={xAt(hi)} cy={yAt(highs[k][hi])} r={5} className="viz-dot" style={{ fill: s.color }} />)}
          </g>
        )}
        <rect x={PAD.l} y={PAD.t} width={iw} height={ih} fill="transparent" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHi(null)} />
      </svg>
      {hi !== null && (
        <Tooltip x={xAt(hi)} w={w}>
          <div className="t-xs t-sub">{fulls[hi]}</div>
          {[...raw].reverse().map((s) => (
            <div key={s.key} className="row g6 t-sm"><span className="viz-key" style={{ background: s.color }} /><span className="grow">{s.name}</span><span className="t-bold">{s.values[hi]}{unit}</span>{raw.length > 1 && <span className="t-sub">{totals[hi] ? Math.round((s.values[hi] / totals[hi]) * 100) : 0}%</span>}</div>
          ))}
          {raw.length > 1 && <div className="t-xs t-sub">合計 {totals[hi]}{unit}</div>}
        </Tooltip>
      )}
    </div>
  );
}

export interface Part { key: string; label: string; v: number; color: string }

/** 内訳の円グラフ。名前と数と割合は横の一覧に必ず出す（色だけで見分けさせない） */
export function PieChart({ parts, unit, empty = 'この期間はまだいません' }: { parts: Part[]; unit: string; empty?: string }) {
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
      {total === 0 && <p className="t-sm t-sub">{empty}</p>}
    </div>
  );
}

/** parent を付けた段は、その段から分かれた枝（ジャンルなど）。枝どうしは重なりうるので、割合は親の段に対して出す */
export interface Stage { label: string; n: number; by?: Record<string, number>; parent?: number }
export interface StagePart { key: string; label: string; color: string }

/** 流れの図（じょうご）。上から順に細っていく。上の段から何%残ったかと、最初から何%かを出す。
 *  parts を渡すと、各段の棒をその内訳（入口など）の割合で分けて色を塗る。分けた区切りは 2px のすき間 */
export function Funnel({ stages, unit, parts }: { stages: Stage[]; unit: string; parts?: StagePart[] }) {
  const top = Math.max(1, stages[0]?.n || 0);
  const [hi, setHi] = useState<{ stage: number; key: string } | null>(null);
  const split = !!parts && parts.length >= 2;
  return (
    <ol className="funnel">
      {stages.map((s, i) => {
        const par = s.parent ?? i - 1;
        const prev = i > 0 ? stages[par].n : 0;
        const w = Math.max(s.n > 0 ? 1.5 : 0, (s.n / top) * 100);
        const segs = split ? parts!.map((p) => ({ ...p, v: s.by?.[p.key] || 0 })).filter((p) => p.v > 0) : [];
        const tip = hi && hi.stage === i ? segs.find((g) => g.key === hi.key) : undefined;
        return (
          <li key={s.label} className={s.parent !== undefined ? 'funnel-branch' : undefined}>
            {s.parent !== undefined && s.parent !== stages[i - 1].parent && <span className="t-xs t-sub funnel-branch-head">「{stages[s.parent].label}」の人が達成したジャンル（1人が2つ以上に入ることがあります）</span>}
            <div className="spread t-md">
              <span className="t-bold">{s.label}</span>
              <span className="t-nowrap"><span className="t-bold">{s.n}{unit}</span>
                {i > 0 && <span className="t-sub">　最初から {Math.round((s.n / top) * 100)}%</span>}
              </span>
            </div>
            <div className="funnel-track">
              {split ? (
                <div className="funnel-split" style={{ width: w + '%' }} onPointerLeave={() => setHi(null)}>
                  {segs.map((g) => {
                    const label = g.label + '：' + g.v + unit + '（この段の' + Math.round((g.v / Math.max(1, s.n)) * 100) + '%）';
                    return (
                      <span
                        key={g.key} role="img" aria-label={label} tabIndex={0}
                        className={hi && hi.stage === i && hi.key !== g.key ? 'dim' : ''}
                        style={{ flexGrow: g.v, background: g.color }}
                        onPointerEnter={() => setHi({ stage: i, key: g.key })}
                        onFocus={() => setHi({ stage: i, key: g.key })} onBlur={() => setHi(null)}
                        onClick={() => setHi({ stage: i, key: g.key })}
                      />
                    );
                  })}
                </div>
              ) : <span className="funnel-bar" style={{ width: w + '%', opacity: 1 - i * 0.13 }} />}
            </div>
            {tip
              ? <div className="t-xs funnel-tip"><span className="viz-key" style={{ background: tip.color }} /> {tip.label}　<span className="t-bold">{tip.v}{unit}</span>　この段の{Math.round((tip.v / Math.max(1, s.n)) * 100)}%{i > 0 && stages[0].by?.[tip.key] ? '　同じ色で見に来た人の' + Math.round((tip.v / stages[0].by[tip.key]) * 100) + '%がここまで進んだ' : ''}</div>
              : i > 0 && <div className="t-xs t-sub">{s.parent !== undefined ? '「' + stages[par].label + '」の ' + (prev ? Math.round((s.n / prev) * 100) : 0) + '%' : '上の段の ' + (prev ? Math.round((s.n / prev) * 100) : 0) + '% が進んだ'}</div>}
          </li>
        );
      })}
    </ol>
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
