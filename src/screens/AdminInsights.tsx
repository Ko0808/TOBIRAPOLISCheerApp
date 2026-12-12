// 管理画面の「概要」＝データ画面。YouTube アナリティクスの詳細モードを手本に、
// 期間・日／週・指標を上の1列で選び、日付を横軸にしたグラフと、内訳と、並べかえできる表を出す。
// グラフの使い分け（調べた結果、技術仕様書にも書く）:
//   折れ線 … 日ごとの増え減り（流れ）を見る。前の期間と重ねて比べられる。既定
//   棒     … 1日（1週）ずつの量をくらべる。日数が少ないときやイベントの日の山を見るとき
//   円     … 全体の中の割合（入口の内訳）。日付の流れには使えないので、内訳のほうだけで選べる
import { useState } from 'react';
import { useApp } from '../state/AppContext';
import type { AdminView } from '../hooks/useAdminData';
import type { DailyRow } from '../supabase/admin-api';
import { fmt } from '../logic/format';
import { PieChart, RankBars, SortTable, TimeChart, type Col, type Part, type Point } from '../components/Charts';
import { Bar } from '../components/parts';

type Metric = 'visitors' | 'newUsers' | 'google' | 'achievements';
type Range = 7 | 28 | 90;
type Grain = 'day' | 'week';

const METRICS: { key: Metric; label: string; unit: string; note: string }[] = [
  { key: 'visitors', label: '来訪者', unit: '人', note: 'その日に開いた人（1日1人で数える）の合計' },
  { key: 'newUsers', label: '新しく来た人', unit: '人', note: '初めて開いた人' },
  { key: 'google', label: 'Googleでつないだ人', unit: '人', note: '新しく来た人のうち、いまGoogleでつないでいる人' },
  { key: 'achievements', label: '達成', unit: '件', note: '記録された達成の数' },
];
const RANGES: Range[] = [7, 28, 90];
/** 入口の色は入口ごとに固定（期間を変えても色が入れかわらない） */
const REF_COLOR: Record<string, string> = { A: 'var(--viz-1)', B: 'var(--viz-2)', C: 'var(--viz-3)', D: 'var(--viz-4)', '': 'var(--viz-5)' };

const md = (day: string) => Number(day.slice(5, 7)) + '/' + Number(day.slice(8, 10));
const sum = (rows: DailyRow[], m: Metric) => rows.reduce((a, r) => a + r[m], 0);
const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0) + '%';

/** 後ろから7日ずつまとめる（最後の週が今日で終わるように） */
function byWeek(rows: DailyRow[]): DailyRow[][] {
  const out: DailyRow[][] = [];
  for (let end = rows.length; end > 0; end -= 7) out.unshift(rows.slice(Math.max(0, end - 7), end));
  return out;
}

function Delta({ now, before }: { now: number; before: number }) {
  if (before === 0) return <span className="t-sm t-sub">前の期間 0</span>;
  const d = Math.round(((now - before) / before) * 100);
  const cls = d > 0 ? 'delta up' : d < 0 ? 'delta down' : 'delta';
  return <span className={'t-sm ' + cls}>{d > 0 ? '▲ ' : d < 0 ? '▼ ' : '± '}{Math.abs(d)}%<span className="t-sub">　前の期間 {fmt(before)}</span></span>;
}

