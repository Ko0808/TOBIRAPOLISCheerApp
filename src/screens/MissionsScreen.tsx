// ミッション一覧（「ミッション」と「デイリー」のタブ）。PC では右に詳細が並ぶ。
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { TILE_DEFS } from '../logic/constants';
import type { Filter, SortKey } from '../types';
import { Icon } from '../components/Icon';
import { MissionRow } from '../components/MissionRow';
import { DataStatus } from '../components/DataStatus';
import { MissionDetail } from './MissionDetail';

type StatusFilter = 'all' | 'not-done' | 'started' | 'done';

function ListMenu<T extends string>({ label, icon, value, options, onPick }: { label: string; icon: string; value: T; options: { value: T; label: string }[]; onPick: (value: T) => void }) {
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
      <summary className={value !== options[0].value ? 'list-menu-active' : undefined} aria-label={`${label}（${options.find((option) => option.value === value)?.label}）`} title={label}><img src={`${import.meta.env.BASE_URL}icons/${icon}`} alt="" /></summary>
      <div className="admin-mission-sort-menu" role="group" aria-label={label}>
        {options.map((option) => <button key={option.value} type="button" aria-pressed={value === option.value} onClick={() => { onPick(option.value); if (menu.current) { menu.current.open = false; menu.current.querySelector('summary')?.focus(); } }}>{option.label}</button>)}
      </div>
    </details>
  );
}

function GenreTiles() {
  const { st, act, missions } = useApp();
  // マウスでも横にドラッグして動かせるようにする（試作と同じ）
  const drag = useRef<{ x: number; sl: number; moved: boolean } | null>(null);
  const moved = useRef(false);
  // マウスのホイール（中ボタンのころころ）で左右に動かす。
  // React の onWheel は止められない（passive）ので、直に addEventListener する。
  // 端まで行ったら止めずに、ページの縦のスクロールへ渡す。
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (d === 0 || el.scrollWidth <= el.clientWidth) return;
      const atStart = el.scrollLeft <= 0;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
      if ((d < 0 && atStart) || (d > 0 && atEnd)) return;
      e.preventDefault();
      const step = e.deltaMode === 1 ? d * 40 : d; // 行で来たときは px に直す
      el.scrollBy({ left: step, behavior: 'auto' });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);
  return (
    <div
      ref={box}
      className="tiles"
      role="radiogroup"
      aria-label="ジャンル（ホイール、横へのドラッグ、スワイプで動かせます）"
      style={{ cursor: 'grab', userSelect: 'none' }}
      onPointerDown={(e) => { if (e.pointerType === 'touch') return; drag.current = { x: e.clientX, sl: e.currentTarget.scrollLeft, moved: false }; moved.current = false; }}
      onPointerMove={(e) => {
        const d = drag.current; if (!d) return;
        const dx = e.clientX - d.x;
        if (Math.abs(dx) > 5) moved.current = true;
        e.currentTarget.scrollLeft = d.sl - dx;
      }}
      onPointerUp={() => { drag.current = null; setTimeout(() => { moved.current = false; }, 0); }}
      onPointerLeave={() => { drag.current = null; }}
    >
      {TILE_DEFS.filter((tile) => tile.key === 'all' || missions.some((m) => m.cat === tile.key)).map((t) => {
        const on = st.filter === t.key;
        return (
          <button key={t.key} type="button" role="radio" aria-checked={on} className="tile" onClick={() => { if (!moved.current) act.set({ filter: t.key as Filter }); }}>
            <Icon name={t.icon} size={28} color={on ? 'var(--c-accent-text)' : 'var(--c-icon)'} />
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function MissionsScreen() {
  const { st, act, wide, list, byId, counts } = useApp();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const main = statusFilter === 'done' ? [] : statusFilter === 'started' ? list.main.filter((m) => m.isStarted) : list.main;
  const done = statusFilter === 'all' || statusFilter === 'done' ? list.done : [];
  const showList = wide || st.view === 'missions';
  const sel = st.sel ? byId[st.sel] : null;
  const showDetail = wide ? st.view === 'missions' && !!sel : st.view === 'detail';
  const sort = st.sort === 'popular' && !counts.data ? 'recommend' : st.sort;
  const row = (id: string) => ({ onOpen: () => act.openMission(id), onChallenge: () => act.challenge(id) });

  return (
    <div className="missions-row">
      {showList && (
        <div className="stack g14" style={{ flex: '1 1 0', minWidth: 0 }}>
          <DataStatus status={st.catalogStatus} label="ミッション" retry={act.refreshCatalog} />
          {st.catalogStatus === 'ready' && (
            <div className="stack g12">
              <GenreTiles />
              <div className="row g8">
                <span className="t-md t-sub" role="status">{main.length + done.length}件</span>
                <div className="push row">
                  <ListMenu<StatusFilter> label="ミッションの状態で絞り込む" icon="filter_list_24dp_1F1F1F_FILL0_wght400_GRAD0_opsz24.svg" value={statusFilter} onPick={setStatusFilter} options={[{ value: 'all', label: 'すべて' }, { value: 'not-done', label: '未達成' }, { value: 'started', label: 'チャレンジ中' }, { value: 'done', label: '達成済み' }]} />
                  <ListMenu<SortKey> label="ミッションを並べ替える" icon="sort_24dp_1F1F1F_FILL0_wght400_GRAD0_opsz24.svg" value={sort} onPick={(sort) => act.set({ sort })} options={[{ value: 'recommend', label: 'おすすめ順' }, { value: 'pt', label: 'ポイントの高い順' }, ...(counts.data ? [{ value: 'popular' as const, label: '人気順' }] : []), { value: 'new', label: '新しい順' }]} />
                </div>
              </div>
              {main.length + done.length === 0 && <p className="t-md t-sub">条件に合うミッションはありません。</p>}
              <div className="grid-1 grid-list">
                {main.map((m) => <MissionRow key={m.id} m={m} {...row(m.id)} />)}
              </div>
              {done.length > 0 && (
                <>
                  <div className="row g12" style={{ marginTop: 8 }}>
                    <span className="t-md t-bold t-sub t-nowrap">達成済み {done.length}</span>
                    <div className="grow" style={{ height: 1, background: 'var(--c-strong)' }} />
                  </div>
                  <div className="grid-1 grid-list">
                    {done.map((m) => <MissionRow key={m.id} m={m} {...row(m.id)} />)}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
      {/* 説明は選んだときだけ右に出す。選んでいないときは場所を取らず、一覧が横いっぱいに広がる */}
      {showDetail && sel && <MissionDetail m={sel} />}
      {!showList && !sel && <div className="stack g8"><DataStatus status={st.catalogStatus} label="ミッション" retry={act.refreshCatalog} />
        {st.catalogStatus === 'ready' && <p>このミッションは公開を終了しました。</p>}
        <button type="button" className="btn btn-outline" onClick={() => act.navPick('missions')}>ミッション一覧</button>
      </div>}
    </div>
  );
}
