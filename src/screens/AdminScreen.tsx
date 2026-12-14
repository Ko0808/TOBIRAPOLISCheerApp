import { AdminSubmissions } from '../components/AdminSubmissions';
import { CAT_LABELS } from '../logic/constants';
import { useState, type ComponentType } from 'react';
import { useApp } from '../state/AppContext';
import { Codes } from './AdminCodes';
import { DataStatus } from '../components/DataStatus';
import type { AdminTab, PeopleFilter } from '../types';
import { Tabs } from '../components/parts';
import { useAdminData, type AdminView } from '../hooks/useAdminData';
import { EventsAdmin, MemberPage, MissionsAdmin } from './AdminPanes';
import { Insights } from './AdminInsights';
import { Icon } from '../components/Icon';
import { AdminHelp } from '../components/AdminHelp';


type PSort = 'ach' | 'days' | 'last' | 'name';
/** 2日以上開いた人を「リピートしている人」とする */
/** 達成したジャンルを「参加する 2 作る・手伝う 1」（間は全角の空白）の形にする。並びは関わりが深くなる順 */
const genreText = (cats: Record<string, number>) => (['start', 'join', 'voice', 'make', 'buy', 'daily'] as const)
  .filter((c) => (cats[c] || 0) > 0).map((c) => CAT_LABELS[c] + ' ' + cats[c]).join('\u3000');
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
    (st.pFilter === 'all' || (st.pFilter === 'repeat' ? isRepeat(p) : st.pFilter === 'google' ? p.google : !p.google)) && (!q || p.name.includes(q)),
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
          <span className="sr-only">名前でさがす</span>
          <input type="search" value={st.pQuery} placeholder="名前" onChange={(e) => act.set({ pQuery: e.target.value })} />
        </label>
      </div>
      <div className="card">
      <div className="person person-head" aria-hidden="true">
        <span /><span>参加者</span><span /><span>来た日数</span><span>達成</span><span>最後に開いた</span><span />
      </div>
      <ul className="people-list" aria-label={'参加者 ' + sorted.length + '人'}>
        {sorted.map((p) => {
          const rep = isRepeat(p);
          const genres = genreText(p.cats);
          return (
            <li key={p.id}><button type="button" className={'person' + (p.google ? '' : ' anon')} onClick={() => act.openMember(p.id)}
              aria-label={`${p.name}、${p.google ? 'Googleでつないだ人' : '仮IDの人'}、${p.ref ? refLabel(p.ref) + 'から' : '入口なし'}${p.days !== null ? '、来た日数 ' + p.days + '日' + (rep ? '（リピート）' : '') : ''}、達成 ${p.ach}回${genres ? '（' + genres + '）' : ''}、最後に開いた日 ${p.last}。まとめを開く`}>
              <span className="person-av" aria-hidden="true">{p.google ? p.name.replace(/^メンバー/, '').charAt(0) : '?'}</span>
              <span className="person-main">
                <span className="person-name">{p.name}</span>
                <span className="person-sub">
                  <span className={'status ' + (p.google ? 'ok' : 'sub')}>{p.google ? 'Google' : '仮ID'}</span>
                  <span>{p.ref ? refLabel(p.ref) + 'から' : '入口なし'}</span>
                  {rep && <span className="status repeat">リピート</span>}
                </span>
                {genres && <span className="person-genres t-xs t-sub">{genres}</span>}
              </span>
              <span />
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
    </div>
  );
}

const PANES: Record<AdminTab, ComponentType<{ d: AdminView }>> = { overview: Insights, people: People, missions: MissionsAdmin, events: EventsAdmin, thanks: AdminHelp, posts: AdminSubmissions, codes: Codes };

export function AdminScreen() {
  const { st, act } = useApp();
  const d = useAdminData(st.logged && st.admin);
  if (!st.logged || !st.admin) {
    return <div className="panel pad">管理者だけが見られる画面です。</div>;
  }
  const needsStats = st.adminTab === 'people' || st.adminTab === 'overview';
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
          { key: 'thanks', label: 'お礼の承認' },
          { key: 'posts', label: '投稿とご意見' },
          { key: 'codes', label: 'コードとお知らせ' },
        ]}
      />
      </div>
      {needsStats && d.status !== 'ready' ? <DataStatus status={d.status} label="管理データ" retry={d.reload} />
        : st.adminTab === 'people' && st.memberId ? <MemberPage d={d} /> : <Pane d={d} />}
    </div>
  );
}
