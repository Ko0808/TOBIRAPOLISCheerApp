// 管理画面の「ミッション」「イベント」タブと、参加者のマイページ（管理者が見る形）。
// ミッションとイベントの足し引きはデモで、この画面の中だけに反映し、保存はしない（Supabase の表はまだ無い）。
import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import { mockEvents, mockMissions } from '../data';
import { CAT_LABELS, POINT_NAME, WEEKDAYS } from '../logic/constants';
import { fmt } from '../logic/format';
import type { Mission, MissionCat, MissionKind } from '../types';
import type { AdminView } from '../hooks/useAdminData';
import { BackButton } from '../components/parts';
import { LineChart, SortTable, type Col } from '../components/Charts';
import { sampleHistory } from '../logic/daily-sample';
import { adminApi } from '../supabase/admin';
import type { HistoryRow } from '../supabase/admin-api';

const mdOf = (day: string) => Number(day.slice(5, 7)) + '/' + Number(day.slice(8, 10));

/** 参加者の達成の履歴。本物は admin_member_history()、取れないときは見本 */
function useHistory(id: string, ach: number, live: boolean): { rows: HistoryRow[]; sample: boolean; status: 'loading' | 'ready' | 'error' } {
  const [result, setResult] = useState<{ id: string; rows: HistoryRow[] | null } | null>(null);
  useEffect(() => {
    if (!live || !adminApi) return;
    let alive = true;
    void adminApi.history(id).then((r) => { if (alive) setResult({ id, rows: r }); }).catch(() => { if (alive) setResult({ id, rows: null }); });
    return () => { alive = false; };
  }, [id, live]);
  if (live) return { rows: result?.id === id ? result.rows ?? [] : [], sample: false, status: result?.id !== id ? 'loading' : result.rows ? 'ready' : 'error' };
  return { rows: sampleHistory(id, ach, mockMissions.filter((m) => m.cat !== 'daily' && m.pt > 0)), sample: true, status: 'ready' };
}

const KINDS: { key: MissionKind; label: string }[] = [
  { key: 'code', label: 'コードを入れる（イベントなど）' },
  { key: 'url', label: 'URLを送る（投稿や作品）' },
  { key: 'check', label: '自分で済んだと押す' },
  { key: 'approve', label: '運営が承認する（手伝い）' },
];
const KIND_HOW: Partial<Record<MissionKind, string>> = {
  code: 'イベントで配られたコードを入れると付く', url: '投稿や作品のURLを送ると付く', check: '済んだら押すと付く', approve: '運営が確かめたら付く',
};
const KIND_LABEL: Record<MissionKind, string> = {
  xcount: 'Xで照合', url: 'URLを送る', check: '自分で押す', tutorial: 'チュートリアル', survey: 'アンケート', link: '開くだけ',
  code: 'コード', text: '文を送る', approve: '運営が承認', buy: '購入',
};
const CATS = (Object.keys(CAT_LABELS) as MissionCat[]).filter((c) => c !== 'daily');

function DemoNote({ children }: { children: string }) {
  return <p className="admin-note">{children}</p>;
}

