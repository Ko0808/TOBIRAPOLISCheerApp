// ミッション一覧（「ミッション」と「デイリー」のタブ）。PC では右に詳細が並ぶ。
import { useEffect, useRef } from 'react';
import { useApp } from '../state/AppContext';
import { TILE_DEFS } from '../logic/constants';
import type { Filter, SortKey } from '../types';
import { Icon } from '../components/Icon';
import { MissionRow } from '../components/MissionRow';
import { Tabs } from '../components/parts';
import { MissionDetail } from './MissionDetail';

function GenreTiles() {
  const { st, act } = useApp();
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
      {TILE_DEFS.map((t) => {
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
  const { st, act, wide, list, byId } = useApp();
  const showList = wide || st.view === 'missions';
  const sel = st.sel ? byId[st.sel] : null;
  const showDetail = wide ? st.view === 'missions' && !!sel : st.view === 'detail';
  const row = (id: string) => ({ onOpen: () => act.openMission(id), onChallenge: () => act.challenge(id) });

  return (
    <div className="missions-row">
      {showList && (
        <div className="stack g14" style={{ flex: '1 1 0', minWidth: 0 }}>
          <Tabs label="ミッションの種類" value={st.mtab} onPick={act.pickMissionTab} tabs={[{ key: 'main', label: 'ミッション' }, { key: 'daily', label: 'デイリー' }]} />
          {st.mtab === 'daily' && (
            <div className="stack g10">
              <div className="t-md t-sub">毎日0時に回数が戻ります　今日 {list.dailyDone} / {list.dailyMax} 回</div>
              <div className="grid-1 grid-list">
                {list.daily.map((m) => <MissionRow key={m.id} m={m} {...row(m.id)} />)}
              </div>
            </div>
          )}
          {st.mtab === 'main' && (
            <div className="stack g12">
              <GenreTiles />
              <div className="row g8">
                <span className="t-md t-sub">{list.main.length + list.done.length}件</span>
                <label htmlFor="sort" className="push t-md t-sub">並べ替え</label>
                <select id="sort" className="select select-pill" value={st.sort} onChange={(e) => act.set({ sort: e.target.value as SortKey })}>
                  <option value="recommend">おすすめ順</option>
                  <option value="pt">ポイントの高い順</option>
                  <option value="popular">人気順</option>
                  <option value="new">新しい順</option>
                </select>
              </div>
              <div className="grid-1 grid-list">
                {list.main.map((m) => <MissionRow key={m.id} m={m} {...row(m.id)} />)}
              </div>
              {list.done.length > 0 && (
                <>
                  <div className="row g12" style={{ marginTop: 8 }}>
                    <span className="t-md t-bold t-sub t-nowrap">達成済み {list.done.length}</span>
                    <div className="grow" style={{ height: 1, background: 'var(--c-strong)' }} />
                  </div>
                  <div className="grid-1 grid-list">
                    {list.done.map((m) => <MissionRow key={m.id} m={m} {...row(m.id)} />)}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
      {/* 説明は選んだときだけ右に出す。選んでいないときは場所を取らず、一覧が横いっぱいに広がる */}
      {showDetail && sel && <MissionDetail m={sel} />}
    </div>
  );
}
