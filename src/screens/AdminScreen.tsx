// 管理画面（デモ）。管理者のときだけ、メニューのマイページの下に「管理」のタブが増えて入れる。
// 数字と人はすべて仮（data/mock/mock_admin.json）。本番は Ko船長の部品から admin_stats() と admin_participants() の結果を受け取って並べる。
import type { ComponentType } from 'react';
import { useApp } from '../state/AppContext';
import { mockAdmin, mockStats } from '../data';
import { fmt } from '../logic/format';
import type { AdminTab, PeopleFilter } from '../types';
import { Bar, Tabs } from '../components/parts';
import { Icon } from '../components/Icon';

const A = mockAdmin;
const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0) + '%';
const refLabel = (r: string) => A.entries.find((e) => e.ref === r)?.label || '入口なし';

function Overview() {
  const { act } = useApp();
  const S = A.summary;
  const openMax = Math.max(...A.entries.map((e) => e.opened));
  const depthMax = Math.max(...A.depth.map((d) => d.n));
  const kpis = [
    { label: '開いた人', v: fmt(S.opened), note: '仮IDが付いた人の数' },
    { label: '仮IDのまま', v: fmt(S.anon), note: '開いた人の' + pct(S.anon, S.opened) },
    { label: 'Googleでつないだ人', v: fmt(S.google), note: '開いた人の' + pct(S.google, S.opened) },
    { label: '達成の数', v: fmt(S.achievements), note: 'お礼を送った ' + S.thanks + '件' },
  ];
  return (
    <div className="stack g14">
      <div className="grid-kpi">
        {kpis.map((k) => (
          <div key={k.label} className="card kpi">
            <span className="t-sm t-sub">{k.label}</span>
            <span className="kpi-num">{k.v}</span>
            <span className="t-sm t-sub">{k.note}</span>
          </div>
        ))}
      </div>
      <div className="grid-hero">
        <section className="card stack g8 pad">
          <h2 className="h-card">入口ごとの人数</h2>
          <div className="row t-sm t-sub" style={{ gap: 14 }}>
            <span><span className="sw c-a" /> 開いた人</span>
            <span><span className="sw c-c" /> うちGoogleでつないだ人</span>
          </div>
          {A.entries.map((e) => (
            <div key={e.ref || 'none'} className="stack g2">
              <div className="spread t-md">
                <span>{e.ref ? <span className="ref-tag">{e.ref}</span> : null}{e.label}</span>
                <span className="t-bold t-nowrap">{e.opened}人 <span className="t-sub" style={{ fontWeight: 400 }}>／ {e.google}人</span></span>
              </div>
              <div className="cross-bar">
                <div style={{ width: pct(e.opened, openMax) }}>
                  <div className="c-c" style={{ width: pct(e.google, e.opened) }} />
                  <div className="c-a" style={{ flex: 1 }} />
                </div>
              </div>
            </div>
          ))}
          <div className="t-xs t-sub">入口は最初に開いたときの ?ref=（A〜D）で数えます。</div>
        </section>
        <section className="card stack g8 pad">
          <h2 className="h-card">どこまで関わったか</h2>
          {A.depth.map((d) => (
            <div key={d.label} className="stack g2">
              <div className="spread t-md"><span>{d.label}</span><span className="t-bold">{d.n}人</span></div>
              <Bar w={pct(d.n, depthMax)} />
            </div>
          ))}
          <div className="t-xs t-sub">1人を一番深い関わり方で数えます。</div>
          <button type="button" className="btn btn-outline-accent self-start" style={{ padding: '0 14px', marginTop: 4 }} onClick={() => act.go('data')}>くわしいデータを見る ›</button>
        </section>
      </div>
    </div>
  );
}

function People() {
  const { st, act } = useApp();
  const q = st.pQuery.trim();
  const rows = A.participants.filter((p) =>
    (st.pFilter === 'all' || (st.pFilter === 'google' ? p.google : !p.google)) && (!q || (p.name + p.want + p.title).includes(q)),
  );
  const filters: { key: PeopleFilter; label: string }[] = [
    { key: 'all', label: 'すべて ' + A.participants.length },
    { key: 'google', label: 'Googleでつないだ ' + A.participants.filter((p) => p.google).length },
    { key: 'anon', label: '仮IDのまま ' + A.participants.filter((p) => !p.google).length },
  ];
  return (
    <div className="stack g12">
      <div className="row g8" style={{ flexWrap: 'wrap' }}>
        <div role="group" aria-label="絞りこみ" className="row g6" style={{ flexWrap: 'wrap' }}>
          {filters.map((f) => (
            <button key={f.key} type="button" className="pill" aria-pressed={st.pFilter === f.key} onClick={() => act.set({ pFilter: f.key })}>{f.label}</button>
          ))}
        </div>
        <label className="search push">
          <Icon name="search" size={18} color="var(--c-sub)" />
          <span className="sr-only">名前や関わりたいことでさがす</span>
          <input type="search" value={st.pQuery} placeholder="名前・関わりたいこと" onChange={(e) => act.set({ pQuery: e.target.value })} />
        </label>
      </div>
      <div className="card table-wrap">
        <table className="ptable">
          <thead>
            <tr>
              <th scope="col">表示名</th>
              <th scope="col">ログイン</th>
              <th scope="col">入口</th>
              <th scope="col" className="num">達成</th>
              <th scope="col">深さ</th>
              <th scope="col">称号</th>
              <th scope="col">声かけ</th>
              <th scope="col">関わりたいこと</th>
              <th scope="col">最後に開いた日</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className={p.google ? '' : 'anon'}>
                <th scope="row">{p.name}</th>
                <td><span className={'status ' + (p.google ? 'ok' : 'sub')}>{p.google ? 'Google' : '仮ID'}</span></td>
                <td>{p.ref ? <span className="ref-tag" title={refLabel(p.ref)}>{p.ref}</span> : <span className="t-sub">—</span>}</td>
                <td className="num">{p.ach}</td>
                <td>{p.depth}</td>
                <td>{p.title || <span className="t-sub">—</span>}</td>
                <td>{p.contact ? 'してほしい' : <span className="t-sub">—</span>}</td>
                <td>{p.want || <span className="t-sub">—</span>}</td>
                <td className="t-nowrap">{p.last}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={9} className="t-sub" style={{ textAlign: 'center', padding: 20 }}>当てはまる人はいません</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="t-xs t-sub">仮IDの人は名前が無いので、IDの頭4文字で出します。表示名と連絡先は、Googleでつないだ人だけが持ちます。</div>
    </div>
  );
}