export function MissionsAdmin() {
  const { act, st } = useApp();
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState<MissionCat>('join');
  const [kind, setKind] = useState<MissionKind>('code');
  const [pt, setPt] = useState('100');
  const [desc, setDesc] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);   // 足す欄は押したときだけ出す（一覧を先に見せる）
  const list = mockMissions.filter((m) => m.cat !== 'daily');
  const ptNum = Math.round(Number(pt));
  const ok = title.trim() !== '' && ptNum > 0;
  const add = () => {
    if (!ok) return;
    const m: Mission = {
      id: 'a_' + Date.now().toString(36), cat, kind, title: title.trim(), pt: ptNum, limit: 1, site: '', url: '',
      how: KIND_HOW[kind] || '', n: 0, desc: desc.trim() || title.trim(), order: 0, isNew: true, added: 0,
      ...(kind === 'approve' ? { pendingText: '運営が確かめています', approveLabel: '手伝った' } : {}),
    };
    act.addMission(m);
    setTitle(''); setDesc(''); setOpen(false);
  };
  return (
    <div className="stack g12" data-rev={st.rev}>
      <DemoNote>デモ：足したり消したりすると、ミッションの一覧にすぐ反映します。保存はまだしないので、再読み込みで元に戻ります。</DemoNote>
      {open && (
      <section className="card stack g10 pad">
        <div className="spread"><h2 className="h-card">ミッションを足す</h2><button type="button" className="btn btn-outline" style={{ padding: '0 14px' }} onClick={() => setOpen(false)}>閉じる</button></div>
        <div className="admin-form">
          <label className="stack g4"><span className="label">名前</span>
            <input className="input" value={title} placeholder="例：もくもく会で作品を見せる" onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="stack g4"><span className="label">ジャンル</span>
            <select className="select" value={cat} onChange={(e) => setCat(e.target.value as MissionCat)}>
              {CATS.map((c) => <option key={c} value={c}>{CAT_LABELS[c]}</option>)}
            </select></label>
          <label className="stack g4"><span className="label">達成の確かめ方</span>
            <select className="select" value={kind} onChange={(e) => setKind(e.target.value as MissionKind)}>
              {KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
            </select></label>
          <label className="stack g4"><span className="label">{POINT_NAME}</span>
            <input className="input" type="number" min={1} step={1} inputMode="numeric" value={pt} onChange={(e) => setPt(e.target.value)} /></label>
          <label className="stack g4 span-all"><span className="label">説明（任意）</span>
            <input className="input" value={desc} placeholder="ミッションの詳細に出る文" onChange={(e) => setDesc(e.target.value)} /></label>
        </div>
        <button type="button" className="btn btn-primary self-start" style={{ padding: '0 20px' }} disabled={!ok} onClick={add}>足す</button>
      </section>
      )}
      <section className="card stack pad">
        <div className="spread" style={{ marginBottom: 4 }}>
          <h2 className="h-card">今のミッション {list.length}件（デイリーを除く）</h2>
          {!open && <button type="button" className="btn btn-primary" style={{ padding: '0 16px' }} onClick={() => setOpen(true)}>＋ ミッションを足す</button>}
        </div>
        {list.map((m) => (
          <div key={m.id} className="row g10 line-item" style={{ minHeight: 'var(--tap-lg)', padding: '6px 0', flexWrap: 'wrap' }}>
            <span className="grow stack g2" style={{ minWidth: 200 }}>
              <span className="t-md t-bold">{m.title}</span>
              <span className="t-xs t-sub">{CAT_LABELS[m.cat]}　+{fmt(m.pt)}　{KIND_LABEL[m.kind]}</span>
            </span>
            {confirmId === m.id ? (
              <span className="row g6">
                <button type="button" className="btn btn-danger" style={{ padding: '0 14px' }} onClick={() => { act.removeMission(m.id); setConfirmId(null); }}>消す</button>
                <button type="button" className="btn btn-outline" style={{ padding: '0 14px' }} onClick={() => setConfirmId(null)}>やめる</button>
              </span>
            ) : (
              <button type="button" className="btn btn-quiet-danger" style={{ padding: '0 12px' }} onClick={() => setConfirmId(m.id)}>消す…</button>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}

/** イベントの管理。Google カレンダーのように、日を押すとその日の予定と、足す欄が出る */
export function EventsAdmin() {
  const { act, st } = useApp();
  const E = mockEvents;
  const [sel, setSel] = useState<number | null>(null);
  const [start, setStart] = useState('22:00');
  const [end, setEnd] = useState('');
  const [title, setTitle] = useState('');
  const [place, setPlace] = useState('Cluster');
  const [mid, setMid] = useState('');
  const [confirmIdx, setConfirmIdx] = useState<number | null>(null);
  const joinMissions = mockMissions.filter((m) => m.cat === 'join');
  const wd = (dd: number) => WEEKDAYS[(dd - 1 + E.firstWeekday) % 7];
  const cells = [...Array.from({ length: E.firstWeekday }, () => 0), ...Array.from({ length: E.daysInMonth }, (_, i) => i + 1)];
  const ok = sel !== null && title.trim() !== '' && start !== '';
  const add = () => {
    if (!ok || sel === null) return;
    act.addEvent({ d: sel, time: start + '〜' + (end ? end : ''), title: title.trim(), place: place.trim(), mid });
    setTitle('');
  };
  const dayEvents = sel === null ? [] : E.events.map((e, i) => ({ e, i })).filter(({ e }) => e.d === sel);
  return (
    <div className="stack g12" data-rev={st.rev}>
      <DemoNote>デモ：足したり消したりすると、イベントカレンダーにすぐ反映します。保存はまだしないので、再読み込みで元に戻ります。</DemoNote>
      <div className="ev-admin">
        <section className="card stack g8 pad">
          <h2 className="h-card">{E.year}年{E.month}月<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　日を押すと予定を足せます</span></h2>
          <div className="mcal" role="group" aria-label={E.month + '月のカレンダー'}>
            {WEEKDAYS.map((w, i) => <div key={w} aria-hidden="true" className={'mcal-wd' + (i === 0 ? ' sun' : i === 6 ? ' sat' : '')}>{w}</div>)}
            {cells.map((dd, k) => dd === 0 ? <div key={'b' + k} className="mcal-cell blank" /> : (
              <button
                key={dd} type="button" aria-pressed={sel === dd}
                className={'mcal-cell' + (dd === E.today ? ' today' : '')}
                onClick={() => { setSel(dd); setConfirmIdx(null); }}
                aria-label={E.month + '月' + dd + '日（' + wd(dd) + '）' + E.events.filter((e) => e.d === dd).map((e) => '、' + e.title).join('')}
              >
                <span className={'mcal-num' + (k % 7 === 0 ? ' sun' : k % 7 === 6 ? ' sat' : '')}>{dd}</span>
                {E.events.filter((e) => e.d === dd).slice(0, 2).map((e, j) => <span key={j} className="mcal-ev">{e.time.slice(0, 5)} {e.title}</span>)}
                {E.events.filter((e) => e.d === dd).length > 2 && <span className="mcal-more">ほか{E.events.filter((e) => e.d === dd).length - 2}件</span>}
              </button>
            ))}
          </div>
        </section>
        <section className="card stack g10 pad ev-side">
          {sel === null ? (
            <p className="t-md t-sub">カレンダーの日を押してください。その日の予定と、足す欄が出ます。</p>
          ) : (
            <>
              <h2 className="h-card">{E.month}月{sel}日（{wd(sel)}）</h2>
              {dayEvents.length === 0 && <p className="t-sm t-sub">この日の予定はまだありません。</p>}
              {dayEvents.map(({ e, i }) => (
                <div key={i + e.title} className="row g8 line-item" style={{ padding: '6px 0', flexWrap: 'wrap' }}>
                  <span className="grow stack g2" style={{ minWidth: 150 }}>
                    <span className="t-md t-bold">{e.title}</span>
                    <span className="t-xs t-sub">{e.time}　{e.place}{e.mid ? '　ミッションあり' : ''}</span>
                  </span>
                  {confirmIdx === i ? (
                    <span className="row g6">
                      <button type="button" className="btn btn-danger" style={{ padding: '0 12px' }} onClick={() => { act.removeEvent(i); setConfirmIdx(null); }}>消す</button>
                      <button type="button" className="btn btn-outline" style={{ padding: '0 12px' }} onClick={() => setConfirmIdx(null)}>やめる</button>
                    </span>
                  ) : (
                    <button type="button" className="btn btn-danger-outline" style={{ padding: '0 12px' }} onClick={() => setConfirmIdx(i)}>消す…</button>
                  )}
                </div>
              ))}
              <div className="stack g8 ev-form">
                <span className="label">この日に予定を足す</span>
                <input className="input" value={title} placeholder="イベントの名前（例：もくもく会）" aria-label="イベントの名前" onChange={(e) => setTitle(e.target.value)} />
                <div className="row g6 t-sm" style={{ flexWrap: 'wrap' }}>
                  <input className="input ev-time" type="time" value={start} aria-label="始まり" onChange={(e) => setStart(e.target.value)} />
                  <span>〜</span>
                  <input className="input ev-time" type="time" value={end} aria-label="終わり（任意）" onChange={(e) => setEnd(e.target.value)} />
                </div>
                <input className="input" value={place} placeholder="場所（例：Cluster、DiscordのVC）" aria-label="場所" onChange={(e) => setPlace(e.target.value)} />
                <select className="select" value={mid} aria-label="つなぐミッション" onChange={(e) => setMid(e.target.value)}>
                  <option value="">ミッションにつながない</option>
                  {joinMissions.map((m) => <option key={m.id} value={m.id}>ミッション：{m.title}</option>)}
                </select>
                <div className="row g6">
                  <button type="button" className="btn btn-primary" style={{ padding: '0 20px' }} disabled={!ok} onClick={add}>足す</button>
                  <button type="button" className="btn btn-outline" style={{ padding: '0 14px' }} onClick={() => setSel(null)}>閉じる</button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/** 参加者一覧から開く、その人のマイページ（管理者が見る形。読むだけ） */
export function MemberPage({ d }: { d: AdminView }) {
  const { st } = useApp();
  const p = d.participants.find((x) => x.id === st.memberId);
  return p ? <MemberBody d={d} p={p} /> : null;
}

function MemberBody({ d, p }: { d: AdminView; p: AdminView['participants'][number] }) {
  const { act } = useApp();
  const refLabel = d.entries.find((e) => e.ref === p.ref)?.label || '入口なし';
  const initial = p.name.replace(/^仮ID\s*/, '').charAt(0) || '?';
  const H = useHistory(p.id, p.ach, d.live);
  const ptTotal = H.sample ? H.rows.reduce((a, r) => a + r.pt, 0) : p.pt;
  const cum = H.rows.map((_, i) => H.rows.slice(0, i + 1).reduce((a, r) => a + r.pt, 0));
  const histCols: Col<HistoryRow & { i: number }>[] = [
    { key: 'at', label: '日付', get: (r) => r.at + String(r.i).padStart(3, '0'), show: (r) => r.at.replace(/-/g, '/') },
    { key: 'title', label: 'ミッション', get: (r) => r.title },
    { key: 'pt', label: POINT_NAME, num: true, get: (r) => r.pt, show: (r) => '+' + fmt(r.pt) },
  ];
  const rows: [string, string][] = [
    ['ログイン', p.google ? 'Googleでつないだ' : '仮IDのまま'],
    ['最初の入口', p.ref ? p.ref + '　' + refLabel : '入口なし（直接）'],
    ['最後に開いた日', p.last || '—'],
  ];
  if (!d.live) {
    rows.push(['Xのリンク', p.x || '—'], ['関わりたいこと', p.want || '—']);
  }
  return (
    <div className="stack g14">
      <BackButton onClick={() => act.openMember(null)}>参加者一覧</BackButton>
      <div className="mypage-view">
        <section className="card stack g14 pad-l">
          <div className="row g14">
            <span aria-hidden="true" className="avatar-initial">{initial}</span>
            <div className="grow">
              <div className="t-bold" style={{ fontSize: 'var(--fs-xl)', letterSpacing: '0.04em' }}>{p.name}</div>
              <div className="t-sm t-sub">{p.google ? 'Googleでログイン' : 'まだログインしていない（仮ID）'}</div>
              {p.title && <div className="t-sm t-bold t-link">称号　{p.title}</div>}
            </div>
          </div>
          <div className="grid-3">
            <div className="card stat"><span className="t-sm t-sub">達成</span><span className="stat-num">{p.ach}</span></div>
            <div className="card stat"><span className="t-sm t-sub">深さ</span><span className="stat-num" style={{ fontSize: 'var(--fs-xl)' }}>{p.depth}</span></div>
            <div className="card stat"><span className="t-sm t-sub">{POINT_NAME}</span><span className="stat-num">{ptTotal === null ? '—' : fmt(ptTotal)}</span></div>
          </div>
        </section>
        <section className="card stack pad-l">
          <h2 className="h-card" style={{ marginBottom: 4 }}>マイページの項目</h2>
          <dl className="kv">
            {rows.map(([k, v]) => (<div key={k} className="kv-row"><dt className="t-sub">{k}</dt><dd>{v}</dd></div>))}
          </dl>
          {d.live && <p className="t-xs t-sub" style={{ marginTop: 8 }}>Xのリンクと関わりたいことは、マイページの項目が Supabase にできたら出ます。</p>}
        </section>
      </div>
      <section className="card stack g10 pad-l">
        <h2 className="h-card">{POINT_NAME}の移り変わり<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　達成のたびに増えた合計</span></h2>
        {H.status === 'loading' ? <p role="status">履歴を読み込んでいます…</p> : H.status === 'error' ? <p role="alert">履歴を取得できませんでした。ページを再読み込みしてください。</p> : H.rows.length > 0
          ? <LineChart labels={H.rows.map((r) => mdOf(r.at))} fulls={H.rows.map((r) => r.at.replace(/-/g, '/') + '　' + r.title)} series={[{ key: 'pt', name: '合計', color: 'var(--viz-1)', values: cum }]} unit="" label={POINT_NAME + 'の合計'} />
          : <p className="t-md t-sub">まだ達成はありません。</p>}
      </section>
      {H.status === 'ready' && <section className="stack g8">
        <h2 className="h-card">達成の履歴 {H.rows.length}件<span className="t-sm t-sub" style={{ fontWeight: 400 }}>　見出しを押すと並べかわります</span></h2>
        {H.rows.length > 0 && <SortTable rows={H.rows.map((r, i) => ({ ...r, i }))} cols={histCols} initial={{ key: 'at', desc: true }} caption="達成の履歴" rowKey={(r) => String(r.i)} />}
      </section>}
      {H.sample && <p className="admin-note">見本：履歴と{POINT_NAME}の移り変わりは、形を見るための見本です。本番ではその人の達成の記録から出します</p>}
      <p className="t-xs t-sub">管理者だけが見られる画面です。本人のマイページを読むだけで、ここからは直せません。</p>
    </div>
  );
}
