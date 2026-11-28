// React での状態の置き場。中身の計算は logic/ と state/actions.ts にあり、ここはつなぐだけ。
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppState, MissionView } from '../types';
import { mockMissions } from '../data';
import { decorate, listMissions, startProgress } from '../logic/missions';
import { rewardLines } from '../logic/ranking';
import { isWideNow, useIsWide } from '../hooks/useIsWide';
import { createActions, type Actions } from './actions';
import { initialState } from './initialState';

interface AppCtx {
  st: AppState;
  act: Actions;
  wide: boolean;
  missions: MissionView[];
  byId: Record<string, MissionView>;
  list: ReturnType<typeof listMissions>;
  start: ReturnType<typeof startProgress>;
  reward: ReturnType<typeof rewardLines>;
}

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  // 操作は「最新の状態」を読む。書いた直後に読む操作もあるので、box の中身も同時に進める。
  const [box] = useState(() => ({ st: initialState() }));
  const [st, setSt] = useState<AppState>(box.st);
  const wide = useIsWide();
  const [act] = useState(() => createActions(
    () => box.st,
    (patch) => { box.st = { ...box.st, ...patch }; setSt(box.st); },
    isWideNow,
  ));

  // ダークモードは :root の data-theme で切りかえる（色は theme/tokens.css）
  useEffect(() => { document.documentElement.dataset.theme = st.dark ? 'dark' : 'light'; }, [st.dark]);

  const value = useMemo<AppCtx>(() => {
    const start = startProgress(mockMissions, st);
    const missions = mockMissions.map((m) => decorate(m, st, start.clear));
    const byId: Record<string, MissionView> = {};
    missions.forEach((m) => { byId[m.id] = m; });
    return { st, act, wide, missions, byId, list: listMissions(missions, st), start, reward: rewardLines(st.pt) };
  }, [st, act, wide]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useApp(): AppCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppProvider の外で useApp が呼ばれた');
  return v;
}
