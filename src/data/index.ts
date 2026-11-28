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

export const mockMissions = missionsJson.missions as Mission[];
export const mockEvents = eventsJson;
export const mockRanking = rankingJson;
export const mockRewards = rewardsJson;
export const mockNotices = noticesJson;
export const mockUser = userJson;
export const mockStats = statsJson;
