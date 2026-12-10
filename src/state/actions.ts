// 画面の操作（押したときの動き）。状態の読み書きだけで、React には依存しない。
// get で今の状態を読み、set で一部を書きかえる。ほかの枠組みでも get/set を渡せば動く。
import type { AppState, LoginVia, Mission, NavKey, View } from '../types';
import { mockMissions } from '../data';
import { POINT_NAME } from '../logic/constants';
import { fmt, nowLabel } from '../logic/format';
import { decorate, startProgress } from '../logic/missions';
import { initialState, SIDE_MIN_KEY } from './initialState';

type Get = () => AppState;
type Set = (patch: Partial<AppState>) => void;

const byId = (id: string): Mission => {
  const m = mockMissions.find((x) => x.id === id);
  if (!m) throw new Error('ミッションが見つからない: ' + id);
  return m;
};

function openExternal(url: string) {
  try { window.open(url, '_blank', 'noopener'); } catch { /* 開けなくても続ける */ }
}

export function createActions(get: Get, set: Set, isWide: () => boolean) {
  function gain(m: Mission, times: number, label?: string): Partial<AppState> {
    const st = get();
    const count = { ...st.count, [m.id]: (st.count[m.id] || 0) + times };
    const stage = { ...st.stage, [m.id]: '' };
    const g = m.pt * times;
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
    if (isWide()) set({ view: 'missions', mtab: m.cat === 'daily' ? 'daily' : 'main', sel: id, seen, drawer: false });
    else set({ view: 'detail', sel: id, back: st.view === 'detail' ? st.back : st.view, seen, drawer: false });
  }

  function markStarted(id: string) {
    return { ...get().stage, [id]: 'started' };
  }

  function challenge(id: string) {
    const st = get();
    const m = view(id);
    if (!st.logged) { set({ view: 'login', after: st.view === 'detail' ? 'missions' : st.view, pendingId: id, drawer: false }); return; }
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
    const m = byId(id);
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

  function login(via: LoginVia, admin = false) {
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

  return {
    set,
    go,
    openMission,
    challenge,
    finish,
    login,
    navPick: (k: NavKey) => set({ view: k, toast: '', drawer: false, sel: k === 'missions' ? null : get().sel }),
    goLogin: () => set({ view: 'login', after: get().view === 'login' ? 'home' : get().view, pendingId: null, drawer: false }),
    loginBack: () => { const a = get().after; set({ view: a && a !== 'login' ? a : 'home', pendingId: null }); },
    logout: () => set({ logged: false, admin: false, adminTab: 'overview', view: 'home', drawer: false, toast: 'ログアウトしました。ゲストで見ています' }),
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
    approve: (id: string) => set({ approved: { ...get().approved, [id]: true }, toast: '承認しました。本人に定型のお礼の通知が届きます（デモ）' }),
    toggleSide: () => {
      const v = !get().sideMin;
      try { localStorage.setItem(SIDE_MIN_KEY, v ? '1' : '0'); } catch { /* 残せなくても続ける */ }
      set({ sideMin: v });
    },
    issueCode: () => set({ issued: 'TOBIRA-' + (1000 + Math.floor(Math.random() * 9000)) }),
    postNotice: () => set({ extraNotice: true, readAll: false, toast: 'お知らせを出しました' }),
  };
}

export type Actions = ReturnType<typeof createActions>;