function ThanksApprove() {
  const { st, act } = useApp();
  const waiting = A.approvals.filter((a) => !st.approved[a.id]).length;
  return (
    <div className="stack g12">
      <div className="t-md t-sub">手伝いを確かめて承認すると、本人に定型のお礼の通知が届きます。ことばを書く欄はありません。</div>
      <div className="card thanks-preview">
        <span className="t-xs t-sub">届く通知（定型）</span>
        <span className="t-bold">{A.thanksTemplate}</span>
      </div>
      <section className="card stack pad">
        <h2 className="h-card" style={{ marginBottom: 4 }}>承認待ち {waiting}件</h2>
        {A.approvals.map((a) => {
          const ok = !!st.approved[a.id];
          return (
            <div key={a.id} className="row g10 line-item" style={{ minHeight: 'var(--tap-lg)', padding: '8px 0', flexWrap: 'wrap' }}>
              <span className="grow stack g2" style={{ minWidth: 200 }}>
                <span className="t-md"><span className="t-bold">{a.name}</span>　{a.text}</span>
                <span className="t-xs t-sub">{a.mission}　{a.at}</span>
              </span>
              <button
                type="button"
                className="btn"
                disabled={ok}
                style={{ padding: '0 14px', fontWeight: 700, background: ok ? 'var(--c-ok-bg)' : 'var(--c-accent)', color: ok ? 'var(--c-ok-text)' : 'var(--c-accent-text)' }}
                onClick={() => act.approve(a.id)}
              >
                {ok ? '承認済み・お礼を送った' : '承認してお礼を送る'}
              </button>
            </div>
          );
        })}
      </section>
    </div>
  );
}

function Codes() {
  const { st, act } = useApp();
  return (
    <div className="stack g12">
      <section className="card row g12 pad" style={{ flexWrap: 'wrap' }}>
        <h2 className="h-card">イベントのコード</h2>
        <button type="button" className="btn btn-primary" style={{ padding: '0 16px' }} onClick={act.issueCode}>発行する</button>
        <span className="t-bold" style={{ fontSize: 'var(--fs-3xl)', letterSpacing: '0.1em' }}>{st.issued}</span>
        <span className="t-sm t-sub" style={{ flexBasis: '100%' }}>イベントの最後に読み上げるか画面に出します。参加者がミッションの詳細で入れると達成になります。</span>
      </section>
      <section className="card stack g8 pad">
        <label htmlFor="admin-feat" className="h-card">今週の注目ミッション</label>
        <select id="admin-feat" className="select">
          {mockStats.featuredOptions.map((o) => <option key={o}>{o}</option>)}
        </select>
      </section>
      <section className="card stack g8 pad">
        <h2 className="h-card">お知らせとご意見</h2>
        <div className="row g8" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline" style={{ padding: '0 14px' }} onClick={act.postNotice}>見本のお知らせを出す</button>
          <span className="t-md t-sub">届いたご意見 {st.opCount}件</span>
        </div>
      </section>
    </div>
  );
}

const PANES: Record<AdminTab, ComponentType> = { overview: Overview, people: People, thanks: ThanksApprove, codes: Codes };

export function AdminScreen() {
  const { st, act } = useApp();
  if (!st.logged || !st.admin) {
    return <div className="panel pad">管理者だけが見られる画面です。</div>;
  }
  const waiting = A.approvals.filter((a) => !st.approved[a.id]).length;
  const Pane = PANES[st.adminTab];
  return (
    <div className="stack g14">
      <div className="row g8" style={{ flexWrap: 'wrap' }}>
        <span className="note-warn" style={{ padding: '4px 12px' }}>デモ：数字と人はすべて仮です（{A.summary.week}）</span>
      </div>
      <Tabs<AdminTab>
        label="管理画面の中身"
        value={st.adminTab}
        onPick={(k) => act.set({ adminTab: k })}
        tabs={[
          { key: 'overview', label: '概要' },
          { key: 'people', label: '参加者一覧' },
          { key: 'thanks', label: waiting > 0 ? 'お礼の承認（' + waiting + '）' : 'お礼の承認' },
          { key: 'codes', label: 'コードとお知らせ' },
        ]}
      />
      <Pane />
    </div>
  );
}
