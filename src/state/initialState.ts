import type { AppState } from '../types';

/** 左のメニューをたたんだかは、次に開いたときも同じにする */
export const SIDE_MIN_KEY = 'tobira.sideMin';
function readSideMin(): boolean {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(SIDE_MIN_KEY) === '1'; } catch { return false; }
}

export function readDark() {
  try { return localStorage.getItem('tobira.dark') === '1'; } catch { return false; }
}

export function initialState(): AppState {
  return {
    catalog: [], catalogStatus: 'loading', authReady: false, accountId: null, accountEmail: '',
    pointsStatus: 'loading', codePending: false, codeError: '',
    logged: false, admin: false, view: 'home', back: 'missions', after: 'home', pendingId: null,
    span: 'month', rtab: 'member', rkind: 'pt', filter: 'all', sort: 'recommend',
    sel: null, count: {}, stage: {}, pt: 0,
    code: '', toast: '',
    name: '', avatar: '',
    dark: readDark(), seen: {}, drawer: false,
    notices: [], noticesStatus: 'loading', noticePending: false,
    helpNotifications: [], helpNotificationsStatus: 'ready',
    noticeTitle: '', noticeBody: '',
    history: [],
    sideMin: readSideMin(), adminTab: 'overview', pFilter: 'all', pQuery: '', memberId: null,
  };
}
