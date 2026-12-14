import { useApp } from '../state/AppContext';
import { Bar } from '../components/parts';
import { Icon } from '../components/Icon';
import { DataStatus } from '../components/DataStatus';

export function RewardsScreen() {
  const { st, act, titles, titlesStatus, reloadTitles } = useApp();
  return <div className="stack g14 w-760">
    <DataStatus status={titlesStatus} label="称号" retry={reloadTitles} />
    <DataStatus status={st.catalogStatus} label="ミッション" retry={act.refreshCatalog} />
    {st.logged && <DataStatus status={st.pointsStatus} label="達成履歴" retry={act.refreshPoints} />}
    {titlesStatus === 'ready' && st.catalogStatus === 'ready' && (!st.logged || st.pointsStatus === 'ready') &&
      <div className="title-grid">
        {titles.list.map((title) => <article key={title.id} className={'card title-card' + (title.got ? ' got' : '')}>
          <span className="title-badge" aria-hidden="true"><Icon name="shield" size={22} /></span>
          <span className="grow stack g2">
            <strong>{title.name}</strong><span className="t-sm t-sub">{title.how}</span>
            {st.logged && !title.got && <Bar w={title.w} />}
          </span>
          <span className={'t-sm t-bold t-nowrap ' + (title.got ? 't-ok' : 't-sub')}>{st.logged ? title.progText : 'ログインで記録'}</span>
        </article>)}
      </div>}
  </div>;
}
