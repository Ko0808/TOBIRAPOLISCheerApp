import { useCallback, useState } from 'react';
import { useApp } from '../state/AppContext';
import { readMissionTotals, readRanking, type RankEntry } from '../supabase/content';
import { useLiveData } from '../hooks/useLiveData';
import { BackButton, Bar, Tabs } from '../components/parts';
import { Timeline } from '../components/Timeline';
import { KittenYard } from '../components/KittenYard';
import { DataStatus } from '../components/DataStatus';
import { fmt } from '../logic/format';

const PAGE_SIZE = 30;

function MemberRows({ rows, byCount }: { rows: RankEntry[]; byCount: boolean }) {
  return rows.length > 0 ? <div className="card pad">
    {rows.map((row) => <div key={row.position} className={'rank-all-row' + (row.is_me ? ' me' : '')}>
      <span className="t-bold">{row.position}位</span>
      <span className="grow">{row.is_me ? 'あなた' : '参加者'}</span>
      <strong>{fmt(byCount ? row.n : row.points)}{byCount ? '回' : ' pt'}</strong>
    </div>)}
  </div> : <p>まだ達成がありません。</p>;
}

function MemberRanking({ all = false }: { all?: boolean }) {
  const { st, act } = useApp();
  const [page, setPage] = useState(0);
  const byCount = st.rkind === 'count';
  const load = useCallback(() => {
    void st.accountId;
    void st.history.length;
    return readRanking(st.span === 'month', byCount, all ? PAGE_SIZE : 3, page * PAGE_SIZE);
  }, [st.span, byCount, all, page, st.accountId, st.history.length]);
  const ranking = useLiveData(load);
  const total = ranking.data?.[0]?.total;
  return <div className="stack g10">
    <DataStatus status={ranking.status} label="ランキング" retry={ranking.reload} />
    {ranking.data && <MemberRows rows={ranking.data} byCount={byCount} />}
    {!all && !!total && <button type="button" className="btn btn-outline" onClick={() => act.go('rankAll')}>全員のランキングを見る（{total}人）</button>}
    {all && <div className="row g8">
      <button type="button" className="btn btn-outline" disabled={page === 0} onClick={() => setPage(page - 1)}>前へ</button>
      <button type="button" className="btn btn-outline" disabled={!total || (page + 1) * PAGE_SIZE >= total} onClick={() => setPage(page + 1)}>次へ</button>
    </div>}
    <p className="t-sm t-sub">参加者の名前を伏せて表示しています。</p>
  </div>;
}

function MissionRanking() {
  const { st } = useApp();
  const load = useCallback(() => {
    void st.history.length;
    return readMissionTotals(st.span === 'month');
  }, [st.span, st.history.length]);
  const ranking = useLiveData(load);
  const sorted = ranking.data?.slice().sort((a, b) => b.n - a.n);
  return <div className="stack g10">
    <DataStatus status={ranking.status} label="ミッション別ランキング" retry={ranking.reload} />
    {sorted && <div className="card spread pad"><span>{st.span === 'month' ? '今月' : '累計'}の達成数</span>
      <strong>{fmt(sorted.reduce((sum, row) => sum + row.n, 0))}回</strong></div>}
    {sorted?.map((row, index) => <div className="stack g4" key={row.mission_id}>
      <div className="spread"><span>{index + 1}. {row.title}</span><strong>{fmt(row.n)}回</strong></div>
      <Bar w={Math.round(100 * row.n / sorted[0].n) + '%'} />
    </div>)}
  </div>;
}

export function RankingScreen() {
  const { st, act, counts } = useApp();
  return <div className="stack g14">
    <DataStatus status={counts.status} label="みんなの達成数" retry={counts.reload} />
    {counts.data && <KittenYard big count={counts.data.total} label="みんなの達成の数" />}
    <div className="stack g14 w-760">
      <Tabs label="ランキングの種類" value={st.rtab} onPick={(k) => act.set({ rtab: k })}
        tabs={[{ key: 'member', label: 'メンバー' }, { key: 'mission', label: 'ミッション別' }, { key: 'timeline', label: 'みんなの達成' }]} />
      {st.rtab !== 'timeline' && <div className="row g8">
        <Tabs pill label="期間" value={st.span} onPick={(k) => act.set({ span: k })} tabs={[{ key: 'month', label: '今月' }, { key: 'all', label: '累計' }]} />
        {st.rtab === 'member' && <select className="select select-pill push" aria-label="並べる基準" value={st.rkind}
          onChange={(event) => act.set({ rkind: event.target.value === 'count' ? 'count' : 'pt' })}>
          <option value="pt">ポイント順</option><option value="count">達成した数の順</option>
        </select>}
      </div>}
      {st.rtab === 'member' && <MemberRanking />}
      {st.rtab === 'mission' && <MissionRanking />}
      {st.rtab === 'timeline' && <Timeline limit={20} />}
    </div>
  </div>;
}

export function RankAllScreen() {
  const { st, act } = useApp();
  return <div className="stack g10 w-760">
    <BackButton onClick={() => act.go('ranking')}>ランキング</BackButton>
    <p className="t-sm t-sub">{st.span === 'month' ? '今月' : '累計'}　{st.rkind === 'pt' ? 'ポイント順' : '達成した数の順'}</p>
    <MemberRanking all />
  </div>;
}
