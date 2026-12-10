// 画面の名前や呼び名。文言は試作（App8.dc.html）のまま。
import type { MissionCat, NavKey, View } from '../types';

/** アプリ名の表示（仮称のまま） */
export const APP_NAME = 'TOBIRAPOLIS応援アプリ（仮称）';
export const APP_NAME_SHORT = '応援アプリ（仮称）';
/** ポイントの呼び名 */
export const POINT_NAME = '応援ポイント';

export const CAT_LABELS: Record<MissionCat, string> = {
  daily: 'デイリー', start: 'はじめの一歩', join: '参加する', voice: '声を届ける', make: '作る・手伝う', buy: '買って応援',
};

export const NAV_DEFS: { key: NavKey; label: string; icon: string }[] = [
  { key: 'home', label: 'ホーム', icon: 'home' },
  { key: 'missions', label: 'ミッション', icon: 'flag' },
  { key: 'events', label: 'イベント', icon: 'cal' },
  { key: 'ranking', label: 'ランキング', icon: 'trophy' },
  { key: 'mypage', label: 'マイページ', icon: 'user' },
];

/** 管理者のときだけ、マイページの下（スマホは右端）に足すタブ */
export const ADMIN_NAV: { key: NavKey; label: string; icon: string } = { key: 'admin', label: '管理', icon: 'shield' };

/** 下のタブのどれを光らせるか */
export const NAV_OF_VIEW: Partial<Record<View, NavKey>> = {
  detail: 'missions', account: 'mypage', rankAll: 'ranking', rewards: 'mypage', login: 'mypage', admin: 'admin', data: 'admin',
};

export const PAGE_TITLES: Record<View, string> = {
  home: 'ホーム', missions: 'ミッション', detail: 'ミッション', events: 'イベントカレンダー', ranking: 'ランキング', rankAll: '全員のランキング',
  mypage: 'マイページ', account: 'アカウント管理', settings: '設定', notices: 'お知らせ', admin: '管理画面', data: 'データ画面',
  rewards: '報酬', login: 'ログイン', contact: 'お問い合わせ',
};

export const TILE_DEFS: { key: 'all' | 'limit' | MissionCat; label: string; icon: string }[] = [
  { key: 'all', label: 'すべて', icon: 'all' },
  { key: 'limit', label: '期間限定', icon: 'limit' },
  { key: 'start', label: 'はじめの一歩', icon: 'start' },
  { key: 'join', label: '参加する', icon: 'join' },
  { key: 'voice', label: '声を届ける', icon: 'voice' },
  { key: 'make', label: '作る・手伝う', icon: 'make' },
  { key: 'buy', label: '買って応援', icon: 'cart' },
];

export const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

/** PC の並びに切りかえる幅（試作と同じ 760px） */
export const WIDE_MIN_PX = 760;
