// 管理画面の「概要とデータ」。YouTube アナリティクスの詳細モードを手本に、期間と日／週を上の1列で選ぶ。
// グラフの使い分け（調べた結果。技術仕様書にも書く）:
//   折れ線 … 日ごとの増え減り（流れ）。アカウント登録した人と、していない人（仮ID）の2本を重ねて差を見る
//   円     … 全体の中の割合。参加者の内訳（入口）と、どこまで関わったか（年齢層は集めないので出さない）
//   流れの図（横棒のじょうご）… 入口や年齢層を選ぶと、見に来た人がどこまで進んだかが段ごとに出る
import { useState } from 'react';
import type { AdminView } from '../hooks/useAdminData';
import type { DailyRow, PersonRow } from '../supabase/admin-api';
import { AGE_BANDS } from '../logic/daily-sample';
import { fmt } from '../logic/format';
import { Funnel, LineChart, PieChart, type Col, type Part, type Series, type Stage } from '../components/Charts';

type Metric = 'visitors' | 'newUsers' | 'achievements';
type Range = 7 | 28 | 90 | 0;
type Grain = 'day' | 'week';

const METRICS: { key: Metric; label: string; unit: string; note: string; g: keyof DailyRow }[] = [
  { key: 'visitors', label: '来訪者', unit: '人', note: 'その日に開いた人（1日1人で数える）', g: 'visitorsGoogle' },
  { key: 'newUsers', label: '新しく来た人', unit: '人', note: '初めて開いた人', g: 'google' },
  { key: 'achievements', label: '達成', unit: '件', note: '記録された達成の数', g: 'achievementsGoogle' },
];
const RANGES: { key: Range; label: string }[] = [{ key: 7, label: '過去7日' }, { key: 28, label: '過去28日' }, { key: 90, label: '過去90日' }, { key: 0, label: 'これまで' }];
/** 色は中身ごとに固定（期間や絞りこみを変えても色が入れかわらない） */
const REF_COLOR: Record<string, string> = { A: 'var(--viz-1)', B: 'var(--viz-2)', C: 'var(--viz-3)', D: 'var(--viz-4)', '': 'var(--viz-5)' };
const AGE_COLOR = ['var(--viz-1)', 'var(--viz-2)', 'var(--viz-3)', 'var(--viz-4)', 'var(--viz-5)', 'var(--viz-6)'];
const DEPTH_COLOR = ['var(--viz-o1)', 'var(--viz-o2)', 'var(--viz-o3)', 'var(--viz-o4)'];
// 折れ線は入口の色（viz-1〜5）と重ならないよう、茶色（登録した人）と灰色（していない人）にする
const C_GOOGLE = 'var(--viz-line-g)';
const C_ANON = 'var(--viz-line-a)';
/** 年齢層は集めないと決めた（12-13）。見本の年齢層も出さない */
const SHOW_AGE = false;

const md = (day: string) => Number(day.slice(5, 7)) + '/' + Number(day.slice(8, 10));
const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0) + '%';
const sumOf = (rows: DailyRow[], k: keyof DailyRow) => rows.reduce((a, r) => a + (r[k] as number), 0);

/** 後ろから7日ずつまとめる（最後の週が今日で終わるように） */
function byWeek(rows: DailyRow[]): DailyRow[][] {
  const out: DailyRow[][] = [];
  for (let end = rows.length; end > 0; end -= 7) out.unshift(rows.slice(Math.max(0, end - 7), end));
  return out;
}

