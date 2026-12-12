// 管理画面の集計の呼び出し。関数は supabase/migrations/20261213000000_admin_and_counts.sql。
// 関数がまだ無いときや失敗したときは null を返し、画面は仮のデータを出し続ける。
import type { SupabaseClient } from '@supabase/supabase-js';

export interface AdminStats {
  opened: number; anon: number; google: number; achievements: number; achievers: number;
  entries: { ref: string; opened: number; google: number }[];
}
export interface Participant { id: string; name: string; google: boolean; ref: string; ach: number; pt: number; last: string }

/** 日ごとの数。day は日本時間の YYYY-MM-DD。byRef の '' は入口なし */
export interface DailyRow { day: string; visitors: number; newUsers: number; google: number; achievements: number; byRef: Record<string, number> }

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
          day: String(r.day), visitors: num(r.visitors), newUsers: num(r.new_users), google: num(r.google), achievements: num(r.achievements),
          byRef: Object.fromEntries(Object.entries(br).map(([k, v]) => [k, num(v)])),
        };
      });
    },
    async participants(): Promise<Participant[] | null> {
      const { data, error } = await client.rpc('admin_participants');
      if (error || !Array.isArray(data)) return null;
      return data.map((r: Record<string, unknown>) => ({
        id: String(r.id), name: String(r.name || ''), google: r.google === true, ref: String(r.ref || ''),
        ach: num(r.ach), pt: num(r.pt),
        last: r.last_opened ? new Date(String(r.last_opened)).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric', timeZone: 'Asia/Tokyo' }) : '',
      }));
    },
  };
}
