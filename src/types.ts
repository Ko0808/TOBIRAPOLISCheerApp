// アプリ全体で使う型。React に依存しないので、ほかの枠組みに移すときもそのまま使える。

export type MissionCat = 'daily' | 'start' | 'join' | 'voice' | 'make' | 'buy';
export type MissionKind = 'xcount' | 'url' | 'check' | 'tutorial' | 'survey' | 'link' | 'code' | 'text' | 'approve' | 'buy';

export interface Mission {
  id: string;
  cat: MissionCat;
  kind: MissionKind;
  title: string;
  short?: string;
  pt: number;
  limit: number;
  site: string;
  url: string;
  xPostText?: string;
  how: string;
  n: number;
  desc: string;
  order: number;
  added?: number;
  step?: number;
  period?: string;
  isNew?: boolean;
  monthly?: boolean;
  repeat?: boolean;
  rate?: number;
  pendingText?: string;
  approveLabel?: string;
  /** 「コードを入れる」ミッションの合言葉（管理画面で足したときに作る） */
  eventCode?: string;
}

/** 画面に出すために、状態から計算した値を足したミッション */
export interface MissionView extends Mission {
  flow: 'demo' | 'code' | 'help' | 'unavailable';
  catLabel: string;
  ptLabel: string;
  ptShow: string;
  shortTitle: string;
  limitText: string;
  nText: string;
  progText: string;
  progW: string;
  isFull: boolean;
  locked: boolean;
  isStarted: boolean;
  needX: boolean;
  needLogin: boolean;
  isNewShown: boolean;
  hasPeriod: boolean;
  showChallenge: boolean;
  challengeLabel: string;
  needCheck: boolean;
  needCode: boolean;
  needUrl: boolean;
  needApprove: boolean;
  needText: boolean;
  needBuy: boolean;
  checkLabel: string;
  checkNote: string;
  nextLabel: string;
  fullText: string;
  statusText: string;
  statusTone: 'ok' | 'point' | 'sub';
  isDoneCard: boolean;
  countText: string;
  isDaily: boolean;
}

export type View =
  | 'home' | 'missions' | 'detail' | 'events' | 'ranking' | 'rankAll' | 'mypage'
  | 'account' | 'settings' | 'notices' | 'admin' | 'data' | 'rewards' | 'login' | 'contact';

export type NavKey = 'home' | 'missions' | 'events' | 'ranking' | 'mypage' | 'admin';
export type AdminTab = 'overview' | 'people' | 'missions' | 'events' | 'thanks' | 'codes';
export type PeopleFilter = 'all' | 'google' | 'anon' | 'repeat';
/** 連携の種類。ログインに使うのは Google だけ（X はミッションの確認用の連携、Discord は提出後） */
export type LoginVia = 'X' | 'Google' | 'Discord';
export type Filter = 'all' | 'limit' | MissionCat;
export type SortKey = 'recommend' | 'pt' | 'popular' | 'new';
export type Span = 'month' | 'all';

export interface HistoryItem { t: string; title: string; pt: string }
export interface Notice { id: number; title: string; body: string; createdAt: string }
export interface HelpNotification { id: string; thanks: string; points: number; approvedAt: string }

export interface AppState {
  connected: boolean;
  authReady: boolean;
  accountId: string | null;
  accountEmail: string;
  pointsStatus: 'loading' | 'ready' | 'error';
  codePending: boolean;
  codeError: string;
  logged: boolean;
  admin: boolean;
  via: LoginVia | 'メール';
  view: View;
  back: View;
  after: View;
  pendingId: string | null;
  mtab: 'main' | 'daily';
  span: Span;
  rtab: 'member' | 'mission' | 'timeline';
  rkind: 'pt' | 'count';
  filter: Filter;
  sort: SortKey;
  sel: string | null;
  count: Record<string, number>;
  stage: Record<string, string>;
  pt: number;
  todayGain: number;
  code: string;
  url: string;
  op: string;
  order: string;
  yen: string;
  opCount: number;
  toast: string;
  name: string;
  nameDraft: string;
  birth: string;
  avatar: string;
  linked: Record<LoginVia, boolean>;
  dark: boolean;
  notify: boolean;
  confirmOn: boolean;
  startMin: boolean;
  seen: Record<string, boolean>;
  drawer: boolean;
  day: number;
  confirmId: string | null;
  skipCheck: boolean;
  delOpen: boolean;
  tut: number;
  survey: boolean;
  genres: Record<string, boolean>;
  wheres: Record<string, boolean>;
  approved: Record<string, boolean>;
  issued: string;
  readAll: boolean;
  extraNotice: boolean;
  notices: Notice[];
  noticesStatus: 'loading' | 'ready' | 'error';
  noticePending: boolean;
  helpNotifications: HelpNotification[];
  helpNotificationsStatus: 'loading' | 'ready' | 'error';
  /** 管理画面で書きかえる通知文（デモ。保存しない） */
  thanksText: string;
  noticeTitle: string;
  noticeBody: string;
  history: HistoryItem[];
  /** PC の左のメニューを細くたたんでいるか */
  sideMin: boolean;
  adminTab: AdminTab;
  pFilter: PeopleFilter;
  pQuery: string;
  /** 管理画面で開いている参加者（その人のマイページを見る） */
  memberId: string | null;
  /** 管理画面でミッションやイベントを足し引きした回数（画面を描き直すため） */
  rev: number;
}
