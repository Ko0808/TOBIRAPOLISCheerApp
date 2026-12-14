import type { SupabaseClient } from '@supabase/supabase-js';
export interface PointAward { missionId: string; title?: string; points: number; awardedAt: number }
export class PointsApiError extends Error {}

export function createSupabasePointsApi(client: SupabaseClient) {
  return {
    async getPoints(uid: string) {
      const { data, error } = await client.from('achievements')
        .select('mission_id,pt,achieved_at,missions(title)').eq('user_id', uid).order('achieved_at', { ascending: false });
      if (error) throw new PointsApiError('request_failed');
      const awards = data.map((row) => ({ missionId: row.mission_id as string, title: (row.missions as { title?: string } | null)?.title, points: row.pt as number, awardedAt: Date.parse(row.achieved_at as string) }));
      return { awards, balance: awards.reduce((sum, award) => sum + award.points, 0) };
    },
    async claimCode(_uid: string, missionId: string, code: string) {
      const { data, error } = await client.rpc('submit_code', { p_mission_id: missionId, p_code: code });
      if (error) throw new PointsApiError(error.message.includes('invalid_event_code') ? 'invalid_event_code' : 'request_failed');
      if (data?.error === 'invalid_event_code' || data?.error === 'too_many_attempts') throw new PointsApiError(data.error);
      if (!data || typeof data.awarded_now !== 'boolean' || typeof data.points !== 'number' ||
        typeof data.balance !== 'number' || typeof data.awarded_at !== 'string' || !Number.isFinite(Date.parse(data.awarded_at))) {
        throw new PointsApiError('request_failed');
      }
      return { awardedNow: data.awarded_now as boolean, points: data.points as number, balance: data.balance as number, awardedAt: Date.parse(data.awarded_at as string) };
    },
    /** リンクを開く・URLを貼る・ご意見箱の記録（submit_mission）。返す形は claimCode と同じ */
    async claimMission(missionId: string, value: string) {
      const { data, error } = await client.rpc('submit_mission', { p_mission_id: missionId, p_value: value });
      if (error) throw new PointsApiError('request_failed');
      if (data?.error) throw new PointsApiError(String(data.error));
      if (!data || typeof data.awarded_now !== 'boolean' || typeof data.points !== 'number' ||
        typeof data.balance !== 'number' || typeof data.awarded_at !== 'string' || !Number.isFinite(Date.parse(data.awarded_at))) {
        throw new PointsApiError('request_failed');
      }
      return { awardedNow: data.awarded_now as boolean, points: data.points as number, balance: data.balance as number, awardedAt: Date.parse(data.awarded_at as string) };
    },
    async signOut() {
      const { error } = await client.auth.signOut();
      if (error) throw error;
    },
  };
}
