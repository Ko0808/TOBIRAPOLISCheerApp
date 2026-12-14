import { CAT_LABELS } from '../logic/constants';
import { useState } from 'react';
import type { AdminView } from '../hooks/useAdminData';
import type { DailyRow, PersonRow } from '../supabase/admin-api';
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
/** 流れの図で枝に出すジャンルの順。はじめの一歩から、関わりが深くなる順に並べる */
const GENRES = ['start', 'join', 'voice', 'make', 'buy', 'daily'] as const;
const RANGES: { key: Range; label: string }[] = [{ key: 7, label: '過去7日' }, { key: 28, label: '過去28日' }, { key: 90, label: '過去90日' }, { key: 0, label: '過去180日' }];
/** 色は中身ごとに固定（期間や絞りこみを変えても色が入れかわらない） */
const REF_COLOR: Record<string, string> = { A: 'var(--viz-1)', B: 'var(--viz-2)', C: 'var(--viz-3)', D: 'var(--viz-4)', '': 'var(--viz-5)' };
const C_GOOGLE = 'var(--viz-line-g)';
const C_ANON = 'var(--viz-line-a)';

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
  if (off) return <span className="t-sm t-sub">表示期間の合計</span>;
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
  const [showTable, setShowTable] = useState(false);
  const [view, setView] = useState<'stack' | 'pct'>('stack');
  const refItems = d.entries.map((e) => ({ key: e.ref, label: e.ref ? e.ref + ' ' + e.label : e.label, color: REF_COLOR[e.ref] || 'var(--viz-5)' }));
  const [fRefs, setFRefs] = useState<string[]>(refItems.map((i) => i.key));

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
  const ppl: PersonRow[] = d.people.filter((p) => days.has(p.first));
  const newTotal = ppl.length;
  const refParts: Part[] = refItems.map((it) => ({ key: it.key || 'none', label: it.label, color: it.color, v: ppl.filter((p) => p.ref === it.key).length }));
  // 流れの図：選んだ入口の人が、どこまで進んだか
  const fp = ppl.filter((p) => fRefs.includes(p.ref));
  const funnelParts = fRefs.length >= 2 ? refItems.filter((i) => fRefs.includes(i.key)) : [];
  const stage = (label: string, test: (p: PersonRow) => boolean): Stage => {
    const hit = fp.filter(test);
    const by: Record<string, number> = {};
    for (const p of hit) by[p.ref] = (by[p.ref] || 0) + 1;
    return { label, n: hit.length, by };
  };
  const stages: Stage[] = [
    stage('見に来た', () => true),
    stage('アカウント登録', (p) => p.google),
    stage('達成まで', (p) => p.depth >= 1),
    // 達成まで進んだ人を、達成したミッションのジャンルで分ける（手伝いの承認は「作る・手伝う」に入る）
    ...GENRES.map((c) => ({ ...stage(CAT_LABELS[c], (p) => (p.cats[c] || 0) > 0), parent: 2 }))
      .filter((s, i) => s.n > 0 || i < 4),
  ];
  const allRefs = fRefs.length === refItems.length;
  const whereFrom = allRefs ? 'すべての入口から来た' : refItems.filter((i) => fRefs.includes(i.key)).map((i) => i.label.replace(/^[A-D] /, '')).join('と') + 'から来た';
  const last = stages[2];
  const topGenre = stages.slice(3).filter((s) => s.n > 0).sort((a, b) => b.n - a.n)[0];
  const sentence = fp.length
    ? whereFrom + '人 ' + fp.length + '人のうち、アカウント登録は ' + stages[1].n + '人（' + pct(stages[1].n, fp.length) + '）、' + last.label + 'は ' + last.n + '人（' + pct(last.n, fp.length) + '）' + (topGenre ? '、達成したジャンルでいちばん多いのは「' + topGenre.label + '」の ' + topGenre.n + '人' : '') + 'です。'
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
  const periodName = '過去' + span + '日';
  const newGoogle = ppl.filter((p) => p.google).length;

  return (
    <div className="stack g14">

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

      <div className="grid-hero hero-funnel">
        <section className="card stack g10 pad">
          <div className="spread" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 className="h-card">参加者の内訳<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　{periodName}に初めて来た{newTotal}人</span></h2>
          </div>
          <PieChart parts={refParts} unit="人" />
          <p className="t-xs t-sub">入口は最初に開いたときのリンクで集計します。</p>
        </section>

      <section className="card stack g12 pad">
        <h2 className="h-card">どこまで進んだか<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　入口を選ぶと変わります</span></h2>
        <div className="stack g8">
          <Checks label="入口" items={refItems} on={fRefs} setOn={setFRefs} />
        </div>
        <p className="t-md funnel-sum">{sentence}</p>
        <Funnel stages={stages} unit="人" parts={funnelParts} />
        <p className="t-xs t-sub">{periodName}に初めて来た人のうち、選んだ入口から来た人を数えます。2つ以上選ぶと、棒が入口ごとの色に分かれます。</p>
      </section>
      </div>
    </div>
  );
}
