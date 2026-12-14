// アプリ全体で使う型。React に依存しないので、ほかの枠組みに移すときもそのまま使える。

export type MissionCat = 'daily' | 'start' | 'join' | 'voice' | 'make' | 'buy';
/** code: 配られたコード、approve: 手伝いの承認、link: リンクを開いたら記録、url: 投稿や作品のURLを貼る、form: ご意見箱 */
export type MissionKind = 'code' | 'approve' | 'link' | 'url' | 'form';

export interface Mission {
  id: string;
  cat: MissionCat;
  kind: MissionKind;
  title: string;
  pt: number;
  how: string;
  desc: string;
  archived: boolean;
  publishedAt: number | null;
  /** link のときに開く先（公式アカウントなど） */
  link?: string | null;
}

export interface MissionView extends Mission {
  flow: 'code' | 'help' | 'link' | 'url' | 'form';
  catLabel: string;
  ptShow: string;
  progText: string;
  progW: string;
  isFull: boolean;
  isStarted: boolean;
  needLogin: boolean;
  isNewShown: boolean;
  showChallenge: boolean;
  challengeLabel: string;
  /** チャレンジ中で、報告の欄（コード、URL、ご意見、リンクを開くボタン）を出すとき */
  needCode: boolean;
  statusText: string;
  statusTone: 'ok' | 'point' | 'sub';
  achievementCount: number | null;
}

export type View =
  | 'home' | 'missions' | 'detail' | 'events' | 'ranking' | 'rankAll' | 'mypage'
  | 'account' | 'settings' | 'notices' | 'admin' | 'rewards' | 'login';

export type NavKey = 'home' | 'missions' | 'events' | 'ranking' | 'mypage' | 'admin';
export type AdminTab = 'overview' | 'people' | 'missions' | 'events' | 'thanks' | 'posts' | 'codes';
export type PeopleFilter = 'all' | 'google' | 'anon' | 'repeat';
export type Filter = 'all' | MissionCat;
export type SortKey = 'recommend' | 'pt' | 'popular' | 'new';
export type Span = 'month' | 'all';

export interface HistoryItem { t: string; title: string; pt: string }
export interface Notice { id: number; title: string; body: string; createdAt: string }
export interface HelpNotification { id: string; thanks: string; points: number; approvedAt: string }

export interface AppState {
  catalog: Mission[];
  catalogStatus: 'loading' | 'ready' | 'error';
  authReady: boolean;
  accountId: string | null;
  accountEmail: string;
  pointsStatus: 'loading' | 'ready' | 'error';
  codePending: boolean;
  codeError: string;
  logged: boolean;
  admin: boolean;
  view: View;
  back: View;
  after: View;
  pendingId: string | null;
  span: Span;
  rtab: 'member' | 'mission' | 'timeline';
  rkind: 'pt' | 'count';
  filter: Filter;
  sort: SortKey;
  sel: string | null;
  count: Record<string, number>;
  stage: Record<string, string>;
  pt: number;
  code: string;
  toast: string;
  name: string;
  avatar: string;
  dark: boolean;
  seen: Record<string, boolean>;
  drawer: boolean;
  notices: Notice[];
  noticesStatus: 'loading' | 'ready' | 'error';
  noticePending: boolean;
  helpNotifications: HelpNotification[];
  helpNotificationsStatus: 'loading' | 'ready' | 'error';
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
}
