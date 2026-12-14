// React での状態の置き場。中身の計算は logic/ と state/actions.ts にあり、ここはつなぐだけ。
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppState, MissionView } from '../types';
import { readTitles } from '../supabase/content';
import { useLiveData } from '../hooks/useLiveData';
import { useAchievementCounts } from '../hooks/useAchievementCounts';
import { decorate, listMissions } from '../logic/missions';
import { rewardLines, titleList } from '../logic/ranking';
import { isWideNow, useIsWide } from '../hooks/useIsWide';
import { createActions, type Actions } from './actions';
import { initialState } from './initialState';
import { oauthCallbackError, supabase } from '../supabase/client';
import { createSupabasePointsApi } from '../supabase/points-api';
import { adminApi } from '../supabase/admin';
import { readEntryRef } from '../logic/entryRef';

interface AppCtx {
  st: AppState;
  act: Actions;
  wide: boolean;
  missions: MissionView[];
  byId: Record<string, MissionView>;
  list: ReturnType<typeof listMissions>;
  counts: ReturnType<typeof useAchievementCounts>;
  titles: ReturnType<typeof titleList>;
  titlesStatus: 'loading' | 'ready' | 'error';
  reloadTitles: () => void;
  reward: ReturnType<typeof rewardLines>;
  oauthError: string | null;
  clearOauthError: () => void;
}

const Ctx = createContext<AppCtx | null>(null);
const backend = supabase ? createSupabasePointsApi(supabase) : null;
let startSession: Promise<void> | null = null;

function startSupabaseSession() {
  if (!supabase) return Promise.resolve();
  const client = supabase;
  if (!startSession) startSession = (async () => {
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    const returningFromGoogle = sessionStorage.getItem('tobira.oauthPending') === '1';
    if (returningFromGoogle && data.session && !data.session.user.is_anonymous) {
      const refreshed = await client.auth.refreshSession();
      if (refreshed.error) throw refreshed.error;
    }
    sessionStorage.removeItem('tobira.oauthPending');
    if (!data.session) {
      const result = await client.auth.signInAnonymously();
      if (result.error) throw result.error;
    }
    if (!returningFromGoogle) {
      const result = await client.rpc('record_visit', { p_ref: readEntryRef().ref });
      if (result.error) throw result.error;
    }
  })();
  return startSession;
}

export function AppProvider({ children }: { children: ReactNode }) {
  // 操作は「最新の状態」を読む。書いた直後に読む操作もあるので、box の中身も同時に進める。
  const [box] = useState(() => {
    const state = initialState();
    if (supabase && oauthCallbackError) {
      state.view = 'login';
      state.pendingId = sessionStorage.getItem('tobira.pendingMission');
    }
    return { st: state };
  });
  const [st, setSt] = useState<AppState>(box.st);
  const [oauthError, setOauthError] = useState(oauthCallbackError);
  const wide = useIsWide();
  const [act] = useState(() => createActions(
    () => box.st,
    (patch) => { box.st = { ...box.st, ...patch }; setSt(box.st); },
    isWideNow,
    backend,
  ));

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    void act.refreshCatalog();
    void act.refreshNotices().catch(() => act.set({ noticesStatus: 'error' }));
    let alive = true;
    let authRevision = 0;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      const revision = ++authRevision;
      const user = session?.user;
      if (!user || user.is_anonymous) { act.syncAccount(null); return; }
      const pendingId = sessionStorage.getItem('tobira.pendingMission');
      if (pendingId) { act.set({ pendingId, view: 'login' }); sessionStorage.removeItem('tobira.pendingMission'); }
      const displayName = typeof user.user_metadata.display_name === 'string' ? user.user_metadata.display_name.trim() : '';
      // Run Supabase queries after the authentication callback has returned.
      setTimeout(() => {
        if (!alive || revision !== authRevision) return;
        act.syncAccount({ id: user.id, name: displayName || user.user_metadata.full_name || user.user_metadata.name || '応援メンバー',
          email: user.email || '', verified: true, avatar: user.user_metadata.avatar_url || '' });
        void adminApi?.isAdmin().then((ok) => {
          if (alive && revision === authRevision && act.get().accountId === user.id) act.set({ admin: ok });
        });
      }, 0);
    });
    void startSupabaseSession().catch(() => act.toast('接続できませんでした。時間をおいて再読み込みしてください。'));
    return () => { alive = false; subscription.unsubscribe(); };
  }, [act]);

  useEffect(() => {
    if (!supabase || !st.logged || !st.accountId) { act.set({ helpNotifications: [], helpNotificationsStatus: 'ready' }); return; }
    let alive = true;
    act.set({ helpNotifications: [], helpNotificationsStatus: 'loading' });
    void supabase.rpc('my_help_notifications').then(({ data, error }) => {
      if (!alive) return;
      if (error || !Array.isArray(data)) { act.set({ helpNotificationsStatus: 'error' }); return; }
      act.set({ helpNotifications: data.map((n) => ({ id: n.id, thanks: n.thanks, points: n.points, approvedAt: n.approved_at })), helpNotificationsStatus: 'ready' });
    }, () => { if (alive) act.set({ helpNotificationsStatus: 'error' }); });
    return () => { alive = false; };
  }, [act, st.logged, st.accountId]);

  // ダークモードは :root の data-theme で切りかえる（色は theme/tokens.css）
  useEffect(() => { document.documentElement.dataset.theme = st.dark ? 'dark' : 'light'; }, [st.dark]);

  const counts = useAchievementCounts(st.history.length);
  const rules = useLiveData(readTitles);
  const value = useMemo(() => {
    const missions = st.catalog
      .filter((mission) => !mission.archived || st.count[mission.id])
      .map((mission) => decorate(mission, st, counts.data ? counts.data.byMission[mission.id] ?? 0 : null));
    const byId = Object.fromEntries(missions.map((mission) => [mission.id, mission]));
    const titles = titleList(st, st.catalog, rules.data ?? []);
    return { st, act, wide, missions, byId, list: listMissions(missions, counts.data ? st : { ...st, sort: st.sort === 'popular' ? 'recommend' : st.sort }), counts, titles, titlesStatus: rules.status,
      reloadTitles: rules.reload, reward: rewardLines(st.pt, rules.data ?? []),
      oauthError, clearOauthError: () => setOauthError(null) };
  }, [st, act, wide, counts, rules, oauthError]);

  if (!supabase) return <main className="panel pad">接続設定を確認してください。</main>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useApp(): AppCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppProvider の外で useApp が呼ばれた');
  return v;
}
