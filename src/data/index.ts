// 仮のデータ（src/data/mock/*.json）の入口。
// 本番のデータにつなぐときは、このファイルの中身をAPIの呼び出しに差しかえる。
import type { Mission } from '../types';
import missionsJson from './mock/mock_missions.json';
import eventsJson from './mock/mock_events.json';
import rankingJson from './mock/mock_ranking.json';
import rewardsJson from './mock/mock_rewards.json';
import noticesJson from './mock/mock_notices.json';
import userJson from './mock/mock_user.json';
import statsJson from './mock/mock_stats.json';
import adminJson from './mock/mock_admin.json';

// 管理画面のデモで一覧を編集しても、保存済みの達成のジャンルは変えない。
export const missionCatalog: readonly Mission[] = missionsJson.missions as Mission[];
export const mockMissions = [...missionCatalog];
export type MockEvent = (typeof eventsJson)['events'][number];
export const mockEvents = eventsJson;
export const mockRanking = rankingJson;
export const mockRewards = rewardsJson;
export const mockNotices = noticesJson;
export const mockUser = userJson;
export const mockStats = statsJson;

/** 管理画面のデモ用（本番は admin_stats() と admin_participants() の結果） */
export const mockAdmin = adminJson;
