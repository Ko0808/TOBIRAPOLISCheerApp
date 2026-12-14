// 管理画面の「ミッション」「イベント」タブと、参加者のマイページ（管理者が見る形）。
// ミッションとイベントの足し引きはデモで、この画面の中だけに反映し、保存はしない（Supabase の表はまだ無い）。
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { mockEvents, mockMissions } from '../data';
import { CAT_LABELS, POINT_NAME, WEEKDAYS } from '../logic/constants';
import { fmt } from '../logic/format';
import { half, makeEventCode, normTime } from '../logic/admin-input';
import type { Mission, MissionCat, MissionKind } from '../types';
import type { AdminView } from '../hooks/useAdminData';
import { BackButton } from '../components/parts';
import { LineChart, SortTable, type Col } from '../components/Charts';
import { sampleHistory } from '../logic/daily-sample';
import { adminApi } from '../supabase/admin';
import type { EventCode, HistoryRow } from '../supabase/admin-api';
import { SUPABASE_CODE_MISSIONS } from '../logic/missions';
import { supabase } from '../supabase/client';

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
type MissionSort = 'added' | 'category' | 'points';
const MISSION_SORT_OPTIONS: { value: MissionSort; label: string; asc: string; desc: string }[] = [
  { value: 'added', label: '追加順', asc: '古い順', desc: '新しい順' },
  { value: 'category', label: 'ジャンル順', asc: '昇順', desc: '降順' },
  { value: 'points', label: 'ポイント順', asc: '少ない順', desc: '多い順' },
];

function MissionActions({ title, onRemove }: { title: string; onRemove: () => void }) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  return (
    <details ref={menu} className="admin-mission-sort" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }} onKeyDown={(e) => { if (e.key === 'Escape') { e.currentTarget.open = false; e.currentTarget.querySelector('summary')?.focus(); } }}>
      <summary aria-label={`${title}の操作`} title="ミッションの操作"><img src={`${import.meta.env.BASE_URL}icons/more_horiz_24dp_1F1F1F_FILL0_wght400_GRAD0_opsz24.svg`} alt="" /></summary>
      <div className="admin-mission-sort-menu" role="group" aria-label={`${title}の操作`}>
        <button type="button" onClick={onRemove}>消す…</button>
      </div>
    </details>
  );
}


const HOURS: { h: number; label: string }[] = [{ h: 3, label: '3時間' }, { h: 24, label: '24時間' }, { h: 168, label: '7日' }];
const untilText = (iso: string) => new Date(iso).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + 'まで';

/** コードで達成するミッションの、今のコードと「コードを出す」。本番は Supabase に入れ、デモはこの画面の中だけ */
function CodeIssuer({ m, live, current, onIssued }: { m: Mission; live: boolean; current?: EventCode; onIssued: () => void }) {
  const { act } = useApp();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [hours, setHours] = useState(24);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const can = !live || SUPABASE_CODE_MISSIONS.has(m.id);
  const now = live ? current?.code : m.eventCode;
  const issue = async () => {
    setErr('');
    if (!live) { act.setMissionCode(m.id, code); setOpen(false); return; }
    if (!adminApi) return;
    setBusy(true);
    try { await adminApi.issueCode(m.id, code, hours); setOpen(false); onIssued(); }
    catch (e) { setErr(String((e as Error).message).includes('code_in_use') ? 'このコードはほかのミッションで使われています。作り直してください。' : 'コードを出せませんでした。もう一度お試しください。'); }
    finally { setBusy(false); }
  };
  if (!can) return <span className="t-xs t-sub">本番ではコードを出せないミッションです</span>;
  return (
    <div className="code-issuer stack g4">
      <div className="row g8" style={{ flexWrap: 'wrap' }}>
        {now ? <span className="t-sm">コード <b className="code-now">{now}</b>{live && current && <span className="t-xs t-sub">　{untilText(current.until)}</span>}</span> : <span className="t-sm t-sub">コードはまだありません</span>}
        {!open && <button type="button" className="btn btn-outline" style={{ padding: '0 12px', minHeight: 36 }} onClick={() => { setCode(makeEventCode()); setOpen(true); }}>{now ? 'コードを出し直す' : 'コードを出す'}</button>}
      </div>
      {open && (
        <div className="row g8" style={{ flexWrap: 'wrap' }}>
          <output className="admin-code-value">{code}</output>
          <button type="button" className="btn btn-outline" style={{ padding: '0 12px', minHeight: 36 }} onClick={() => setCode(makeEventCode())}>作り直す</button>
          {live && <label className="row g6 t-sm">使える時間<select className="select" value={hours} onChange={(e) => setHours(Number(e.target.value))}>{HOURS.map((o) => <option key={o.h} value={o.h}>{o.label}</option>)}</select></label>}
          <button type="button" className="btn btn-primary" style={{ padding: '0 14px', minHeight: 36 }} disabled={busy} onClick={() => void issue()}>{busy ? '出しています…' : 'このコードを出す'}</button>
          <button type="button" className="btn btn-outline" style={{ padding: '0 12px', minHeight: 36 }} onClick={() => setOpen(false)}>やめる</button>
        </div>
      )}
      {err && <p className="t-xs ev-time-err" role="alert">{err}</p>}
    </div>
  );
}

