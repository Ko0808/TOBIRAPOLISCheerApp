// 画面の操作（押したときの動き）。状態の読み書きだけで、React には依存しない。
// get で今の状態を読み、set で一部を書きかえる。ほかの枠組みでも get/set を渡せば動く。
import type { AppState, LoginVia, Mission, NavKey, View } from '../types';
import { mockEvents, mockMissions } from '../data';
import type { MockEvent } from '../data';
import { POINT_NAME } from '../logic/constants';
import { fmt, nowLabel } from '../logic/format';
import { decorate, startProgress } from '../logic/missions';
import { initialState, SIDE_MIN_KEY } from './initialState';
import { PointsApiError, type createPointsApi, type PointAward } from '../firebase/points-api';
import { supabase } from '../supabase/client';
import { kittenBus } from '../logic/kitten';

type Get = () => AppState;
type Set = (patch: Partial<AppState>) => void;
type Backend = ReturnType<typeof createPointsApi> & { signOut: () => Promise<void> };
interface Account {
  id: string;
  email: string;
  verified: boolean;
  via: 'Google' | 'メール';
  name: string;
  avatar: string;
}

const byId = (id: string): Mission => {
  const m = mockMissions.find((x) => x.id === id);
  if (!m) throw new Error('ミッションが見つからない: ' + id);
  return m;
};

function openExternal(url: string) {
  try { window.open(url, '_blank', 'noopener'); } catch { /* 開けなくても続ける */ }
}

function historyItem(award: PointAward) {
  return {
    t: nowLabel(new Date(award.awardedAt)),
    title: mockMissions.find((m) => m.id === award.missionId)?.title ?? 'ミッション達成',
    pt: fmt(award.points),
  };
}

