// 管理画面（デモ）。管理者のときだけ、メニューのマイページの下に「管理」のタブが増えて入れる。
// 数と人は Supabase から取る。接続時の取得失敗は画面に表示する。
// お礼の承認はまだ仮（thanks の表と関数は未作成）。
import { useState, type ComponentType } from 'react';
import { useApp } from '../state/AppContext';
import { mockAdmin, mockStats } from '../data';
import type { AdminTab, PeopleFilter } from '../types';
import { Tabs } from '../components/parts';
import { useAdminData, type AdminView } from '../hooks/useAdminData';
import { EventsAdmin, MemberPage, MissionsAdmin } from './AdminPanes';
import { Insights } from './AdminInsights';
import { Icon } from '../components/Icon';
import { supabase } from '../supabase/client';
import { AdminHelp } from '../components/AdminHelp';

const A = mockAdmin;

const DEPTHS = ['開いただけ', '応援', '参加', '制作'];   // 関わりの深さ（浅い順）
type PSort = 'ach' | 'last' | 'name' | 'depth';

/** 「12/9」のような日付を、並べかえ用の数にする */
const dayNum = (s: string) => { const m = /(\d+)\/(\d+)/.exec(s); return m ? Number(m[1]) * 100 + Number(m[2]) : 0; };

function People({ d }: { d: AdminView }) {
  const { st, act } = useApp();
  const [sort, setSort] = useState<PSort>('ach');
  const all = d.participants;
  const refLabel = (r: string) => d.entries.find((e) => e.ref === r)?.label || '入口なし';
  const q = st.pQuery.trim();
  const rows = all.filter((p) =>
    (st.pFilter === 'all' || (st.pFilter === 'google' ? p.google : !p.google)) && (!q || (p.name + p.want + p.title).includes(q)),
  );
  const depthOf = (p: { depth: string }) => Math.max(0, DEPTHS.indexOf(p.depth));
  const sorted = [...rows].sort((a, b) =>
    sort === 'ach' ? b.ach - a.ach : sort === 'last' ? dayNum(b.last) - dayNum(a.last)
      : sort === 'depth' ? depthOf(b) - depthOf(a) || b.ach - a.ach : a.name.localeCompare(b.name, 'ja'));
  const maxAch = Math.max(1, ...all.map((p) => p.ach));
  const filters: { key: PeopleFilter; label: string; n: number }[] = [
    { key: 'all', label: 'すべて', n: all.length },
    { key: 'google', label: 'Googleでつないだ', n: all.filter((p) => p.google).length },
    { key: 'anon', label: '仮IDのまま', n: all.filter((p) => !p.google).length },
  ];
  return (
    <div className="stack g12">
      <div className="row g8" style={{ flexWrap: 'wrap' }}>
        <div role="group" aria-label="絞りこみ" className="row g6" style={{ flexWrap: 'wrap' }}>
          {filters.map((f) => (
            <button key={f.key} type="button" className="pill" aria-pressed={st.pFilter === f.key} onClick={() => act.set({ pFilter: f.key })}>
              {f.label} <b>{f.n}</b>
            </button>
          ))}
        </div>
        <label className="row g6 t-sm t-sub push">並べかえ
          <select className="select select-pill" value={sort} onChange={(e) => setSort(e.target.value as PSort)}>
            <option value="ach">達成の多い順</option>
            <option value="depth">関わりの深い順</option>
            <option value="last">最近開いた順</option>
            <option value="name">名前順</option>
          </select>
        </label>
        <label className="search">
          <Icon name="search" size={18} color="var(--c-sub)" />
          <span className="sr-only">名前や関わりたいことでさがす</span>
          <input type="search" value={st.pQuery} placeholder={d.live ? '名前' : '名前・関わりたいこと'} onChange={(e) => act.set({ pQuery: e.target.value })} />
        </label>
      </div>
      <div className="card">
      <div className="person person-head" aria-hidden="true">
        <span /><span>参加者</span><span>関わりたいこと</span><span>深さ</span><span>達成</span><span>最後に開いた</span><span />
      </div>
      <ul className="people-list" aria-label={'参加者 ' + sorted.length + '人'}>
        {sorted.map((p) => {
          const dep = depthOf(p);
          return (
            <li key={p.id}><button type="button" className={'person' + (p.google ? '' : ' anon')} onClick={() => act.openMember(p.id)}
              aria-label={`${p.name}、${p.google ? 'Googleでつないだ人' : '仮IDの人'}、${p.ref ? refLabel(p.ref) + 'から' : '入口なし'}${!d.live && p.title ? '、称号 ' + p.title : ''}${!d.live && p.want ? '、関わりたいこと ' + p.want : ''}、深さ ${p.depth}、達成 ${p.ach}回、最後に開いた日 ${p.last}。まとめを開く`}>
              <span className="person-av" aria-hidden="true">{p.google ? p.name.replace(/^メンバー/, '').charAt(0) : '?'}</span>
              <span className="person-main">
                <span className="person-name">{p.name}</span>
                <span className="person-sub">
                  <span className={'status ' + (p.google ? 'ok' : 'sub')}>{p.google ? 'Google' : '仮ID'}</span>
                  <span>{p.ref ? refLabel(p.ref) + 'から' : '入口なし'}</span>
                  {!d.live && p.title && <span>・{p.title}</span>}
                </span>
              </span>
              <span className="person-want" title={p.want || undefined}>{!d.live && p.want ? p.want : <span className="t-sub">—</span>}</span>
              <span className="person-depth" title={'関わりの深さ ' + p.depth}>
                <span className="dots" aria-hidden="true">{DEPTHS.map((_, i) => <i key={i} className={i <= dep ? 'on' : ''} />)}</span>
                <span className="t-xs t-sub">{p.depth}</span>
              </span>
              <span className="person-ach">
                <b>{p.ach}</b>
                <span className="mini-bar" aria-hidden="true"><span style={{ width: Math.round((p.ach / maxAch) * 100) + '%' }} /></span>
              </span>
              <span className="person-last t-sm t-sub">{p.last}</span>
              <span className="person-go" aria-hidden="true">›</span>
            </button></li>
          );
        })}
        {sorted.length === 0 && <li className="t-sub" style={{ textAlign: 'center', padding: 20 }}>当てはまる人はいません</li>}
      </ul>
      </div>
      <p className="admin-note">押すとその人のまとめページが開きます。仮IDの人は名前が無いので、IDの頭4文字で出します。{d.live ? '称号と関わりたいことは、マイページの項目ができたら足します。' : '表示名と連絡先は、Googleでつないだ人だけが持ちます。'}</p>
    </div>
  );
}

