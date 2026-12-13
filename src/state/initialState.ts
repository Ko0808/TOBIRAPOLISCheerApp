import type { AppState } from '../types';
import { mockAdmin, mockNotices, mockUser } from '../data';

/** 左のメニューをたたんだかは、次に開いたときも同じにする */
export const SIDE_MIN_KEY = 'tobira.sideMin';
function readSideMin(): boolean {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(SIDE_MIN_KEY) === '1'; } catch { return false; }
}

export function initialState(connected = false): AppState {
  return {
    connected, authReady: !connected, accountId: null, accountEmail: '',
    pointsStatus: connected ? 'loading' : 'ready', codePending: false, codeError: '',
    logged: false, admin: false, via: 'Google', view: 'home', back: 'missions', after: 'home', pendingId: null,
    mtab: 'main', span: 'month', rtab: 'member', rkind: 'pt', filter: 'all', sort: 'recommend',
    sel: null, count: {}, stage: {}, pt: connected ? 0 : mockUser.pt, todayGain: 0,
    code: '', url: '', op: '', order: '', yen: '', opCount: connected ? 0 : mockUser.opCount, toast: '',
    name: connected ? '' : mockUser.name, nameDraft: connected ? '' : mockUser.name, birth: '', avatar: '',
    linked: { X: false, Google: false, Discord: false },
    dark: false, notify: true, confirmOn: true, startMin: false, seen: {}, drawer: false, day: 0,
    confirmId: null, skipCheck: false, delOpen: false, tut: -1, survey: false, genres: {}, wheres: {}, approved: {}, issued: '',
    readAll: false, extraNotice: false,
    notices: [], noticesStatus: connected ? 'loading' : 'ready', noticePending: false,
    helpNotifications: [], helpNotificationsStatus: 'ready',
    thanksText: mockAdmin.thanksTemplate, noticeTitle: connected ? '' : mockNotices.extra.title, noticeBody: connected ? '' : mockNotices.extra.body,
    history: connected ? [] : mockUser.history.map((h) => ({ ...h })),
    sideMin: readSideMin(), adminTab: 'overview', pFilter: 'all', pQuery: '', memberId: null, rev: 0,
  };
}