export function createActions(get: Get, set: Set, isWide: () => boolean, backend: Backend | null = null) {
  let pointsRequest = 0;

  async function refreshNotices() {
    if (!supabase) return;
    const { data, error } = await supabase.from('notices').select('id,title,body,created_at').order('created_at', { ascending: false }).order('id', { ascending: false }).limit(100);
    if (error || !data) { set({ noticesStatus: 'error' }); return; }
    set({ notices: data.map((n) => ({ id: n.id, title: n.title, body: n.body, createdAt: n.created_at })), noticesStatus: 'ready' });
  }

  async function postNotice() {
    if (!supabase) { set({ extraNotice: true, readAll: false, toast: 'お知らせを出しました（デモ）' }); return; }
    const { noticeTitle, noticeBody, noticePending } = get();
    if (!noticeTitle.trim() || noticePending) return;
    set({ noticePending: true });
    try {
      const { error } = await supabase.rpc('admin_publish_notice', { p_title: noticeTitle.trim(), p_body: noticeBody });
      if (error) throw error;
      set({ readAll: false, toast: 'お知らせを公開しました' });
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
    if (!backend || !accountId || !logged || codePending || !code.trim() || !view(id).needCode) return;
    set({ codePending: true, codeError: '' });
    try {
      const result = await backend.claimCode(accountId, id, code);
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
        history: st.count[id] ? st.history : [historyItem({ ...result, missionId: id }), ...st.history],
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
          : 'ポイントの付与を確認できませんでした。同じコードをもう一度送信できます。' });
      }
    } finally {
      if (get().accountId === accountId) set({ codePending: false });
    }
  }
  function gain(m: Mission, times: number, label?: string): Partial<AppState> {
    const st = get();
    const count = { ...st.count, [m.id]: (st.count[m.id] || 0) + times };
    const stage = { ...st.stage, [m.id]: '' };
    const g = m.pt * times;
    kittenBus.launch(g);   // 達成1回につき子猫を1匹。箱に届いたところで数が増える
    const history = [{ t: nowLabel(), title: label || m.title, pt: fmt(g) }, ...st.history];
    return { count, stage, pt: st.pt + g, todayGain: st.todayGain + g, history, code: '', url: '', op: '', toast: '+' + fmt(g) + POINT_NAME + '　' + (label || m.title) };
  }

  function view(id: string) {
    const st = get();
    return decorate(byId(id), st, startProgress(mockMissions, st).clear);
  }

  function openMission(id: string) {
    const st = get();
    const m = byId(id);
    const seen = { ...st.seen, [id]: true };
    if (st.sel !== id) set({ codeError: '' });
    if (isWide()) set({ view: 'missions', mtab: m.cat === 'daily' ? 'daily' : 'main', sel: id, seen, drawer: false });
    else set({ view: 'detail', sel: id, back: st.view === 'detail' ? st.back : st.view, seen, drawer: false });
  }

  function markStarted(id: string) {
    return { ...get().stage, [id]: 'started' };
  }

  function challenge(id: string) {
    const st = get();
    const m = view(id);
    if (m.flow === 'unavailable') { set({ toast: 'このミッションは準備中です' }); return; }
    if (m.flow === 'help') { openMission(id); return; }
    if (!st.logged) { set({ view: 'login', after: st.view === 'detail' ? 'missions' : st.view, pendingId: id, drawer: false }); return; }
    if (m.flow === 'code') { set({ stage: markStarted(id) }); openMission(id); return; }
    if (m.needX) { openMission(id); return; }
    if (m.kind === 'tutorial') { set({ tut: 0 }); return; }
    if (m.kind === 'survey') { set({ survey: true }); return; }
    if (!m.url) { set({ stage: markStarted(id) }); openMission(id); return; }
    if (m.kind === 'link') { openExternal(m.url); set(gain(m, 1)); return; }
    if (st.confirmOn) { set({ confirmId: id, skipCheck: false }); return; }
    openExternal(m.url);
    set({ stage: markStarted(id) });
  }

  function finish(id: string) {
    const st = get();
    if (st.connected) { void submitCode(id); return; }
    const m = byId(id);
    // デモでも、管理画面でコードを出したミッションは、そのコードでだけ達成になる
    if (m.kind === 'code' && m.eventCode && st.code.normalize('NFKC').trim().toUpperCase() !== m.eventCode) {
      set({ codeError: 'コードが違います。管理画面で出したコードを入れてください。' });
      return;
    }
    if (m.kind === 'xcount') {
      const n = Math.min(m.step || 1, m.limit - (st.count[id] || 0));
      set(gain(m, n, m.short + '（' + n + '件）'));
    } else if (m.kind === 'buy') {
      const yen = parseFloat(st.yen) || 0;
      if (yen <= 0) { set({ toast: '払った額を入れてください' }); return; }
      const u = gain({ ...m, pt: Math.round(yen * (m.rate || 0) * 10) / 10 }, 1, 'Clusterで購入（' + yen.toLocaleString('ja-JP') + '円）');
      set({ ...u, order: '', yen: '' });
    } else if (m.kind === 'text') {
      set({ ...gain(m, 1), opCount: st.opCount + 1 });
    } else {
      set(gain(m, 1));
    }
  }

  const go = (v: View) => set({ view: v, drawer: false, toast: '' });

  function login(via: AppState['via'], admin = false) {
    const s = get();
    const u: Partial<AppState> = { logged: true, via, admin, drawer: false };
    if (s.pendingId) {
      if (isWide()) { u.view = 'missions'; u.sel = s.pendingId; u.mtab = byId(s.pendingId).cat === 'daily' ? 'daily' : 'main'; }
      else { u.view = 'detail'; u.sel = s.pendingId; u.back = 'missions'; }
      u.toast = 'ログインしました。続けてチャレンジできます';
    } else {
      u.view = s.after && s.after !== 'login' ? s.after : 'home';
      u.toast = admin ? '管理者としてログインしました（デモ）。メニューのマイページの下に「管理」が増えています' : 'ログインしました';
    }
    u.pendingId = null;
    set(u);
  }

  function syncAccount(account: Account | null) {
    const st = get();
    if (!backend) return;
    if (!account) {
      if (!st.accountId) { set({ authReady: true }); return; }
      pointsRequest += 1;
      set({
        ...initialState(true), authReady: true, dark: st.dark,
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
      accountId: account.id, accountEmail: account.email, authReady: true,
      name: account.name, avatar: account.avatar, via: account.via, logged: account.verified,
    });
    if (account.verified && (changed || !st.logged)) {
      if (st.view === 'login') login(account.via);
      void refreshPoints();
    }
  }

  return {
    set,
    get,
    // 管理画面のミッションとイベントの足し引き（デモ。この画面の中だけで、保存はしない）
    addMission: (m: Mission) => { mockMissions.push(m); set({ rev: get().rev + 1, toast: 'ミッション「' + m.title + '」を足しました（デモ、保存はしません）' }); },
    removeMission: (id: string) => {
      const i = mockMissions.findIndex((m) => m.id === id);
      if (i < 0) return;
      const [m] = mockMissions.splice(i, 1);
      const s = get();
      set({ rev: s.rev + 1, sel: s.sel === id ? null : s.sel, toast: 'ミッション「' + m.title + '」を消しました（デモ、保存はしません）' });
    },
    addEvent: (e: MockEvent) => { mockEvents.events.push(e); mockEvents.events.sort((a, b) => a.d - b.d); set({ rev: get().rev + 1, toast: 'イベント「' + e.title + '」を足しました（デモ、保存はしません）' }); },
    removeEvent: (idx: number) => {
      if (mockEvents.events.length <= 1) { set({ toast: '最後の1件は消せません（ホームの「次のイベント」に使うため）' }); return; }
      const [e] = mockEvents.events.splice(idx, 1);
      if (e) set({ rev: get().rev + 1, toast: 'イベント「' + e.title + '」を消しました（デモ、保存はしません）' });
    },
    /** デモ：ミッションにイベントのコードを付ける（この画面の中だけ。保存はしない） */
    setMissionCode: (id: string, code: string) => {
      const m = mockMissions.find((x) => x.id === id);
      if (m) { m.eventCode = code; set({ rev: get().rev + 1, toast: '「' + m.title + '」のコードを ' + code + ' にしました（デモ、保存はしません）' }); }
    },
    openMember: (id: string | null) => set({ memberId: id }),
    /** 別のタブ（お礼の承認など）から、参加者のまとめを開く */
    openMemberFrom: (id: string) => set({ adminTab: 'people', memberId: id }),
    go,
    openMission,
    challenge,
    finish,
    login: (via: LoginVia, admin = false) => { if (!backend) login(via, admin); },
    syncAccount,
    refreshPoints,
    refreshNotices,
    navPick: (k: NavKey) => set({ view: k, toast: '', drawer: false, sel: k === 'missions' ? null : get().sel }),
    goLogin: () => set({ view: 'login', after: get().view === 'login' ? 'home' : get().view, pendingId: null, drawer: false }),
    loginBack: () => { const a = get().after; set({ view: a && a !== 'login' ? a : 'home', pendingId: null }); },
    logout: () => {
      if (backend) {
        return backend.signOut().catch(() => set({ toast: 'ログアウトできませんでした。もう一度お試しください。' }));
      }
      set({ logged: false, admin: false, adminTab: 'overview', view: 'home', drawer: false, toast: 'ログアウトしました。ゲストで見ています' });
    },
    drawerLogin: () => set({ view: 'login', after: get().view, drawer: false }),
    toast: (t: string) => set({ drawer: false, toast: t }),
    toggleDrawer: () => set({ drawer: !get().drawer }),
    closeDrawer: () => set({ drawer: false }),
    toggleStartBar: () => set({ startMin: !get().startMin }),
    goStartList: () => set({ view: 'missions', mtab: 'main', filter: 'start', sel: null, drawer: false }),
    startNextGo: () => { const n = startProgress(mockMissions, get()).next; if (n) challenge(n.id); },
    goNotices: () => set({ view: 'notices', readAll: true, drawer: false }),
    goBack: () => set({ view: get().back || 'missions' }),
    closeDetail: () => set({ sel: null }),
    pickMissionTab: (t: 'main' | 'daily') => set({ mtab: t, view: 'missions', sel: null }),
    pickDay: (d: number) => set({ day: get().day === d ? 0 : d }),
    confirmCancel: () => set({ confirmId: null }),
    confirmGo: () => {
      const s = get();
      if (!s.confirmId) return;
      const u: Partial<AppState> = { confirmId: null, stage: { ...s.stage, [s.confirmId]: 'started' } };
      if (s.skipCheck) u.confirmOn = false;
      set(u);
    },
    tutNext: () => {
      const s = get();
      if (s.tut < 3) { set({ tut: s.tut + 1 }); return; }
      const u: Partial<AppState> = s.count.s_tut ? {} : gain(byId('s_tut'), 1);
      set({ ...u, tut: -1, survey: !s.count.s_survey });
    },
    tutSkip: () => set({ tut: -1, toast: 'チュートリアルはミッションからいつでも見られます' }),
    surveySend: () => { const s = get(); set({ ...(s.count.s_survey ? {} : gain(byId('s_survey'), 1)), survey: false }); },
    surveySkip: () => set({ survey: false, toast: 'アンケートはあとからでも答えられます' }),
    toggleChip: (field: 'genres' | 'wheres', g: string) => { const o = { ...get()[field] }; o[g] = !o[g]; set({ [field]: o }); },
    flipLink: (n: LoginVia) => {
      const l = { ...get().linked, [n]: !get().linked[n] };
      set({ linked: l, toast: n + (l[n] ? 'を連携しました（シミュレーション）' : 'の連携を解除しました') });
    },
    saveName: () => { const v = (get().nameDraft || '').trim(); if (v) set({ name: v, toast: '表示名を「' + v + '」に変えました' }); },
    pickAvatar: (f: File | undefined) => { if (f) { try { set({ avatar: URL.createObjectURL(f), toast: 'アイコンを変えました' }); } catch { /* 失敗しても続ける */ } } },
    doDelete: () => set(initialState()),
    approve: (id: string) => set({ approved: { ...get().approved, [id]: true }, toast: '承認しました。本人にお礼の通知が届きます（デモ）' }),
    toggleSide: () => {
      const v = !get().sideMin;
      try { localStorage.setItem(SIDE_MIN_KEY, v ? '1' : '0'); } catch { /* 残せなくても続ける */ }
      set({ sideMin: v });
    },
    issueCode: () => set({ issued: 'TOBIRA-' + (1000 + Math.floor(Math.random() * 9000)) }),
    postNotice,
  };
}

export type Actions = ReturnType<typeof createActions>;
