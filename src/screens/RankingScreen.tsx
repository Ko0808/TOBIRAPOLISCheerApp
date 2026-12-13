// ランキング（メンバー／ミッション別）と、全員のランキング。
import { useApp } from '../state/AppContext';
import { memberRanking, missionRanking } from '../logic/ranking';
import { mockMissions } from '../data';
import type { Span } from '../types';
import { BackButton, Bar, Tabs } from '../components/parts';
import { Timeline } from '../components/Timeline';
import { KittenYard } from '../components/KittenYard';
import { useAchievementCounts } from '../hooks/useAchievementCounts';

const BADGES = ['var(--c-rank-1)', 'var(--c-rank-2)', 'var(--c-rank-3)'];

export function RankingScreen() {
  const { st, act } = useApp();
  const { rows, val, meIdx } = memberRanking(st);
  const mr = missionRanking(mockMissions, st);
  const real = useAchievementCounts(st.history.length);
  const cats = real ? real.total : mr.total;   // 本番は本物の達成の数、デモは見本の数
  return (
    <div className="stack g14">
      <KittenYard big count={cats} label="みんなの達成の数" />
    <div className="stack g14 w-760">
      <Tabs label="ランキングの種類" value={st.rtab} onPick={(k) => act.set({ rtab: k })} tabs={[{ key: 'member', label: 'メンバー' }, { key: 'mission', label: 'ミッション別' }, { key: 'timeline', label: 'みんなの達成' }]} />
      {st.rtab !== 'timeline' && <div className="row g8">
        <Tabs pill label="期間" value={st.span} onPick={(k: Span) => act.set({ span: k })} tabs={[{ key: 'month', label: '今月' }, { key: 'all', label: '累計' }]} />
        {st.rtab === 'member' && (
          <>
            <label htmlFor="rkind" className="sr-only">並べる基準</label>
            <select id="rkind" className="select select-pill push" value={st.rkind} onChange={(e) => act.set({ rkind: e.target.value as 'pt' | 'count' })}>
              <option value="pt">ポイント順</option>
              <option value="count">達成した数の順</option>
            </select>
          </>
        )}
      </div>}
      {st.rtab === 'member' && (
        <div className="stack g10">
          {rows.slice(0, 3).map((r, i) => (
            <div key={r.name} className="card rank-card">
              <span className="rank-badge" style={{ background: BADGES[i] }}>{i + 1}</span>
              <span className="grow stack" style={{ lineHeight: 1.4 }}>
                <span className="t-bold">{r.name}</span>
                <span className="t-sm t-sub">よく関わる形　{r.style}</span>
              </span>
              <span className="t-bold t-nowrap">{val(r)}</span>
            </div>
          ))}
          {!st.connected && <>
            <div className="divider-label">あなたの順位</div>
            <div className="rank-me">
              <span className="rank-me-num">{meIdx >= 0 ? meIdx + 1 + '位' : '—'}</span>
              <span className="grow t-bold">{meIdx >= 0 ? st.name + '（あなた）' : 'ログインすると順位が出ます'}</span>
              <span className="t-bold t-nowrap">{meIdx >= 0 ? val(rows[meIdx]) : ''}</span>
            </div>
          </>}
          <button type="button" className="btn btn-outline" style={{ fontSize: 'var(--fs-body)', fontWeight: 700, letterSpacing: '0.04em' }} onClick={() => act.go('rankAll')}>
            全員のランキングを見る（{rows.length}人）
          </button>
        </div>
      )}
      {st.rtab === 'mission' && (
        <div className="stack g10">
          <div className="card spread" style={{ padding: '12px 16px' }}>
            <span className="t-md t-sub">みんなの累計達成数</span>
            <span className="t-bold" style={{ fontSize: 'var(--fs-4xl)' }}>{mr.total.toLocaleString('ja-JP')}回</span>
          </div>
          {mr.rows.map((r, i) => (
            <div key={r.title} className="stack g4">
              <div className="spread t-md"><span>{i + 1}. {r.title}</span><span className="t-bold t-nowrap">{r.n}回</span></div>
              <Bar w={r.w} />
            </div>
          ))}
        </div>
      )}
      {st.rtab === 'timeline' && <Timeline title="みんなの達成" catCount={cats} catLabel="みんなの達成の数" yard={false} limit={20} />}
      <p className="t-sm t-sub">名前と数字は仮の値です。</p>
    </div>
    </div>
  );
}

export function RankAllScreen() {
  const { st, act } = useApp();
  const { rows, val } = memberRanking(st);
  return (
    <div className="stack g10 w-760">
      <div className="row g8">
        <BackButton onClick={() => act.go('ranking')}>ランキング</BackButton>
        <span className="push t-md t-sub">{st.span === 'month' ? '今月' : '累計'}　{rows.length}人</span>
      </div>
      <div className="card" style={{ padding: '0 16px' }}>
        {rows.map((r, i) => (
          <div key={r.name} className={'rank-all-row' + (r.me ? ' me' : '')}>
            <span className="t-bold" style={{ width: 32, textAlign: 'right' }}>{i + 1}</span>
            <span className="grow">{r.name}</span>
            <span className="t-bold t-nowrap">{val(r)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
