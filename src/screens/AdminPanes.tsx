import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { changeContent, issueMissionCode, codeErrorText } from '../supabase/content';
import { useCalendar } from '../hooks/useCalendar';
import { eventTime } from '../logic/calendar';
import { EventCalendar } from '../components/EventCalendar';
import { DataStatus } from '../components/DataStatus';
import { CAT_LABELS, POINT_NAME } from '../logic/constants';
import { fmt } from '../logic/format';
import type { Mission, MissionCat } from '../types';
import type { AdminView } from '../hooks/useAdminData';
import { BackButton } from '../components/parts';
import { LineChart, SortTable, type Col } from '../components/Charts';
import { adminApi } from '../supabase/admin';
import type { HistoryRow } from '../supabase/admin-api';
import { half, normCode, normTime } from '../logic/admin-input';

const mdOf = (day: string) => Number(day.slice(5, 7)) + '/' + Number(day.slice(8, 10));

function useHistory(id: string): { rows: HistoryRow[]; status: 'loading' | 'ready' | 'error' } {
  const [result, setResult] = useState<{ id: string; rows: HistoryRow[] | null } | null>(null);
  useEffect(() => {
    if (!adminApi) return;
    let alive = true;
    void adminApi.history(id).then((rows) => { if (alive) setResult({ id, rows }); })
      .catch(() => { if (alive) setResult({ id, rows: null }); });
    return () => { alive = false; };
  }, [id]);
  if (result?.id !== id) return { rows: [], status: 'loading' };
  return result.rows ? { rows: result.rows, status: 'ready' } : { rows: [], status: 'error' };
}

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
        <button type="button" onClick={onRemove}>公開を終了…</button>
      </div>
    </details>
  );
}


function CodeIssuer({ m }: { m: Mission }) {
  const [hours, setHours] = useState(24);
  const [typed, setTyped] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const want = normCode(typed);
  async function issue() {
    if (want === null) return;
    setBusy(true); setError(''); setCode('');
    try {
      setCode(await issueMissionCode(m.id, new Date(Date.now() + hours * 3600000), want));
      setTyped('');
    } catch (e) { setError(codeErrorText(e)); }
    finally { setBusy(false); }
  }
  return <div className="code-issuer row g8" style={{ flexWrap: 'wrap' }}>
    <label className="t-sm">コード<input className="input" style={{ width: 170, minHeight: 36 }} value={typed} placeholder="空なら自動で作る" maxLength={40} aria-invalid={want === null}
      onChange={(e) => { setTyped(e.target.value); setCode(''); }} /></label>
    <label className="t-sm">使える時間<select className="select" value={hours} onChange={(e) => setHours(Number(e.target.value))}><option value={3}>3時間</option><option value={24}>24時間</option><option value={168}>7日</option></select></label>
    <button type="button" className="btn btn-outline" disabled={busy || want === null} onClick={() => void issue()}>コードを出す</button>
    {want === null && <span className="t-xs ev-time-err" role="alert">半角の英数字とハイフンで4〜40字</span>}
    {code && <output aria-live="polite">{code}</output>}{error && <span role="alert">{error}</span>}
  </div>;
}

type AddKind = 'code' | 'link' | 'url' | 'form';
/** 管理画面から足せる確かめ方。手伝いの承認は1つだけあればよいので、ここからは足さない */
const ADD_KINDS: { key: AddKind; label: string }[] = [
  { key: 'code', label: '配るコード（イベント、配信、もくもく会など）' },
  { key: 'link', label: 'リンクを開いたら記録（フォロー、登録など）' },
  { key: 'url', label: 'URLを貼る（ハッシュタグ付きの投稿、作品など）' },
  { key: 'form', label: 'ご意見箱（文を送ったら記録）' },
];

