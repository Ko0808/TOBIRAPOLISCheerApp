import type { AppState } from '../types';
import { mockUser } from '../data';

export function initialState(): AppState {
  return {
    logged: false, admin: false, via: 'X', view: 'home', back: 'missions', after: 'home', pendingId: null,
    mtab: 'main', span: 'month', rtab: 'member', rkind: 'pt', filter: 'all', sort: 'recommend',
    sel: null, count: {}, stage: {}, pt: mockUser.pt, todayGain: 0,
    code: '', url: '', op: '', order: '', yen: '', opCount: mockUser.opCount, toast: '',
    name: mockUser.name, nameDraft: mockUser.name, birth: '', avatar: '',
    linked: { X: false, Google: false, Discord: false },
    dark: false, notify: true, confirmOn: true, startMin: false, seen: {}, drawer: false, day: 0,
    confirmId: null, skipCheck: false, delOpen: false, tut: -1, survey: false, genres: {}, wheres: {}, approved: {}, issued: '',
    readAll: false, extraNotice: false,
    history: mockUser.history.map((h) => ({ ...h })),
  };
}
