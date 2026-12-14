// 画面の操作（押したときの動き）。状態の読み書きだけで、React には依存しない。
// get で今の状態を読み、set で一部を書きかえる。ほかの枠組みでも get/set を渡せば動く。
import type { AppState, NavKey, View } from '../types';
import { readCatalog } from '../supabase/content';
import { POINT_NAME } from '../logic/constants';
import { fmt, nowLabel } from '../logic/format';
import { decorate } from '../logic/missions';
import { initialState, SIDE_MIN_KEY } from './initialState';
import { PointsApiError, type createSupabasePointsApi, type PointAward } from '../supabase/points-api';
import { supabase } from '../supabase/client';
import { kittenBus } from '../logic/kitten';

type Get = () => AppState;
type Set = (patch: Partial<AppState>) => void;
type Backend = ReturnType<typeof createSupabasePointsApi>;
interface Account {
  id: string;
  email: string;
  verified: boolean;
  name: string;
  avatar: string;
}

function historyItem(award: PointAward) {
  return {
    t: nowLabel(new Date(award.awardedAt)),
    title: award.title ?? (award.missionId.startsWith('help_') ? '手伝いへのお礼' : 'ミッション達成'),
    pt: fmt(award.points),
  };
}

export function createActions(get: Get, set: Set, isWide: () => boolean, backend: Backend | null = null) {
  let pointsRequest = 0;
  let catalogRequest = 0;

  async function refreshCatalog() {
    const request = ++catalogRequest;
    if (!get().catalog.length) set({ catalogStatus: 'loading' });
    try {
      const catalog = await readCatalog();
      if (request === catalogRequest) set({ catalog, catalogStatus: 'ready' });
    } catch {
      if (request === catalogRequest) set({ catalog: [], catalogStatus: 'error' });
    }
  }

  async function refreshNotices() {
    if (!supabase) return;
    const { data, error } = await supabase.from('notices').select('id,title,body,created_at').order('created_at', { ascending: false }).order('id', { ascending: false }).limit(100);
    if (error || !data) { set({ noticesStatus: 'error' }); return; }
    set({ notices: data.map((n) => ({ id: n.id, title: n.title, body: n.body, createdAt: n.created_at })), noticesStatus: 'ready' });
  }

  async function postNotice() {
    if (!supabase) return;
    const { noticeTitle, noticeBody, noticePending } = get();
    if (!noticeTitle.trim() || noticePending) return;
    set({ noticePending: true });
    try {
      const { error } = await supabase.rpc('admin_publish_notice', { p_title: noticeTitle.trim(), p_body: noticeBody });
      if (error) throw error;
      set({ noticeTitle: '', noticeBody: '', toast: 'お知らせを公開しました' });
      await refreshNotices().catch(() => set({ noticesStatus: 'error' }));
    } catch { set({ toast: 'お知らせを公開できませんでした。もう一度お試しください。' }); }
    finally { set({ noticePending: false }); }
  }

  async function refreshPoints() {
    const { accountId, logged } = get();
    if (!backend || !accountId || !logged) return;
    const request = ++pointsRequest;
    set({ pointsStatus: 'loading' });
    try {
      const summary = await backend.getPoints(accountId);
      if (get().accountId !== accountId || request !== pointsRequest) return;
      set({
        pt: summary.balance, pointsStatus: 'ready',
        count: Object.fromEntries(summary.awards.map((award) => [award.missionId, 1])),
        history: summary.awards.map(historyItem),
      });
    } catch {
      if (get().accountId === accountId && request === pointsRequest) set({ pointsStatus: 'error' });
    }
  }

  async function submitCode(id: string) {
    const { accountId, logged, code, codePending } = get();
    const flow = view(id)?.flow;
    if (!backend || !accountId || !logged || codePending || !view(id)?.needCode) return;
    if (flow !== 'link' && !code.trim()) return;   // リンクを開くときだけ、入力が無くてよい
    set({ codePending: true, codeError: '' });
    try {
      // コードは全角で打っても通るように半角にそろえる（管理画面のコード欄と同じ）
      const result = flow === 'code' ? await backend.claimCode(accountId, id, code.normalize('NFKC')) : await backend.claimMission(id, flow === 'link' ? '' : code);
      const st = get();
      if (st.accountId !== accountId || !st.logged) return;
      // 初回取得中や別端末での達成後は、この1件だけでは称号の判定に必要な履歴が揃わない。
      const expectedBalance = st.pt + (st.count[id] ? 0 : result.points);
      const needsRefresh = st.pointsStatus !== 'ready' || result.balance !== expectedBalance;
      pointsRequest += 1;
      if (result.awardedNow) kittenBus.launch(result.balance - st.pt);   // 子猫が箱に届いたところで数が増える
      set({
        pt: result.balance, pointsStatus: 'ready',
        count: { ...st.count, [id]: 1 },
        stage: { ...st.stage, [id]: '' },
        history: st.count[id] ? st.history : [historyItem({ ...result, missionId: id, title: view(id)?.title }), ...st.history],
        code: '',
        toast: result.awardedNow ? '+' + fmt(result.points) + POINT_NAME : 'このミッションのポイントは受け取り済みです',
      });
      if (needsRefresh) void refreshPoints();
    } catch (error) {
      if (get().accountId !== accountId || !get().logged) return;
      const reason = error instanceof PointsApiError ? error.message : '';
      if (reason === 'mission_already_awarded') {
        set({ code: '', toast: 'このミッションのポイントは受け取り済みです' });
        void refreshPoints();
      } else {
        set({ codeError: reason === 'too_many_attempts'
          ? 'コードの入力回数が上限に達しました。時間をおいて再度お試しください。'
          : reason === 'invalid_event_code'
          ? 'コードが正しいか、有効期限内かを確認してください。'
          : reason === 'invalid_url'
          ? 'https:// で始まるURLを、500字以内で貼ってください。'
          : reason === 'invalid_text'
          ? 'ご意見は1〜1000字で書いてください。'
          : flow === 'code' ? 'ポイントの付与を確認できませんでした。同じコードをもう一度送信できます。'
          : 'ポイントの付与を確認できませんでした。もう一度お試しください。' });
      }
    } finally {
      if (get().accountId === accountId) set({ codePending: false });
    }
  }
  function view(id: string) {
    const st = get();
    const mission = st.catalog.find((item) => item.id === id && (!item.archived || st.count[id]));
    return mission && decorate(mission, st);
  }

  function openMission(id: string) {
    const st = get();
    const seen = { ...st.seen, [id]: true };
    const back = st.view === 'detail' ? st.back : st.view;
    set({ view: isWide() ? 'missions' : 'detail', back, sel: id, seen, drawer: false,
      ...(st.sel !== id ? { codeError: '', code: '' } : {}) });
  }

  function challenge(id: string) {
    const st = get();
    const mission = view(id);
    if (!mission || !mission.showChallenge) return;
    if (!st.logged) {
      set({ view: 'login', after: st.view === 'detail' ? 'missions' : st.view, pendingId: id, drawer: false });
      return;
    }
    if (mission.flow !== 'help') set({ stage: { ...st.stage, [id]: 'started' } });
    openMission(id);
  }

  const go = (v: View) => set({ view: v, drawer: false, toast: '' });

  function syncAccount(account: Account | null) {
    const st = get();
    if (!backend) return;
    if (!account) {
      if (!st.accountId) { set({ authReady: true }); return; }
      pointsRequest += 1;
      set({
        ...initialState(), authReady: true, catalog: st.catalog, catalogStatus: st.catalogStatus,
        notices: st.notices, noticesStatus: st.noticesStatus,
        view: st.logged ? 'home' : st.view, after: st.after, pendingId: st.pendingId,
        toast: st.logged ? 'ログアウトしました' : '',
      });
      return;
    }
    const changed = st.accountId !== account.id;
    if (changed || (st.logged && !account.verified)) {
      pointsRequest += 1;
      if (changed) set({ admin: false, adminTab: 'overview', memberId: null });   // 別の人に替わったら管理者の表示を戻す
      set({ pt: 0, history: [], count: {}, stage: {}, pointsStatus: 'loading', code: '', codeError: '', codePending: false });
    }
    set({
      ...(changed ? { helpNotifications: [], helpNotificationsStatus: 'loading' as const } : {}),
      accountId: account.id, accountEmail: account.email, authReady: true,
      name: account.name, avatar: account.avatar, logged: account.verified,
    });
    if (account.verified && (changed || !st.logged)) {
      if (st.view === 'login') {
        const pendingMission = st.pendingId;
        if (pendingMission) {
          set({ view: 'missions', pendingId: null });
          openMission(pendingMission);
        } else go(st.after === 'login' ? 'home' : st.after);
      }
      void refreshPoints();
    }
  }

  return {
    set,
    get,
    refreshCatalog,
    openMember: (id: string | null) => set({ memberId: id }),
    /** 別のタブ（お礼の承認など）から、参加者のまとめを開く */
    openMemberFrom: (id: string) => set({ adminTab: 'people', memberId: id }),
    go,
    openMission,
    challenge,
    finish: submitCode,
    syncAccount,
    refreshPoints,
    refreshNotices,
    navPick: (k: NavKey) => set({ view: k, toast: '', drawer: false, sel: k === 'missions' ? null : get().sel }),
    goLogin: () => set({ view: 'login', after: get().view === 'login' ? 'home' : get().view, pendingId: null, drawer: false }),
    loginBack: () => { const a = get().after; set({ view: a && a !== 'login' ? a : 'home', pendingId: null }); },
    logout: () => backend?.signOut().catch(() => set({ toast: 'ログアウトできませんでした。もう一度お試しください。' })),
    drawerLogin: () => set({ view: 'login', after: get().view, drawer: false }),
    toast: (t: string) => set({ drawer: false, toast: t }),
    toggleDrawer: () => set({ drawer: !get().drawer }),
    closeDrawer: () => set({ drawer: false }),
    goNotices: () => set({ view: 'notices', drawer: false }),
    goBack: () => set({ view: get().back || 'missions', sel: null }),
    closeDetail: () => set({ view: 'missions', sel: null }),
    setDark: (dark: boolean) => {
      try { localStorage.setItem('tobira.dark', dark ? '1' : '0'); } catch { /* 設定はこの画面内で反映する */ }
      set({ dark });
    },
    toggleSide: () => {
      const v = !get().sideMin;
      try { localStorage.setItem(SIDE_MIN_KEY, v ? '1' : '0'); } catch { /* 残せなくても続ける */ }
      set({ sideMin: v });
    },
    postNotice,
  };
}

export type Actions = ReturnType<typeof createActions>;