export function MissionsAdmin() {
  const { act, st } = useApp();
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState<MissionCat>('join');
  const [pt, setPt] = useState('');
  const [kind, setKind] = useState<AddKind>('code');
  const [link, setLink] = useState('');
  const [desc, setDesc] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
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
  const list = st.catalog.filter((m) => !m.archived);
  const term = query.trim().normalize('NFKC').toLocaleLowerCase();
  const filtered = list.filter((m) => [m.title, m.desc, CAT_LABELS[m.cat], m.how]
    .some((value) => value.normalize('NFKC').toLocaleLowerCase().includes(term)));
  const addedAt = new Map(list.map((m, i) => [m.id, i]));   // 一覧の並び＝足した順
  const sorted = [...filtered].sort((a, b) => {
    const k = sort === 'category' ? (CATS as MissionCat[]).indexOf(a.cat) - (CATS as MissionCat[]).indexOf(b.cat) || (addedAt.get(a.id)! - addedAt.get(b.id)!)
      : sort === 'points' ? a.pt - b.pt || (addedAt.get(a.id)! - addedAt.get(b.id)!)
        : addedAt.get(a.id)! - addedAt.get(b.id)!;
    return desc2 ? -k : k;
  });
  const sortOpt = MISSION_SORT_OPTIONS.find((option) => option.value === sort)!;
  const ptNum = Number(pt);
  const linkOk = kind !== 'link' || /^https:\/\/\S+$/.test(link.trim());
  const ok = title.trim() !== '' && Number.isInteger(ptNum) && ptNum >= 1 && ptNum <= 100000 && linkOk;
  async function save(operation: string, fields: Record<string, unknown>, done: () => void) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await changeContent(operation, fields);
      done();
      await act.refreshCatalog();
    } catch {
      setError('ミッションを保存できませんでした。時間をおいて再度お試しください。');
    } finally {
      setBusy(false);
    }
  }
  const add = () => {
    if (!ok) return;
    // コードは今までの4つの引数の版を呼ぶ（新しいSQLより先に画面が公開されても、コードのミッションは足せるように）
    const fields = kind === 'code' ? { p_title: title, p_category: cat, p_points: ptNum, p_description: desc }
      : { p_title: title, p_category: cat, p_points: ptNum, p_description: desc, p_kind: kind, p_link: kind === 'link' ? link.trim() : null };
    void save('admin_add_mission', fields, () => {
      setTitle(''); setPt(''); setDesc(''); setLink(''); setKind('code'); setOpen(false);
    });
  };
  return (
    <div className="stack g12">
      <DataStatus status={st.catalogStatus} label="ミッション" retry={act.refreshCatalog} />
      {error && <p role="alert" className="note-warn">{error}</p>}
      {open && (
      <section className="card stack g10 pad">
        <div className="spread"><h2 className="h-card">ミッションを足す</h2><button type="button" className="btn btn-outline" style={{ padding: '0 14px' }} onClick={() => setOpen(false)}>閉じる</button></div>
        <div className="admin-form">
          <label className="stack g4"><span className="label">名前</span>
            <input className="input" value={title} maxLength={120} placeholder="例：もくもく会で作品を見せる" onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="stack g4"><span className="label">ジャンル</span>
            <select className="select" value={cat} onChange={(e) => setCat(e.target.value as MissionCat)}>
              {CATS.map((c) => <option key={c} value={c}>{CAT_LABELS[c]}</option>)}
            </select></label>
          <label className="stack g4"><span className="label">確かめ方</span>
            <select className="select" value={kind} onChange={(e) => setKind(e.target.value as AddKind)}>
              {ADD_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
            </select></label>
          {kind === 'link' && <label className="stack g4 span-all"><span className="label">開く先のリンク</span>
            <input className="input" type="url" value={link} maxLength={500} placeholder="https://x.com/..." aria-invalid={!linkOk} onChange={(e) => setLink(e.target.value)} />
            {!linkOk && link.trim() !== '' && <span className="t-xs ev-time-err" role="alert">https:// で始まるリンクにしてください</span>}</label>}
          <label className="stack g4"><span className="label">{POINT_NAME}</span>
            <input className="input" type="text" inputMode="numeric" value={pt} onChange={(e) => setPt(e.target.value)} onBlur={() => setPt(half(pt).replace(/[^0-9]/g, ''))} aria-invalid={!(ptNum > 0)} /></label>
          <label className="stack g4 span-all"><span className="label">説明（任意）</span>
            <input className="input" value={desc} maxLength={2000} placeholder="ミッションの詳細に出る文" onChange={(e) => setDesc(e.target.value)} /></label>
        </div>
        <button type="button" className="btn btn-primary self-start" style={{ padding: '0 20px' }} disabled={!ok || busy} onClick={add}>足す</button>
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
          <h2 className="h-card">今のミッション {list.length}件</h2>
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
        {st.catalogStatus === 'ready' && filtered.length === 0 && <p className="t-sm t-sub" style={{ padding: '12px 0' }}>{term ? '該当するミッションはありません。検索する言葉を変えてください。' : 'ミッションはまだありません。'}</p>}
        {(expanded ? sorted : sorted.slice(0, 10)).map((m) => (
          <div key={m.id} className="row g10 admin-mission-row" style={{ minHeight: 'var(--tap-lg)', flexWrap: 'wrap' }}>
            <span className="grow stack g2" style={{ minWidth: 200 }}>
              <span className="t-md t-bold">{m.title}</span>
              <span className="t-xs t-sub">{CAT_LABELS[m.cat]}　{m.kind !== 'approve' ? '+' + fmt(m.pt) + '　' : ''}{m.how}{m.kind === 'link' && m.link ? '　' + m.link : ''}</span>
            </span>
            {m.kind === 'code' && <CodeIssuer m={m} />}
            {confirmId === m.id ? (
              <span className="row g6">
                <button type="button" className="btn btn-danger" style={{ padding: '0 14px' }} disabled={busy} onClick={() => void save('admin_archive_mission', { p_id: m.id }, () => setConfirmId(null))}>公開を終了</button>
                <button type="button" className="btn btn-outline" style={{ padding: '0 14px' }} onClick={() => setConfirmId(null)}>やめる</button>
              </span>
            ) : (
              m.kind !== 'approve' && <MissionActions title={m.title} onRemove={() => setConfirmId(m.id)} />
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

export function EventsAdmin() {
  const { st } = useApp();
  const { month, day, setDay, changeMonth, events } = useCalendar();
  const [title, setTitle] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [place, setPlace] = useState('');
  const [mission, setMission] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const entries = events.data ?? [];
  const rows = entries.filter((event) => event.day === day);
  const startTime = normTime(start);
  const endTime = end.trim() ? normTime(end) : '';
  const ok = !!day && !!title.trim() && !!startTime && endTime !== null && (!endTime || endTime > startTime);
  async function save(operation: string, fields: Record<string, unknown>, done: () => void) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await changeContent(operation, fields);
      done();
      events.reload();
    } catch {
      setError('予定を保存できませんでした。もう一度お試しください。');
    } finally {
      setBusy(false);
    }
  }
  return <div className="stack g12">
    <DataStatus status={events.status} label="予定" retry={events.reload} />
    <div className={'ev-admin' + (day ? ' has-selection' : '')}>
      <EventCalendar month={month} selected={day} events={entries}
        onMonth={(value) => { setConfirm(null); changeMonth(value); }}
        onDay={(value) => { setConfirm(null); setError(''); setDay(value); }} />
      {day && <section className="card stack g10 pad ev-side">
        <h2 className="h-card">{day.replaceAll('-', '/')}の予定</h2>
        {events.status === 'ready' && rows.length === 0 && <p>この日の予定はありません。</p>}
        {rows.map((event) => <div key={event.id} className="row g8 line-item">
          <span className="grow stack"><strong>{event.title}</strong><span>{eventTime(event)}　{event.place}</span></span>
          {confirm === event.id ? <>
            <button type="button" className="btn btn-danger" disabled={busy}
              onClick={() => void save('admin_remove_event', { p_id: event.id }, () => setConfirm(null))}>消す</button>
            <button type="button" className="btn btn-outline" onClick={() => setConfirm(null)}>やめる</button>
          </> : <button type="button" className="btn btn-danger-outline" onClick={() => setConfirm(event.id)}>消す…</button>}
        </div>)}
        <form className="stack g8 ev-form" onSubmit={(event) => {
          event.preventDefault();
          if (ok) void save('admin_add_event',
            { p_title: title, p_day: day, p_start: startTime, p_end: endTime || null, p_place: place, p_mission_id: mission || null },
            () => { setTitle(''); setStart(''); setEnd(''); setPlace(''); setMission(''); });
        }}>
          <span className="label">この日に予定を足す</span>
          <input className="input" data-filled={!!title.trim()} required maxLength={120} value={title}
            aria-label="イベントの名前" placeholder="イベントの名前" onChange={(event) => setTitle(event.target.value)} />
          <div className="row g6">
            <input className="input ev-time" data-filled={!!start} type="text" inputMode="numeric" placeholder="19:00" required value={start} aria-label="始まり（日本時間）" onChange={(event) => setStart(event.target.value)} />
            <span>〜</span>
            <input className="input ev-time" data-filled={!!end} type="text" inputMode="numeric" placeholder="20:00" value={end} aria-label="終わり（日本時間）" onChange={(event) => setEnd(event.target.value)} />
          </div>
          <label className="ev-place">
            <img src={import.meta.env.BASE_URL + 'icons/location_on_24dp_1F1F1F_FILL0_wght400_GRAD0_opsz24.svg'} alt="" />
            <input className="input" data-filled={!!place.trim()} maxLength={160} value={place} placeholder="場所" aria-label="場所" onChange={(event) => setPlace(event.target.value)} />
          </label>
          <select className="select" value={mission} aria-label="つなぐミッション" onChange={(event) => setMission(event.target.value)}>
            <option value="">ミッションにつながない</option>
            {st.catalog.filter((item) => !item.archived).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
          {start && !startTime && <p className="t-sm t-sub">始まりの時刻を確認してください。</p>}
          {end && endTime === null && <p className="t-sm t-sub">終わりの時刻を確認してください。</p>}
          {endTime && startTime && endTime <= startTime && <p className="t-sm t-sub">終わりは始まりより後の時刻を入力してください。</p>}
          {error && <p role="alert" className="note-warn">{error}</p>}
          <div className="row g6">
            <button type="submit" className="btn btn-primary" disabled={!ok || busy}>足す</button>
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setDay(null)}>閉じる</button>
          </div>
        </form>
      </section>}
    </div>
  </div>;
}

/** 参加者一覧から開く、その人のマイページ（管理者が見る形。読むだけ） */
export function MemberPage({ d }: { d: AdminView }) {
  const { st } = useApp();
  const p = d.participants.find((x) => x.id === st.memberId);
  return p ? <MemberBody d={d} p={p} /> : null;
}

function MemberBody({ d, p }: { d: AdminView; p: AdminView['participants'][number] }) {
  const { act, st: app } = useApp();
  const genreOf = (id: string, title: string) => { const m = app.catalog.find((x) => x.id === id); return m ? CAT_LABELS[m.cat] : title === '手伝いへのお礼' ? CAT_LABELS.make : '—'; };
  const refLabel = d.entries.find((e) => e.ref === p.ref)?.label || '入口なし';
  const initial = p.name.replace(/^仮ID\s*/, '').charAt(0) || '?';
  const H = useHistory(p.id);
  const ptTotal = p.pt;
  const cum = H.rows.map((_, i) => H.rows.slice(0, i + 1).reduce((a, r) => a + r.pt, 0));
  const histCols: Col<HistoryRow & { i: number }>[] = [
    { key: 'at', label: '日付', get: (r) => r.at + String(r.i).padStart(3, '0'), show: (r) => r.at.replace(/-/g, '/') },
    { key: 'title', label: 'ミッション', get: (r) => r.title },
    { key: 'cat', label: 'ジャンル', get: (r) => genreOf(r.mission, r.title) },
    { key: 'pt', label: POINT_NAME, num: true, get: (r) => r.pt, show: (r) => '+' + fmt(r.pt) },
  ];
  const rows: [string, string][] = [
    ['ログイン', p.google ? 'Googleでつないだ' : '仮IDのまま'],
    ['最初の入口', p.ref ? p.ref + '　' + refLabel : '入口なし（直接）'],
    ['最後に開いた日', p.last || '—'],
  ];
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
      <p className="t-xs t-sub">管理者だけが見られる画面です。本人のマイページを読むだけで、ここからは直せません。</p>
    </div>
  );
}