function Pills<K extends string | number>({ label, items, value, onPick, disabled }: { label: string; items: { key: K; label: string }[]; value: K; onPick: (k: K) => void; disabled?: (k: K) => string | null }) {
  return (
    <div role="group" aria-label={label} className="row g6 viz-pills">
      <span className="t-sm t-sub">{label}</span>
      {items.map((it) => {
        const why = disabled?.(it.key) || null;
        return (
          <button key={String(it.key)} type="button" className="pill" aria-pressed={value === it.key} disabled={!!why} title={why || undefined} onClick={() => onPick(it.key)}>
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

export function Insights({ d }: { d: AdminView }) {
  const { act } = useApp();
  const [range, setRange] = useState<Range>(28);
  const [grain, setGrain] = useState<Grain>('day');
  const [metric, setMetric] = useState<Metric>('visitors');
  const [kind, setKind] = useState<'line' | 'bar'>('line');
  const [compare, setCompare] = useState(true);
  const [partKind, setPartKind] = useState<'pie' | 'bar'>('pie');
  const [showTable, setShowTable] = useState(false);

  const all = d.daily;
  const cur = all.slice(-range);
  const prev = all.slice(-range * 2, -range);
  const M = METRICS.find((m) => m.key === metric)!;
  const g: Grain = range === 7 ? 'day' : grain;

  const buckets = g === 'day' ? cur.map((r) => [r]) : byWeek(cur);
  const prevBuckets = g === 'day' ? prev.map((r) => [r]) : byWeek(prev);
  const pts: Point[] = buckets.map((b, i) => {
    const first = b[0].day;
    const last = b[b.length - 1].day;
    const pb = prevBuckets[i - (buckets.length - prevBuckets.length)];
    return {
      label: md(first),
      full: g === 'day' ? first.replace(/-/g, '/') : md(first) + '〜' + md(last) + (b.length < 7 ? '（' + b.length + '日分）' : 'の週'),
      v: sum(b, metric),
      prev: compare && pb ? sum(pb, metric) : undefined,
    };
  });

  const newTotal = sum(cur, 'newUsers');
  const parts: Part[] = d.entries.map((e) => ({
    key: e.ref || 'none',
    label: (e.ref ? e.ref + '　' : '') + e.label,
    v: cur.reduce((a, r) => a + (r.byRef[e.ref] || 0), 0),
    color: REF_COLOR[e.ref] || 'var(--viz-5)',
  }));

  type EntryRow = (typeof d.entries)[number] & { period: number };
  const entryRows: EntryRow[] = d.entries.map((e, i) => ({ ...e, period: parts[i].v }));
  const entryCols: Col<EntryRow>[] = [
    { key: 'ref', label: '入口', get: (r) => r.ref || 'Z', show: (r) => <>{r.ref ? <span className="ref-tag">{r.ref}</span> : null}{r.label}</> },
    { key: 'period', label: 'この期間に来た人', num: true, get: (r) => r.period },
    { key: 'share', label: '期間の割合', num: true, get: (r) => (newTotal ? r.period / newTotal : 0), show: (r) => pct(r.period, newTotal) },
    { key: 'opened', label: 'これまでの合計', num: true, get: (r) => r.opened },
    { key: 'google', label: 'うちGoogle', num: true, get: (r) => r.google },
    { key: 'rate', label: 'つないだ割合', num: true, get: (r) => (r.opened ? r.google / r.opened : 0), show: (r) => pct(r.google, r.opened) },
  ];

  type DayRow = { key: string; label: string; visitors: number; newUsers: number; google: number; achievements: number };
  const dayRows: DayRow[] = buckets.map((b, i) => ({
    key: b[0].day, label: pts[i].full,
    visitors: sum(b, 'visitors'), newUsers: sum(b, 'newUsers'), google: sum(b, 'google'), achievements: sum(b, 'achievements'),
  }));
  const dayCols: Col<DayRow>[] = [
    { key: 'key', label: g === 'day' ? '日付' : '週', get: (r) => r.key, show: (r) => r.label },
    ...METRICS.map((m) => ({ key: m.key, label: m.label, num: true, get: (r: DayRow) => r[m.key] })),
  ];

  const depthMax = Math.max(1, ...d.depth.map((x) => x.n));
  const S = d.summary;

  return (
    <div className="stack g14">
      {!d.live && <p className="note-warn t-sm" style={{ padding: '6px 12px' }}>見本：日ごとの数は形を見るための見本です。本物は Supabase の admin_daily() から取ります</p>}

      <div className="card viz-filters">
        <Pills<Range> label="期間" value={range} onPick={setRange} items={RANGES.map((r) => ({ key: r, label: '過去' + r + '日' }))} />
        <Pills<Grain> label="まとめ方" value={g} onPick={setGrain} items={[{ key: 'day', label: '日ごと' }, { key: 'week', label: '週ごと' }]} disabled={(k) => (k === 'week' && range === 7 ? '7日では週にまとめられません' : null)} />
      </div>

      <div className="grid-kpi" role="tablist" aria-label="グラフにする数">
        {METRICS.map((m) => (
          <button key={m.key} type="button" role="tab" aria-selected={metric === m.key} className="card kpi kpi-pick" onClick={() => setMetric(m.key)}>
            <span className="t-sm t-sub">{m.label}</span>
            <span className="kpi-num">{fmt(sum(cur, m.key))}</span>
            <Delta now={sum(cur, m.key)} before={sum(prev, m.key)} />
          </button>
        ))}
      </div>

      <section className="card stack g10 pad">
        <div className="spread" style={{ flexWrap: 'wrap', gap: 8 }}>
          <h2 className="h-card">{M.label}の移り変わり<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　{g === 'day' ? '日ごと' : '週ごと'}・過去{range}日</span></h2>
          <Pills<'line' | 'bar' | 'pie'>
            label="グラフ" value={kind} onPick={(k) => k !== 'pie' && setKind(k)}
            items={[{ key: 'line', label: '折れ線' }, { key: 'bar', label: '棒' }, { key: 'pie', label: '円' }]}
            disabled={(k) => (k === 'pie' ? '円は割合を見るグラフなので、日付の流れには使えません。下の「入口の内訳」で選べます' : null)}
          />
        </div>
        {kind === 'line' && (
          <label className="row g6 t-sm self-start">
            <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} /> 前の{range}日と重ねる
          </label>
        )}
        <TimeChart what={M.label} data={pts} kind={kind} unit={M.unit} name={'過去' + range + '日'} prevName={compare ? 'その前の' + range + '日' : undefined} />
        <p className="t-xs t-sub">{M.note}。日付は日本時間で区切ります。グラフの上にマウスを乗せるか、選んで左右のキーを押すと値が出ます。</p>
        <button type="button" className="btn btn-outline self-start" style={{ padding: '0 14px' }} aria-expanded={showTable} onClick={() => setShowTable((v) => !v)}>
          {showTable ? '表をしまう' : '表で見る（並べかえできます）'}
        </button>
        {showTable && <SortTable rows={dayRows} cols={dayCols} initial={{ key: 'key', desc: true }} caption={M.label + 'の表'} rowKey={(r) => r.key} />}
      </section>

      <div className="grid-hero">
        <section className="card stack g10 pad">
          <div className="spread" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 className="h-card">入口の内訳<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　過去{range}日に新しく来た{newTotal}人</span></h2>
            <Pills<'pie' | 'bar'> label="グラフ" value={partKind} onPick={setPartKind} items={[{ key: 'pie', label: '円' }, { key: 'bar', label: '棒' }]} />
          </div>
          {partKind === 'pie' ? <PieChart parts={parts} unit="人" /> : <RankBars parts={parts} unit="人" />}
          <p className="t-xs t-sub">{partKind === 'pie' ? '円は全体の中の割合を見るときに。似た大きさの入口どうしをくらべるなら棒のほうが読みやすいです。' : '棒は多い順に並べています。入口どうしの差をくらべるときに。'}入口は最初に開いたときの ?ref=（A〜D）です。</p>
        </section>
        <section className="card stack g8 pad">
          <h2 className="h-card">どこまで関わったか<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　これまで</span></h2>
          {d.depth.map((x) => (
            <div key={x.label} className="stack g2">
              <div className="spread t-md"><span>{x.label}</span><span className="t-bold">{x.n}人</span></div>
              <Bar w={pct(x.n, depthMax)} />
            </div>
          ))}
          <div className="t-xs t-sub">1人を一番深い関わり方で数えます。これまでの合計は、開いた人 {fmt(S.opened)}人（仮IDのまま {fmt(S.anon)}、Googleでつないだ {fmt(S.google)}）、達成 {fmt(S.achievements)}件。</div>
          {!d.live && <button type="button" className="btn btn-outline-accent self-start" style={{ padding: '0 14px', marginTop: 4 }} onClick={() => act.go('data')}>関わり方のくわしいデータ ›</button>}
        </section>
      </div>

      <section className="stack g8">
        <h2 className="h-card">入口ごとの表<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　見出しを押すと並べかわります</span></h2>
        <SortTable rows={entryRows} cols={entryCols} initial={{ key: 'period', desc: true }} caption="入口ごとの人数" rowKey={(r) => r.ref || 'none'} />
      </section>
    </div>
  );
}
