// 管理画面の集計の呼び出し。関数は supabase/migrations/20261213000000_admin_and_counts.sql。
// 取得に失敗したときは null を返す。
import type { SupabaseClient } from '@supabase/supabase-js';

export interface AdminStats {
  opened: number; anon: number; google: number; achievements: number; achievers: number;
  entries: { ref: string; opened: number; google: number }[];
}
export interface Participant { id: string; name: string; google: boolean; ref: string; ach: number; pt: number; last: string; first: string; days: number | null; cats: Record<string, number> }

/** 日ごとの数。day は日本時間の YYYY-MM-DD。byRef の '' は入口なし */
export interface DailyRow {
  day: string; visitors: number; visitorsGoogle: number; newUsers: number; google: number;
  achievements: number; achievementsGoogle: number; byRef: Record<string, number>;
}
/** 内訳と流れの図に使う、1人ずつの記録。depth は 0 開いただけ、1 達成あり（応援まで）、2 参加まで、3 制作・手伝いまで */
export interface PersonRow { id: string; ref: string; google: boolean; depth: number; age: string | null; first: string; ach: number; cats: Record<string, number> }
/** 今使えるイベントのコード。until は有効期限（ISO） */
export interface EventCode { mission: string; code: string; until: string }
/** 参加者の達成の履歴 */
export interface HistoryRow { mission: string; title: string; pt: number; at: string }

const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);

export function createAdminApi(client: SupabaseClient) {
  return {
    async isAdmin(): Promise<boolean> {
      const { data, error } = await client.rpc('is_admin');
      return !error && data === true;
    },
    async stats(): Promise<AdminStats | null> {
      const { data, error } = await client.rpc('admin_stats');
      if (error || !data) return null;
      return {
        opened: num(data.opened), anon: num(data.anon), google: num(data.google),
        achievements: num(data.achievements), achievers: num(data.achievers),
        entries: Array.isArray(data.entries) ? data.entries.map((e: Record<string, unknown>) => ({ ref: String(e.ref || ''), opened: num(e.opened), google: num(e.google) })) : [],
      };
    },
    async daily(days: number): Promise<DailyRow[] | null> {
      const { data, error } = await client.rpc('admin_daily', { p_days: days });
      if (error || !Array.isArray(data)) return null;
      return data.map((r: Record<string, unknown>) => {
        const br = (r.by_ref && typeof r.by_ref === 'object' ? r.by_ref : {}) as Record<string, unknown>;
        return {
          day: String(r.day), visitors: num(r.visitors), visitorsGoogle: num(r.visitors_google), newUsers: num(r.new_users), google: num(r.google),
          achievements: num(r.achievements), achievementsGoogle: num(r.achievements_google),
          byRef: Object.fromEntries(Object.entries(br).map(([k, v]) => [k, num(v)])),
        };
      });
    },
    async history(userId: string): Promise<HistoryRow[] | null> {
      const { data, error } = await client.rpc('admin_member_history', { p_user: userId });
      if (error || !Array.isArray(data)) return null;
      return data.map((r: Record<string, unknown>) => ({
        mission: String(r.mission_id), title: String(r.title || r.mission_id), pt: num(r.pt),
        at: new Date(String(r.achieved_at)).toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }),
      }));
    },
    /** 今使えるイベントのコード（20261213070000_admin_review.sql） */
    async eventCodes(): Promise<EventCode[] | null> {
      const { data, error } = await client.rpc('admin_event_codes');
      if (error || !Array.isArray(data)) return null;
      return data.map((r: Record<string, unknown>) => ({ mission: String(r.mission_id), code: String(r.code), until: String(r.valid_until) }));
    },
    /** イベントのコードを出す。失敗したら理由（code_in_use など）を投げる */
    async issueCode(mission: string, code: string, hours: number): Promise<string> {
      const { data, error } = await client.rpc('admin_issue_code', { p_mission_id: mission, p_code: code, p_hours: hours });
      if (error) throw new Error(error.message);
      return String(data);
    },
    async participants(): Promise<Participant[] | null> {
      const { data, error } = await client.rpc('admin_participants');
      if (error || !Array.isArray(data)) return null;
      return data.map((r: Record<string, unknown>) => ({
        id: String(r.id), name: String(r.name || ''), google: r.google === true, ref: String(r.ref || ''),
        ach: num(r.ach), pt: num(r.pt), days: r.visit_days == null ? null : num(r.visit_days),
        cats: r.cats && typeof r.cats === 'object' ? Object.fromEntries(Object.entries(r.cats as Record<string, unknown>).map(([k, v]) => [k, num(v)])) : {},
        first: r.first_opened ? new Date(String(r.first_opened)).toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }) : '',
        last: r.last_opened ? new Date(String(r.last_opened)).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric', timeZone: 'Asia/Tokyo' }) : '',
      }));
    },
  };
}