export function MissionsAdmin() {
  const { act, st } = useApp();
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState<MissionCat>('join');
  const [kind, setKind] = useState<MissionKind>('code');
  const [pt, setPt] = useState('100');
  const [code, setCode] = useState(() => makeEventCode());
  const [desc, setDesc] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [sort, setSort] = useState<MissionSort>('added');
  const [desc2, setDesc2] = useState(true);   // 降順（追加順なら新しい順）
  const sortMenu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (sortMenu.current && !sortMenu.current.contains(event.target as Node)) sortMenu.current.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  const [open, setOpen] = useState(false);   // 足す欄は押したときだけ出す（一覧を先に見せる）
  const live = !!supabase && !!adminApi;
  const [codes, setCodes] = useState<EventCode[]>([]);
  const [codeRev, setCodeRev] = useState(0);
  useEffect(() => {
    if (!live || !adminApi) return;
    let alive = true;
    void adminApi.eventCodes().then((r) => { if (alive && r) setCodes(r); });
    return () => { alive = false; };
  }, [live, codeRev]);
  const list = mockMissions.filter((m) => m.cat !== 'daily');
  const term = query.trim().normalize('NFKC').toLocaleLowerCase();
  const filtered = list.filter((m) => [m.title, m.desc, CAT_LABELS[m.cat], KIND_LABEL[m.kind]]
    .some((value) => value.normalize('NFKC').toLocaleLowerCase().includes(term)));
  const addedAt = new Map(list.map((m, i) => [m.id, i]));   // 一覧の並び＝足した順
  const sorted = [...filtered].sort((a, b) => {
    const k = sort === 'category' ? (CATS as MissionCat[]).indexOf(a.cat) - (CATS as MissionCat[]).indexOf(b.cat) || (addedAt.get(a.id)! - addedAt.get(b.id)!)
      : sort === 'points' ? a.pt - b.pt || (addedAt.get(a.id)! - addedAt.get(b.id)!)
        : addedAt.get(a.id)! - addedAt.get(b.id)!;
    return desc2 ? -k : k;
  });
  const sortOpt = MISSION_SORT_OPTIONS.find((o) => o.value === sort)!;
  const ptNum = Math.round(Number(half(pt)));
  const ok = title.trim() !== '' && ptNum > 0;
  const add = () => {
    if (!ok) return;
    const m: Mission = {
      id: 'a_' + Date.now().toString(36), cat, kind, title: title.trim(), pt: ptNum, limit: 1, site: '', url: '',
      how: KIND_HOW[kind] || '', n: 0, desc: desc.trim() || title.trim(), order: 0, isNew: true, added: 0,
      ...(kind === 'approve' ? { pendingText: '運営が確かめています', approveLabel: '手伝った' } : {}),
      ...(kind === 'code' ? { eventCode: code } : {}),
    };
    act.addMission(m);
    setTitle(''); setDesc(''); setOpen(false); setCode(makeEventCode());
  };
  return (
    <div className="stack g12" data-rev={st.rev}>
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
            <input className="input" type="text" inputMode="numeric" value={pt} onChange={(e) => setPt(e.target.value)} onBlur={() => setPt(half(pt).replace(/[^0-9]/g, ''))} aria-invalid={!(ptNum > 0)} /></label>
          {kind === 'code' && (
            <div className="stack g4 span-all admin-code">
              <span className="label">イベントのコード（自動で作りました）</span>
              <div className="row g8" style={{ flexWrap: 'wrap' }}>
                <output className="admin-code-value" aria-live="polite">{code}</output>
                <button type="button" className="btn btn-outline" style={{ padding: '0 14px' }} onClick={() => setCode(makeEventCode())}>作り直す</button>
              </div>
              <span className="t-xs t-sub">イベントの最後に読み上げるか画面に出します。参加者がミッションの詳細でこのコードを入れると達成になります。</span>
            </div>
          )}
          <label className="stack g4 span-all"><span className="label">説明（任意）</span>
            <input className="input" value={desc} placeholder="ミッションの詳細に出る文" onChange={(e) => setDesc(e.target.value)} /></label>
        </div>
        <button type="button" className="btn btn-primary self-start" style={{ padding: '0 20px' }} disabled={!ok} onClick={add}>足す</button>
      </section>
      )}
      <div className="admin-mission-tools">
        <label className="admin-mission-search">
          <img className="admin-mission-search-icon" src={`${import.meta.env.BASE_URL}icons/search_24dp_1F1F1F_FILL0_wght400_GRAD0_opsz24.svg`} alt="" />
          <input className="input" type="search" aria-label="ミッションを検索" value={query} onChange={(e) => { setQuery(e.target.value); setConfirmId(null); setExpanded(false); }} />
        </label>
        {!open && <button type="button" className="btn btn-primary admin-mission-add" onClick={() => setOpen(true)}>＋ ミッションを足す</button>}
      </div>
      <section className={'card stack pad admin-mission-list' + (filtered.length > 10 ? ' admin-mission-list-expandable' : '')}>
        <div className="admin-mission-heading">
          <h2 className="h-card">今のミッション {list.length}件（デイリーを除く）</h2>
          <details ref={sortMenu} className="admin-mission-sort" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }} onKeyDown={(e) => { if (e.key === 'Escape') { e.currentTarget.open = false; e.currentTarget.querySelector('summary')?.focus(); } }}>
            <summary aria-label="ミッションを並べかえ" title="ミッションを並べかえ"><img src={`${import.meta.env.BASE_URL}icons/sort_24dp_1F1F1F_FILL0_wght400_GRAD0_opsz24.svg`} alt="" /></summary>
            <div className="admin-mission-sort-menu" role="group" aria-label="並べかえ方法">
              {MISSION_SORT_OPTIONS.map((option) => <button key={option.value} type="button" aria-pressed={sort === option.value} onClick={() => { setSort(option.value); setConfirmId(null); if (sortMenu.current) { sortMenu.current.open = false; sortMenu.current.querySelector('summary')?.focus(); } }}>{option.label}</button>)}
            </div>
          </details>
          <button type="button" className="btn btn-outline admin-sort-dir" aria-label={'並び：' + sortOpt.label + '・' + (desc2 ? sortOpt.desc : sortOpt.asc) + '。押すと逆にする'} onClick={() => { setDesc2(!desc2); setConfirmId(null); }}>
            {sortOpt.label}・{desc2 ? sortOpt.desc : sortOpt.asc} <span aria-hidden="true">{desc2 ? '↓' : '↑'}</span>
          </button>
        </div>
        {term && <p className="t-sm t-sub" role="status">{filtered.length}件見つかりました</p>}
        {filtered.length === 0 && <p className="t-sm t-sub" style={{ padding: '12px 0' }}>{term ? '該当するミッションはありません。検索する言葉を変えてください。' : 'ミッションはまだありません。'}</p>}
        {(expanded ? sorted : sorted.slice(0, 10)).map((m) => (
          <div key={m.id} className="row g10 admin-mission-row" style={{ minHeight: 'var(--tap-lg)', flexWrap: 'wrap' }}>
            <span className="grow stack g2" style={{ minWidth: 200 }}>
              <span className="t-md t-bold">{m.title}</span>
              <span className="t-xs t-sub">{CAT_LABELS[m.cat]}　+{fmt(m.pt)}　{KIND_LABEL[m.kind]}</span>
            </span>
            {m.kind === 'code' && <CodeIssuer m={m} live={live} current={codes.find((c) => c.mission === m.id)} onIssued={() => setCodeRev((v) => v + 1)} />}
            {confirmId === m.id ? (
              <span className="row g6">
                <button type="button" className="btn btn-danger" style={{ padding: '0 14px' }} onClick={() => { act.removeMission(m.id); setConfirmId(null); }}>消す</button>
                <button type="button" className="btn btn-outline" style={{ padding: '0 14px' }} onClick={() => setConfirmId(null)}>やめる</button>
              </span>
            ) : (
              <MissionActions title={m.title} onRemove={() => setConfirmId(m.id)} />
            )}
          </div>
        ))}
        {filtered.length > 10 && <button type="button" className="admin-mission-expand" aria-expanded={expanded} onClick={() => { setExpanded(!expanded); setConfirmId(null); }}>
          <span>{expanded ? '閉じる' : 'さらに見る'}</span>
          <img src={`${import.meta.env.BASE_URL}icons/arrow_right_24dp_1F1F1F_FILL0_wght400_GRAD0_opsz24.svg`} alt="" style={{ transform: expanded ? 'rotate(90deg)' : undefined }} />
        </button>}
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
  const [place, setPlace] = useState('');
  const [mid, setMid] = useState('');
  const [confirmIdx, setConfirmIdx] = useState<number | null>(null);
  const joinMissions = mockMissions.filter((m) => m.cat === 'join');
  const wd = (dd: number) => WEEKDAYS[(dd - 1 + E.firstWeekday) % 7];
  const cells = [...Array.from({ length: E.firstWeekday }, () => 0), ...Array.from({ length: E.daysInMonth }, (_, i) => i + 1)];
  const startT = normTime(start), endT = end.trim() ? normTime(end) : '';
  const ok = sel !== null && title.trim() !== '' && startT !== null && endT !== null;
  const add = () => {
    if (!ok || sel === null || !startT) return;
    act.addEvent({ d: sel, time: startT + '〜' + (endT || ''), title: half(title).trim(), place: place.trim(), mid });
    setTitle('');
  };
  const dayEvents = sel === null ? [] : E.events.map((e, i) => ({ e, i })).filter(({ e }) => e.d === sel);
  return (
    <div className="stack g12" data-rev={st.rev}>
      <div className={'ev-admin' + (sel !== null ? ' has-selection' : '')}>
        <section className="card stack g8 pad ev-calendar">
          <h2 className="h-card">{E.year}年{E.month}月</h2>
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
        {sel !== null && <section className="card stack g10 pad ev-side">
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
                <input className="input" data-filled={!!title.trim()} value={title} placeholder="イベントの名前（例：もくもく会）" aria-label="イベントの名前" onChange={(e) => setTitle(e.target.value)} />
                <div className="row g6 t-sm" style={{ flexWrap: 'wrap' }}>
                  <input className="input ev-time" data-filled={!!start} type="text" inputMode="numeric" placeholder="22:00" value={start} aria-label="始まり（例 22:00）" aria-invalid={startT === null} onChange={(e) => setStart(e.target.value)} onBlur={() => { if (startT) setStart(startT); }} />
                  <span>〜</span>
                  <input className="input ev-time" data-filled={!!end} type="text" inputMode="numeric" placeholder="23:00（任意）" value={end} aria-label="終わり（任意、例 23:00）" aria-invalid={endT === null} onChange={(e) => setEnd(e.target.value)} onBlur={() => { if (endT) setEnd(endT); }} />
                </div>
                {(startT === null || endT === null) && <p className="t-xs ev-time-err" role="alert">時刻は「22:00」のように入れてください（「2200」「22時」「２２：００」も入ります）</p>}
                <label className="ev-place">
                  <img src={`${import.meta.env.BASE_URL}icons/location_on_24dp_1F1F1F_FILL0_wght400_GRAD0_opsz24.svg`} alt="" />
                  <input className="input" data-filled={!!place.trim()} value={place} placeholder="場所（例：Cluster、DiscordのVC）" aria-label="場所" onChange={(e) => setPlace(e.target.value)} />
                </label>
                <select className="select" data-filled={!!mid} value={mid} aria-label="つなぐミッション" onChange={(e) => setMid(e.target.value)}>
                  <option value="">ミッションにつながない</option>
                  {joinMissions.map((m) => <option key={m.id} value={m.id}>ミッション：{m.title}</option>)}
                </select>
                <div className="row g6">
                  <button type="button" className="btn btn-primary" style={{ padding: '0 20px' }} disabled={!ok} onClick={add}>足す</button>
                  <button type="button" className="btn btn-outline" style={{ padding: '0 14px' }} onClick={() => setSel(null)}>閉じる</button>
                </div>
              </div>
        </section>}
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
            <div className="card stat"><span className="t-sm t-sub">来た日数</span><span className="stat-num">{p.days === null ? '—' : p.days}</span></div>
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