function ThanksApprove() {
  const { st, act } = useApp();
  if (supabase) return <AdminHelp />;
  const waiting = A.approvals.filter((a) => !st.approved[a.id]).length;
  return (
    <div className="stack g12">
      <div className="t-md t-sub">手伝いを確かめて承認すると、本人にお礼の通知が届きます。通知の文は下で書きかえられます（全員に同じ文。1人ずつの文は書きません）。</div>
      <section className="card stack g8 pad">
        <label htmlFor="thanks-text" className="h-card">届く通知の文</label>
        <textarea id="thanks-text" className="textarea" rows={2} maxLength={120} value={st.thanksText} onChange={(e) => act.set({ thanksText: e.target.value })} />
        <div className="spread t-xs t-sub"><span>承認するとこの文がそのまま届きます。名前は入りません。</span><span>{st.thanksText.length}/120</span></div>
        {st.thanksText !== A.thanksTemplate && <button type="button" className="btn btn-outline self-start" style={{ padding: '0 14px' }} onClick={() => act.set({ thanksText: A.thanksTemplate })}>元の文に戻す</button>}
      </section>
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
        <h2 className="h-card">お知らせを出す</h2>
        <label className="stack g4"><span className="label">見出し</span>
          <input className="input" maxLength={40} value={st.noticeTitle} onChange={(e) => act.set({ noticeTitle: e.target.value })} /></label>
        <label className="stack g4"><span className="label">本文</span>
          <textarea className="textarea" rows={3} maxLength={300} value={st.noticeBody} onChange={(e) => act.set({ noticeBody: e.target.value })} /></label>
        <div className="row g8" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" style={{ padding: '0 16px' }} disabled={!st.noticeTitle.trim() || st.noticePending} onClick={() => void act.postNotice()}>{st.noticePending ? '公開中…' : 'お知らせを出す'}</button>
          <span className="t-md t-sub">右上のベルのお知らせに、先頭で出ます。</span>
        </div>
      </section>
    </div>
  );
}

const PANES: Record<AdminTab, ComponentType<{ d: AdminView }>> = { overview: Insights, people: People, missions: MissionsAdmin, events: EventsAdmin, thanks: ThanksApprove, codes: Codes };

export function AdminScreen() {
  const { st, act } = useApp();
  const d = useAdminData(st.logged && st.admin);
  if (!st.logged || !st.admin) {
    return <div className="panel pad">管理者だけが見られる画面です。</div>;
  }
  if (d.status === 'loading') return <div className="panel pad" role="status">管理データを読み込んでいます…</div>;
  if (d.status === 'error') return <div className="panel pad" role="alert">管理データを取得できませんでした。通信状態を確認して、ページを再読み込みしてください。</div>;
  const waiting = A.approvals.filter((a) => !st.approved[a.id]).length;
  const Pane = PANES[st.adminTab];
  return (
    <div className="stack g10 admin">
      <div className="admin-top">
      <Tabs<AdminTab>
        label="管理画面の中身"
        value={st.adminTab}
        onPick={(k) => act.set({ adminTab: k, memberId: null })}
        tabs={[
          { key: 'overview', label: '概要とデータ' },
          { key: 'people', label: '参加者一覧' },
          { key: 'missions', label: 'ミッション' },
          { key: 'events', label: 'イベント' },
          { key: 'thanks', label: !supabase && waiting > 0 ? 'お礼の承認（' + waiting + '）' : 'お礼の承認' },
          { key: 'codes', label: 'コードとお知らせ' },
        ]}
      />
        <span className="demo-chip">{d.live ? 'ミッション、イベント、コードはまだ仮です。お知らせとお礼の承認は保存されます' : 'デモ：数字と人はすべて仮です（' + A.summary.week + '）'}</span>
      </div>
      {st.adminTab === 'people' && st.memberId ? <MemberPage d={d} /> : <Pane d={d} />}
    </div>
  );
}
