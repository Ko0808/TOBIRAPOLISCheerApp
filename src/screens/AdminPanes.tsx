// 管理画面の「ミッション」「イベント」タブと、参加者のマイページ（管理者が見る形）。
// ミッションとイベントの足し引きはデモで、この画面の中だけに反映し、保存はしない（Supabase の表はまだ無い）。
import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { mockEvents, mockMissions } from '../data';
import { CAT_LABELS, POINT_NAME, WEEKDAYS } from '../logic/constants';
import { fmt } from '../logic/format';
import type { Mission, MissionCat, MissionKind } from '../types';
import type { AdminView } from '../hooks/useAdminData';
import { BackButton } from '../components/parts';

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
  return <div className="note-warn" style={{ padding: '6px 12px' }}>{children}</div>;
}

export function MissionsAdmin() {
  const { act, st } = useApp();
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState<MissionCat>('join');
  const [kind, setKind] = useState<MissionKind>('code');
  const [pt, setPt] = useState('100');
  const [desc, setDesc] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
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
    setTitle(''); setDesc('');
  };
  return (
    <div className="stack g12" data-rev={st.rev}>
      <DemoNote>デモ：足したり消したりすると、ミッションの一覧にすぐ反映します。保存はまだしないので、再読み込みで元に戻ります。</DemoNote>
      <section className="card stack g10 pad">
        <h2 className="h-card">ミッションを足す</h2>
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
      <section className="card stack pad">
        <h2 className="h-card" style={{ marginBottom: 4 }}>今のミッション {list.length}件（デイリーを除く）</h2>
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
              <button type="button" className="btn btn-danger-outline" style={{ padding: '0 14px' }} onClick={() => setConfirmId(m.id)}>消す…</button>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}

export function EventsAdmin() {
  const { act, st } = useApp();
  const E = mockEvents;
  const [d, setD] = useState('');
  const [time, setTime] = useState('22:00〜');
  const [title, setTitle] = useState('');
  const [place, setPlace] = useState('Cluster');
  const [mid, setMid] = useState('');
  const [confirmIdx, setConfirmIdx] = useState<number | null>(null);
  const day = Math.round(Number(d));
  const ok = title.trim() !== '' && day >= 1 && day <= E.daysInMonth;
  const joinMissions = mockMissions.filter((m) => m.cat === 'join');
  const add = () => {
    if (!ok) return;
    act.addEvent({ d: day, time: time.trim(), title: title.trim(), place: place.trim(), mid });
    setTitle(''); setD('');
  };
  const wd = (dd: number) => WEEKDAYS[(dd - 1 + E.firstWeekday) % 7];
  return (
    <div className="stack g12" data-rev={st.rev}>
      <DemoNote>デモ：足したり消したりすると、イベントカレンダーにすぐ反映します。保存はまだしないので、再読み込みで元に戻ります。</DemoNote>
      <section className="card stack g10 pad">
        <h2 className="h-card">イベントを足す（{E.year}年{E.month}月）</h2>
        <div className="admin-form">
          <label className="stack g4"><span className="label">日</span>
            <input className="input" type="number" min={1} max={E.daysInMonth} inputMode="numeric" value={d} placeholder={'1〜' + E.daysInMonth} onChange={(e) => setD(e.target.value)} /></label>
          <label className="stack g4"><span className="label">時間</span>
            <input className="input" value={time} onChange={(e) => setTime(e.target.value)} /></label>
          <label className="stack g4"><span className="label">名前</span>
            <input className="input" value={title} placeholder="例：もくもく会" onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="stack g4"><span className="label">場所</span>
            <input className="input" value={place} onChange={(e) => setPlace(e.target.value)} /></label>
          <label className="stack g4 span-all"><span className="label">つなぐミッション（任意）</span>
            <select className="select" value={mid} onChange={(e) => setMid(e.target.value)}>
              <option value="">つながない</option>
              {joinMissions.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select></label>
        </div>
        <button type="button" className="btn btn-primary self-start" style={{ padding: '0 20px' }} disabled={!ok} onClick={add}>足す</button>
      </section>
      <section className="card stack pad">
        <h2 className="h-card" style={{ marginBottom: 4 }}>今月の予定 {E.events.length}件</h2>
        {E.events.map((e, i) => (
          <div key={i + e.title + e.d} className="row g10 line-item" style={{ minHeight: 'var(--tap-lg)', padding: '6px 0', flexWrap: 'wrap' }}>
            <span className="t-bold t-nowrap" style={{ width: 72 }}>{E.month}/{e.d}（{wd(e.d)}）</span>
            <span className="grow stack g2" style={{ minWidth: 180 }}>
              <span className="t-md t-bold">{e.title}</span>
              <span className="t-xs t-sub">{e.time}　{e.place}{e.mid ? '　ミッションあり' : ''}</span>
            </span>
            {confirmIdx === i ? (
              <span className="row g6">
                <button type="button" className="btn btn-danger" style={{ padding: '0 14px' }} onClick={() => { act.removeEvent(i); setConfirmIdx(null); }}>消す</button>
                <button type="button" className="btn btn-outline" style={{ padding: '0 14px' }} onClick={() => setConfirmIdx(null)}>やめる</button>
              </span>
            ) : (
              <button type="button" className="btn btn-danger-outline" style={{ padding: '0 14px' }} onClick={() => setConfirmIdx(i)}>消す…</button>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}

/** 参加者一覧から開く、その人のマイページ（管理者が見る形。読むだけ） */
export function MemberPage({ d }: { d: AdminView }) {
  const { st, act } = useApp();
  const p = d.participants.find((x) => x.id === st.memberId);
  if (!p) return null;
  const refLabel = d.entries.find((e) => e.ref === p.ref)?.label || '入口なし';
  const initial = p.name.replace(/^仮ID\s*/, '').charAt(0) || '?';
  const rows: [string, string][] = [
    ['ログイン', p.google ? 'Googleでつないだ' : '仮IDのまま'],
    ['最初の入口', p.ref ? p.ref + '　' + refLabel : '入口なし（直接）'],
    ['最後に開いた日', p.last || '—'],
  ];
  if (!d.live) {
    rows.push(['Xのリンク', p.x || '—'], ['声をかけてほしいか', p.contact ? 'してほしい' : 'どちらでもない'], ['関わりたいこと', p.want || '—']);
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
            <div className="card stat"><span className="t-sm t-sub">{POINT_NAME}</span><span className="stat-num">{p.pt === null ? '—' : fmt(p.pt)}</span></div>
          </div>
        </section>
        <section className="card stack pad-l">
          <h2 className="h-card" style={{ marginBottom: 4 }}>マイページの項目</h2>
          <dl className="kv">
            {rows.map(([k, v]) => (<div key={k} className="kv-row"><dt className="t-sub">{k}</dt><dd>{v}</dd></div>))}
          </dl>
          {d.live && <p className="t-xs t-sub" style={{ marginTop: 8 }}>Xのリンク、声かけ、関わりたいことは、マイページの項目が Supabase にできたら出ます。</p>}
        </section>
      </div>
      <p className="t-xs t-sub">管理者だけが見られる画面です。本人のマイページを読むだけで、ここからは直せません。</p>
    </div>
  );
}