function Delta({ now, before, off }: { now: number; before: number; off: boolean }) {
  if (off) return <span className="t-sm t-sub">これまでの合計</span>;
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

/** いくつでも選べるボタン（流れの図の絞りこみ） */
function Checks({ label, items, on, setOn, keys = true }: { label: string; items: { key: string; label: string; color: string }[]; on: string[]; setOn: (v: string[]) => void; keys?: boolean }) {
  const all = on.length === items.length;
  return (
    <div role="group" aria-label={label} className="row g6 viz-pills">
      <span className="t-sm t-sub">{label}</span>
      <button type="button" className="pill" aria-pressed={all} onClick={() => setOn(items.map((i) => i.key))}>すべて</button>
      {items.map((it) => {
        const pressed = !all && on.includes(it.key);
        return (
          <button
            key={it.key} type="button" className="pill pill-check" aria-pressed={pressed}
            onClick={() => setOn(all ? [it.key] : pressed ? (on.length > 1 ? on.filter((k) => k !== it.key) : items.map((i) => i.key)) : [...on, it.key])}
          >
            {keys && <span className="viz-key" style={{ background: it.color }} />} {it.label}
          </button>
        );
      })}
    </div>
  );
}

export function Insights({ d }: { d: AdminView }) {
  const [range, setRange] = useState<Range>(28);
  const [grain, setGrain] = useState<Grain>('day');
  const [metric, setMetric] = useState<Metric>('visitors');
  const [split, setSplit] = useState<'ref' | 'age'>('ref');
  const [showTable, setShowTable] = useState(false);
  const [view, setView] = useState<'stack' | 'pct'>('stack');
  const refItems = d.entries.map((e) => ({ key: e.ref, label: e.ref ? e.ref + ' ' + e.label : e.label, color: REF_COLOR[e.ref] || 'var(--viz-5)' }));
  const ageItems = AGE_BANDS.map((a, i) => ({ key: a, label: a, color: AGE_COLOR[i] }));
  const [fRefs, setFRefs] = useState<string[]>(refItems.map((i) => i.key));
  const [fAges, setFAges] = useState<string[]>(AGE_BANDS);
  const hasAge = SHOW_AGE && d.people.some((p) => p.age !== null);

  const all = d.daily;
  const today = all[all.length - 1];
  const yday = all[all.length - 2];
  const span = range || all.length;
  const cur = all.slice(-span);
  const prev = range ? all.slice(-span * 2, -span) : [];
  const M = METRICS.find((m) => m.key === metric)!;
  const g: Grain = range === 7 ? 'day' : grain;
  const buckets = g === 'day' ? cur.map((r) => [r]) : byWeek(cur);
  const fulls = buckets.map((b) => {
    const first = b[0].day;
    const last = b[b.length - 1].day;
    return g === 'day' ? first.replace(/-/g, '/') : md(first) + '〜' + md(last) + (b.length < 7 ? '（' + b.length + '日分）' : 'の週');
  });
  const series: Series[] = [
    { key: 'g', name: 'アカウント登録した人', color: C_GOOGLE, values: buckets.map((b) => sumOf(b, M.g)) },
    { key: 'a', name: '登録していない人', color: C_ANON, values: buckets.map((b) => sumOf(b, M.key) - sumOf(b, M.g)) },
  ];

  // この期間に初めて来た人
  const days = new Set(cur.map((r) => r.day));
  const ppl: PersonRow[] = range ? d.people.filter((p) => days.has(p.first)) : d.people;
  const newTotal = ppl.length;
  const refParts: Part[] = refItems.map((it) => ({ key: it.key || 'none', label: it.label, color: it.color, v: ppl.filter((p) => p.ref === it.key).length }));
  const ageParts: Part[] = ageItems.map((it) => ({ key: it.key, label: it.label, color: it.color, v: ppl.filter((p) => p.age === it.key).length }));
  const depthLabels = d.live ? ['開いただけ', '達成まで'] : d.depth.map((x) => x.label);
  const depthParts: Part[] = depthLabels.map((label, i) => ({ key: label, label, color: DEPTH_COLOR[d.live ? i * 2 : i], v: ppl.filter((p) => Math.min(p.depth, depthLabels.length - 1) === i).length }));

  // 流れの図：選んだ入口と年齢層の人が、どこまで進んだか
  const fp = ppl.filter((p) => fRefs.includes(p.ref) && (!hasAge || fAges.includes(p.age || '')));
  // 2つ以上選んだら、棒を選んだものの割合で分ける。絞りこんだほう（「すべて」でないほう）で分け、どちらも「すべて」なら入口で分ける
  const refsAll = fRefs.length === refItems.length, agesAll = fAges.length === AGE_BANDS.length;
  const splitBy: 'ref' | 'age' | null =
    fRefs.length >= 2 && !refsAll ? 'ref'
      : hasAge && fAges.length >= 2 && !agesAll ? 'age'
        : fRefs.length >= 2 ? 'ref'
          : hasAge && fAges.length >= 2 ? 'age' : null;
  const funnelParts = splitBy === 'ref' ? refItems.filter((i) => fRefs.includes(i.key)) : splitBy === 'age' ? ageItems.filter((i) => fAges.includes(i.key)) : undefined;
  const stage = (label: string, ok: (p: PersonRow) => boolean): Stage => {
    const hit = fp.filter(ok);
    const by: Record<string, number> = {};
    if (splitBy) for (const p of hit) { const k = splitBy === 'ref' ? p.ref : p.age || ''; by[k] = (by[k] || 0) + 1; }
    return { label, n: hit.length, by };
  };
  const stages: Stage[] = [
    stage('見に来た', () => true),
    stage('アカウント登録', (p) => p.google),
    stage(d.live ? '達成まで' : '応援まで（達成あり）', (p) => p.depth >= 1),
    ...(d.live ? [] : [stage('参加まで', (p) => p.depth >= 2), stage('制作・手伝いまで', (p) => p.depth >= 3)]),
  ];
  const allRefs = fRefs.length === refItems.length;
  const allAges = fAges.length === AGE_BANDS.length;
  const whereFrom = allRefs ? 'すべての入口から来た' : refItems.filter((i) => fRefs.includes(i.key)).map((i) => i.label.replace(/^[A-D] /, '')).join('と') + 'から来た';
  const ageText = hasAge && !allAges ? fAges.join('・') + 'の' : '';
  const last = stages[stages.length - 1];
  const sentence = fp.length
    ? whereFrom + ageText + '人 ' + fp.length + '人のうち、アカウント登録は ' + stages[1].n + '人（' + pct(stages[1].n, fp.length) + '）、' + stages[3 - (d.live ? 1 : 0)].label + 'は ' + stages[3 - (d.live ? 1 : 0)].n + '人（' + pct(stages[3 - (d.live ? 1 : 0)].n, fp.length) + '）' + (d.live ? '' : '、' + last.label + 'は ' + last.n + '人（' + pct(last.n, fp.length) + '）') + 'です。'
    : '選んだ条件の人は、この期間にはいません。';

  type DayRow = { key: string; label: string; vg: number; va: number; n: number; ng: number; ach: number };
  const dayRows: DayRow[] = buckets.map((b, i) => ({
    key: b[0].day, label: fulls[i], vg: sumOf(b, 'visitorsGoogle'), va: sumOf(b, 'visitors') - sumOf(b, 'visitorsGoogle'),
    n: sumOf(b, 'newUsers'), ng: sumOf(b, 'google'), ach: sumOf(b, 'achievements'),
  }));
  const dayCols: Col<DayRow>[] = [
    { key: 'key', label: g === 'day' ? '日付' : '週', get: (r) => r.key, show: (r) => r.label },
    { key: 'vg', label: '来訪・登録した人', num: true, get: (r) => r.vg },
    { key: 'va', label: '来訪・していない人', num: true, get: (r) => r.va },
    { key: 'n', label: '新しく来た人', num: true, get: (r) => r.n },
    { key: 'ng', label: 'うち登録', num: true, get: (r) => r.ng },
    { key: 'ach', label: '達成', num: true, get: (r) => r.ach },
  ];
  const periodName = range ? '過去' + range + '日' : 'これまで';
  const newGoogle = ppl.filter((p) => p.google).length;

  return (
    <div className="stack g14">
      {!d.live && <p className="admin-note">見本：グラフの数は形を見るための見本です。本番では集めた記録から出します</p>}

      <div className="viz-filters">
        <Pills<Range> label="期間" value={range} onPick={setRange} items={RANGES} />
        <Pills<Grain> label="まとめ方" value={g} onPick={setGrain} items={[{ key: 'day', label: '日ごと' }, { key: 'week', label: '週ごと' }]} disabled={(k) => (k === 'week' && range === 7 ? '7日では週にまとめられません' : null)} />
      </div>

      {today && (
        <section className="card today-strip" aria-label={'今日（' + md(today.day) + '）の数'}>
          <h2 className="h-card">今日<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　{md(today.day)}・日本時間</span></h2>
          <dl className="today-nums">
            {([['来訪者', today.visitors, '人', yday?.visitors], ['新しく来た人', today.newUsers, '人', yday?.newUsers], ['アカウント登録', today.google, '人', yday?.google], ['達成', today.achievements, '件', yday?.achievements]] as const).map(([k, v, u, y]) => (
              <div key={k}><dt className="t-sm t-sub">{k}</dt><dd><b className="today-num">{fmt(v)}</b>{u}{y !== undefined && <span className="t-xs t-sub">　きのう {fmt(y)}</span>}</dd></div>
            ))}
          </dl>
        </section>
      )}

      <div className="grid-kpi" role="group" aria-label="グラフにする数（押すと下のグラフが替わる）">
        {METRICS.map((m) => (
          <button key={m.key} type="button" aria-pressed={metric === m.key} className="card kpi kpi-pick" onClick={() => setMetric(m.key)}>
            <span className="t-sm t-sub">{m.label}</span>
            <span className="kpi-num">{fmt(sumOf(cur, m.key))}</span>
            <Delta now={sumOf(cur, m.key)} before={sumOf(prev, m.key)} off={!range} />
          </button>
        ))}
        <div className="card kpi" role="presentation">
          <span className="t-sm t-sub">アカウント登録</span>
          <span className="kpi-num">{fmt(newGoogle)}</span>
          <span className="t-sm t-sub">新しく来た人の {pct(newGoogle, newTotal)}</span>
        </div>
      </div>

      <section className="card stack g10 pad">
        <div className="spread" style={{ gap: 8 }}>
          <h2 className="h-card">{M.label}の移り変わり<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　{g === 'day' ? '日ごと' : '週ごと'}・{periodName}</span></h2>
          <button type="button" className="btn btn-outline" style={{ padding: '0 12px', minHeight: 32, fontSize: 'var(--fs-sm)' }} aria-expanded={showTable} onClick={() => setShowTable((v) => !v)}>
            {showTable ? '表をしまう' : '表で見る'}
          </button>
        </div>
        <Pills<'stack' | 'pct'> label="見せ方" value={view} onPick={setView} items={[{ key: 'stack', label: '人数（積み上げ）' }, { key: 'pct', label: '割合（%）' }]} />
        <LineChart labels={buckets.map((b) => md(b[0].day))} fulls={fulls} series={series} unit={M.unit} label={M.label} stack percent={view === 'pct'} />
        <p className="t-xs t-sub">{M.note}。下の濃い帯が「アカウント登録した人」（いま Google でつないでいる人）、上の薄い帯が「登録していない人」で、いちばん上の線が合計です。{view === 'pct' ? '割合では、1日ごとの合計を100%にして、登録した人の割合の変化を見ます。' : '「割合（%）」にすると、登録した人の割合の変化が見やすくなります。'}日付は日本時間で区切ります。マウスを乗せるか左右のキーで値が出ます。</p>
        {showTable && (
          <div className="viz-table-wrap" tabIndex={0} role="region" aria-label={M.label + 'の表（横に動かせます）'}>
            <table className="viz-table viz-table-t">
              <caption className="sr-only">{M.label + 'の表。行が項目、列が' + (g === 'day' ? '日付' : '週')}</caption>
              <thead><tr><th scope="col">{g === 'day' ? '日付' : '週'}</th>{dayRows.map((r) => <th key={r.key} scope="col" title={r.label}>{md(r.key)}{g === 'week' ? '〜' : ''}</th>)}</tr></thead>
              <tbody>
                {dayCols.filter((c) => c.key !== 'key').map((c) => (
                  <tr key={c.key}><th scope="row">{c.label}</th>{dayRows.map((r) => <td key={r.key}>{c.get(r)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid-hero">
        <section className="card stack g10 pad">
          <div className="spread" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 className="h-card">参加者の内訳<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　{periodName}に初めて来た{newTotal}人</span></h2>
            {hasAge && <Pills<'ref' | 'age'> label="分け方" value={split} onPick={setSplit} items={[{ key: 'ref', label: '入口' }, { key: 'age', label: '年齢層' }]} />}
          </div>
          {split === 'ref' || !hasAge
            ? <PieChart parts={refParts} unit="人" />
            : <PieChart parts={hasAge ? ageParts : []} unit="人" empty="年齢層は収集していないため未設定です。" />}
          <p className="t-xs t-sub">{split === 'ref' || !hasAge ? '入口は最初に開いたときの ?ref=（A〜D）です。' : hasAge ? '年齢層は見本です。' : '年齢層は収集していません。'}</p>
        </section>
        <section className="card stack g10 pad">
          <h2 className="h-card">どこまで関わったか<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　{periodName}に初めて来た{newTotal}人</span></h2>
          <PieChart parts={depthParts} unit="人" />
          <p className="t-xs t-sub">1人を一番深い関わり方で数えます。細い扇は、右の一覧で数と割合を見てください。</p>
        </section>
      </div>

      <section className="card stack g12 pad">
        <h2 className="h-card">どこまで進んだか<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　入口{hasAge ? 'と年齢層' : ''}を選ぶと変わります</span></h2>
        <div className="stack g8">
          <Checks label="入口" items={refItems} on={fRefs} setOn={setFRefs} keys={splitBy === 'ref'} />
          {hasAge && <Checks label="年齢層" items={ageItems} on={fAges} setOn={setFAges} keys={splitBy === 'age'} />}
        </div>
        <p className="t-md funnel-sum">{sentence}</p>
        <Funnel stages={stages} unit="人" parts={funnelParts} />
        <p className="t-xs t-sub">{periodName}に初めて来た人のうち、選んだ人だけを数えます。「すべて」以外は押したものを足していきます（例：Xとイベントのページを押すと、その2つから来た人）。2つ以上選ぶと、棒が{splitBy === 'age' ? '年齢層' : '入口'}ごとの色に分かれます。色の部分を押すと、その人数と割合が出ます。</p>
      </section>
    </div>
  );
}
