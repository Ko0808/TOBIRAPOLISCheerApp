import { supabase } from './client';
import type { Mission, MissionCat } from '../types';

export interface SiteEvent {
  id: string;
  title: string;
  day: string;
  starts_at: string;
  ends_at: string | null;
  place: string;
  mission_id: string | null;
}

export interface TitleRule {
  id: string;
  name: string;
  description: string;
  metric: 'category' | 'thanks' | 'points';
  category: MissionCat | null;
  threshold: number;
}

export interface MissionTotal { mission_id: string; title: string; category: MissionCat; n: number }
export interface RankEntry { position: number; points: number; n: number; is_me: boolean; total: number }

function client() {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}

export async function readCatalog(): Promise<Mission[]> {
  const { data, error } = await client().rpc('mission_catalog');
  if (error) throw error;
  return data.map((row: {
    id: string; category: MissionCat; kind: Mission['kind']; title: string; pt: number; description: string;
    instructions: string; archived_at: string | null; published_at: string; link?: string | null;
  }) => {
    const published = Date.parse(row.published_at);
    return {
      id: row.id, title: row.title, cat: row.category, kind: row.kind, pt: row.pt,
      desc: row.description, how: row.instructions, archived: row.archived_at !== null,
      publishedAt: Number.isFinite(published) ? published : null, link: row.link ?? null,
    };
  });
}

export async function readEvents(from: string, to?: string, limit?: number, afterTime?: string): Promise<SiteEvent[]> {
  let query = client().from('events').select('id,title,day,starts_at,ends_at,place,mission_id')
    .gte('day', from).order('day').order('starts_at').order('id');
  if (afterTime) query = query.or(`day.gt.${from},and(day.eq.${from},starts_at.gte.${afterTime})`);
  if (to) query = query.lt('day', to);
  if (limit) query = query.limit(limit);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function readTitles(): Promise<TitleRule[]> {
  const { data, error } = await client().from('title_rules').select('id,name,description,metric,category,threshold').order('position');
  if (error) throw error;
  return data as TitleRule[];
}

export async function readFeatured(): Promise<string | null> {
  const { data, error } = await client().from('site_settings').select('featured_mission_id').maybeSingle();
  if (error) throw error;
  return data?.featured_mission_id ?? null;
}

export async function readMissionTotals(month: boolean): Promise<MissionTotal[]> {
  const { data, error } = await client().rpc('mission_totals', { p_month: month });
  if (error) throw error;
  return (data as MissionTotal[]).map((row) => ({ ...row, n: Number(row.n) }));
}

export async function readRanking(month: boolean, byCount: boolean, limit: number, offset: number): Promise<RankEntry[]> {
  const { data, error } = await client().rpc('member_ranking', { p_month: month, p_by_count: byCount, p_limit: limit, p_offset: offset });
  if (error) throw error;
  return (data as RankEntry[]).map((row) => ({ ...row, position: Number(row.position), points: Number(row.points), n: Number(row.n), total: Number(row.total) }));
}

export async function changeContent<T = void>(operation: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().rpc(operation, args);
  if (error) throw error;
  return data as T;
}

/** ミッションのコードを出す。code が空なら自動で作り、打ったコードがあればそれを使う（admin_issue_code の3つの引数の版） */
export async function issueMissionCode(missionId: string, until: Date, code: string): Promise<string> {
  if (!code) return changeContent<string>('admin_issue_code', { p_mission_id: missionId, p_valid_until: until.toISOString() });
  const hours = Math.min(720, Math.max(1, Math.ceil((until.getTime() - Date.now()) / 3600000)));
  await changeContent('admin_issue_code', { p_mission_id: missionId, p_code: code, p_hours: hours });
  return code;
}

/** コードを出せなかったときの文。打ったコードがほかのミッションで使われているときは、そう伝える */
export function codeErrorText(e: unknown): string {
  const msg = String((e as { message?: string })?.message ?? e);
  if (msg.includes('code_in_use')) return 'このコードはほかのミッションで使われています。別のコードにしてください。';
  if (msg.includes('invalid_code')) return 'コードは半角の英数字とハイフンで、4〜40字にしてください。';
  return 'コードを発行できませんでした。';
}
