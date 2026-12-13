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
import { AdminHelp, HelpText, ThanksTemplates } from '../components/AdminHelp';

const A = mockAdmin;

type PSort = 'ach' | 'days' | 'last' | 'name';
/** 2日以上開いた人を「リピートしている人」とする */
const isRepeat = (p: { days: number | null }) => (p.days ?? 0) >= 2;

/** 「12/9」のような日付を、並べかえ用の数にする */
const dayNum = (s: string) => { const m = /(\d+)\/(\d+)/.exec(s); return m ? Number(m[1]) * 100 + Number(m[2]) : 0; };

function People({ d }: { d: AdminView }) {
  const { st, act } = useApp();
  const [sort, setSort] = useState<PSort>('ach');
  const all = d.participants;
  const refLabel = (r: string) => d.entries.find((e) => e.ref === r)?.label || '入口なし';
  const q = st.pQuery.trim();
  const rows = all.filter((p) =>
    (st.pFilter === 'all' || (st.pFilter === 'repeat' ? isRepeat(p) : st.pFilter === 'google' ? p.google : !p.google)) && (!q || (p.name + p.want + p.title).includes(q)),
  );
  const sorted = [...rows].sort((a, b) =>
    sort === 'ach' ? b.ach - a.ach : sort === 'last' ? dayNum(b.last) - dayNum(a.last)
      : sort === 'days' ? (b.days ?? 0) - (a.days ?? 0) || b.ach - a.ach : a.name.localeCompare(b.name, 'ja'));
  const hasDays = all.some((p) => p.days !== null);
  const maxAch = Math.max(1, ...all.map((p) => p.ach));
  const filters: { key: PeopleFilter; label: string; n: number }[] = [
    { key: 'all', label: 'すべて', n: all.length },
    { key: 'google', label: 'Googleでつないだ', n: all.filter((p) => p.google).length },
    { key: 'anon', label: '仮IDのまま', n: all.filter((p) => !p.google).length },
    ...(hasDays ? [{ key: 'repeat' as const, label: 'リピートしている', n: all.filter(isRepeat).length }] : []),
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
            {hasDays && <option value="days">来た日数の多い順</option>}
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
        <span /><span>参加者</span><span>関わりたいこと</span><span>来た日数</span><span>達成</span><span>最後に開いた</span><span />
      </div>
      <ul className="people-list" aria-label={'参加者 ' + sorted.length + '人'}>
        {sorted.map((p) => {
          const rep = isRepeat(p);
          return (
            <li key={p.id}><button type="button" className={'person' + (p.google ? '' : ' anon')} onClick={() => act.openMember(p.id)}
              aria-label={`${p.name}、${p.google ? 'Googleでつないだ人' : '仮IDの人'}、${p.ref ? refLabel(p.ref) + 'から' : '入口なし'}${!d.live && p.title ? '、称号 ' + p.title : ''}${!d.live && p.want ? '、関わりたいこと ' + p.want : ''}${p.days !== null ? '、来た日数 ' + p.days + '日' + (rep ? '（リピート）' : '') : ''}、達成 ${p.ach}回、最後に開いた日 ${p.last}。まとめを開く`}>
              <span className="person-av" aria-hidden="true">{p.google ? p.name.replace(/^メンバー/, '').charAt(0) : '?'}</span>
              <span className="person-main">
                <span className="person-name">{p.name}</span>
                <span className="person-sub">
                  <span className={'status ' + (p.google ? 'ok' : 'sub')}>{p.google ? 'Google' : '仮ID'}</span>
                  <span>{p.ref ? refLabel(p.ref) + 'から' : '入口なし'}</span>
                  {rep && <span className="status repeat">リピート</span>}
                  {!d.live && p.title && <span>・{p.title}</span>}
                </span>
              </span>
              <span className="person-want" title={p.want || undefined}>{!d.live && p.want ? p.want : <span className="t-sub">—</span>}</span>
              <span className="person-depth t-sm">{p.days === null ? <span className="t-sub">—</span> : <><b>{p.days}</b>日</>}</span>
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
      <p className="admin-note">押すとその人のまとめページが開きます。「来た日数」は開いた日の数（同じ日に何度開いても1日）で、2日以上の人を「リピート」としています。仮IDの人は名前が無いので、IDの頭4文字で出します。{d.live ? '称号と関わりたいことは、マイページの項目ができたら足します。' : '表示名と連絡先は、Googleでつないだ人だけが持ちます。'}</p>
    </div>
  );
}

function ThanksApprove() {
  const { st, act } = useApp();
  if (supabase) return <AdminHelp />;
  const waiting = A.approvals.filter((a) => !st.approved[a.id]).length;
  return (
    <div className="stack g12">
      <div className="t-md t-sub">手伝った内容と成果物を確かめて承認すると、本人にお礼の通知が届きます。名前を押すとその人のまとめ、内容を押すと全文が出ます。通知の文は下で書きかえられます（全員に同じ文。1人ずつの文は書きません）。</div>
      <section className="card stack g8 pad">
        <label htmlFor="thanks-text" className="h-card">届く通知の文</label>
        <ThanksTemplates value={st.thanksText} onPick={(v) => act.set({ thanksText: v })} />
        <textarea id="thanks-text" className="textarea" rows={2} maxLength={120} value={st.thanksText} onChange={(e) => act.set({ thanksText: e.target.value })} />
        <div className="spread t-xs t-sub"><span>承認するとこの文がそのまま届きます。名前は入りません。</span><span>{st.thanksText.length}/120</span></div>
        {st.thanksText !== A.thanksTemplate && <button type="button" className="btn btn-outline self-start" style={{ padding: '0 14px' }} onClick={() => act.set({ thanksText: A.thanksTemplate })}>元の文に戻す</button>}
      </section>
      <section className="card stack pad">
        <h2 className="h-card" style={{ marginBottom: 4 }}>承認待ち {waiting}件</h2>
        {A.approvals.map((a, i) => {
          const ok = !!st.approved[a.id];
          const who = A.participants.find((p) => p.name === a.name);
          return (
            <div key={a.id} className="help-row" role="group" aria-label={a.name + 'さんの申請'}>
              <span className="help-who">
                {who ? <button type="button" className="btn-link help-name" title="この人のまとめを見る" onClick={() => act.openMemberFrom(who.id)}>{a.name}</button> : <span className="t-bold">{a.name}</span>}
                <span className="t-xs t-sub">{a.at}</span>
              </span>
              <span className="help-body"><HelpText text={a.text} />
              <span className="help-link-cell">{i % 3 !== 2 ? <a className="help-link" href="https://drive.google.com/" target="_blank" rel="noopener noreferrer">成果物 ↗<span className="t-xs t-sub">Googleドライブ</span></a> : <span className="t-xs t-sub">リンクなし</span>}</span></span>
              <span className="row g6 help-act">
                <button
                  type="button"
                  className="btn"
                  disabled={ok}
                  style={{ padding: '0 14px', fontWeight: 700, background: ok ? 'var(--c-ok-bg)' : 'var(--c-accent)', color: ok ? 'var(--c-ok-text)' : 'var(--c-accent-text)' }}
                  onClick={() => act.approve(a.id)}
                >
                  {ok ? '承認済み' : '承認'}
                </button>
              </span>
            </div>
          );
        })}
      </section>
    </div>
  );
}

/** お知らせと今週の注目。イベントのコードは「ミッション」で足すときに自動で作る */
function Codes() {
  const { st, act } = useApp();
  const [preview, setPreview] = useState(false);
  const [today] = useState(() => new Date().toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo' }));
  return (
    <div className="stack g12">
      <section className="card stack g8 pad">
        <label htmlFor="admin-feat" className="h-card">今週の注目ミッション</label>
        <select id="admin-feat" className="select">
          {mockStats.featuredOptions.map((o) => <option key={o}>{o}</option>)}
        </select>
      </section>
      <section className="card stack g8 pad">
        <h2 className="h-card">お知らせを出す</h2>
        <label className="stack g4"><span className="label">見出し</span>
          <input className="input" maxLength={40} value={st.noticeTitle} onChange={(e) => { act.set({ noticeTitle: e.target.value }); setPreview(false); }} /></label>
        <label className="stack g4"><span className="label">本文</span>
          <textarea className="textarea" rows={3} maxLength={300} value={st.noticeBody} onChange={(e) => { act.set({ noticeBody: e.target.value }); setPreview(false); }} /></label>
        {!preview ? (
          <div className="row g8" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" style={{ padding: '0 16px' }} disabled={!st.noticeTitle.trim() || st.noticePending} onClick={() => setPreview(true)}>見え方を確かめる</button>
            <span className="t-md t-sub">出す前に、ベルでの見え方を確かめます。</span>
          </div>
        ) : (
          <div className="stack g8 notice-preview" role="region" aria-label="お知らせのプレビュー">
            <span className="label">プレビュー（右上のベルのお知らせに、先頭でこう出ます）</span>
            <div className="card stack g4 pad">
              <div className="row g10 t-sm"><span className="t-sub">{today}</span><span className="t-bold t-link" style={{ letterSpacing: '0.06em' }}>お知らせ</span></div>
              <div className="t-bold">{st.noticeTitle}</div>
              {st.noticeBody.trim() && <div className="t-md t-sub" style={{ whiteSpace: 'pre-wrap' }}>{st.noticeBody}</div>}
            </div>
            <div className="row g8" style={{ flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" style={{ padding: '0 16px' }} disabled={!st.noticeTitle.trim() || st.noticePending} onClick={() => { void act.postNotice(); setPreview(false); }}>{st.noticePending ? '公開中…' : 'この内容で出す'}</button>
              <button type="button" className="btn btn-outline" style={{ padding: '0 16px' }} onClick={() => setPreview(false)}>直す</button>
            </div>
          </div>
        )}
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
          { key: 'codes', label: 'お知らせ' },
        ]}
      />
        {!d.live && <span className="demo-chip">{'デモ：数字と人はすべて仮です（' + A.summary.week + '）'}</span>}
      </div>
      {st.adminTab === 'people' && st.memberId ? <MemberPage d={d} /> : <Pane d={d} />}
    </div>
  );
}
