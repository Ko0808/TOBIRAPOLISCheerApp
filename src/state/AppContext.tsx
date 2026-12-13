// React での状態の置き場。中身の計算は logic/ と state/actions.ts にあり、ここはつなぐだけ。
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppState, MissionView } from '../types';
import { mockMissions } from '../data';
import { decorate, listMissions, startProgress } from '../logic/missions';
import { rewardLines } from '../logic/ranking';
import { isWideNow, useIsWide } from '../hooks/useIsWide';
import { createActions, type Actions } from './actions';
import { initialState } from './initialState';
import { getIdTokenResult, onIdTokenChanged, signOut } from 'firebase/auth';
import { firebaseAuth } from '../firebase/client';
import { createPointsApi } from '../firebase/points-api';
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
  start: ReturnType<typeof startProgress>;
  reward: ReturnType<typeof rewardLines>;
  oauthError: string | null;
  clearOauthError: () => void;
}

const Ctx = createContext<AppCtx | null>(null);
const auth = supabase ? null : firebaseAuth;
const backend = supabase ? createSupabasePointsApi(supabase) : auth && { ...createPointsApi(auth), signOut: () => signOut(auth) };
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
    const state = initialState(!!backend);
    if (supabase && oauthCallbackError) {
      state.view = 'login';
      const pendingId = sessionStorage.getItem('tobira.pendingMission');
      state.pendingId = mockMissions.some((mission) => mission.id === pendingId) ? pendingId : null;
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
    if (!auth) return;
    let revision = 0;
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      const received = ++revision;
      if (!user) { act.syncAccount(null); return; }
      try {
        const token = await getIdTokenResult(user);
        if (received !== revision) return;
        act.syncAccount({
          id: user.uid, name: user.displayName || '応援メンバー', email: user.email || '',
          verified: token.claims.email_verified === true, avatar: user.photoURL || '',
          via: token.signInProvider === 'google.com' ? 'Google' : 'メール',
        });
      } catch {
        if (received !== revision) return;
        act.syncAccount(null);
        act.toast('ログイン状態を確認できませんでした。もう一度ログインしてください。');
      }
    });
    return () => { revision += 1; unsubscribe(); };
  }, [act]);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    void act.refreshNotices().catch(() => act.set({ noticesStatus: 'error' }));
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (!user || user.is_anonymous) { act.syncAccount(null); return; }
      const pendingId = sessionStorage.getItem('tobira.pendingMission');
      if (pendingId) { act.set({ pendingId, view: 'login' }); sessionStorage.removeItem('tobira.pendingMission'); }
      const displayName = typeof user.user_metadata.display_name === 'string' ? user.user_metadata.display_name.trim() : '';
      act.syncAccount({ id: user.id, name: displayName || user.user_metadata.full_name || user.user_metadata.name || '応援メンバー', email: user.email || '',
        verified: true, avatar: user.user_metadata.avatar_url || '', via: 'Google' });
      // 管理者名簿に載っている人だけ「管理」タブを出す（is_admin が無い・失敗したときは出さない）
      const uid = user.id;
      void adminApi?.isAdmin().then((ok) => { if (ok && act.get().accountId === uid) act.set({ admin: true }); });
    });
    void startSupabaseSession().catch(() => act.toast('接続できませんでした。時間をおいて再読み込みしてください。'));
    return () => subscription.unsubscribe();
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

  const value = useMemo<AppCtx>(() => {
    const start = startProgress(mockMissions, st);
    const missions = mockMissions.map((m) => decorate(m, st, start.clear));
    const byId: Record<string, MissionView> = {};
    missions.forEach((m) => { byId[m.id] = m; });
    return { st, act, wide, missions, byId, list: listMissions(missions, st), start, reward: rewardLines(st.pt),
      oauthError, clearOauthError: () => setOauthError(null) };
  }, [st, act, wide, oauthError]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useApp(): AppCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppProvider の外で useApp が呼ばれた');
  return v;
}
