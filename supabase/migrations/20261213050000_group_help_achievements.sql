-- 手伝いのお礼は依頼ごとに別IDで保存するが、公開画面では一つのミッションとして扱う。
create or replace function public.achievement_counts()
returns table (mission_id text, n bigint)
language sql stable security definer set search_path = '' as $$
  select case when left(a.mission_id, 5) = 'help_' then 'm_help' else a.mission_id end, count(*)
  from public.achievements a group by 1;
$$;

create or replace function public.recent_achievements(p_mission text default null, p_limit integer default 8)
returns table (mission_id text, title text, pt integer, day date)
language sql stable security definer set search_path = '' as $$
  select case when left(a.mission_id, 5) = 'help_' then 'm_help' else a.mission_id end,
    m.title, a.pt, (a.achieved_at at time zone 'Asia/Tokyo')::date
  from public.achievements a
  join public.missions m on m.id = a.mission_id
  where p_mission is null or (case when left(a.mission_id, 5) = 'help_' then 'm_help' else a.mission_id end) = p_mission
  order by a.achieved_at desc, a.id desc
  limit greatest(1, least(coalesce(p_limit, 8), 40));
$$;
revoke all on function public.achievement_counts(), public.recent_achievements(text, integer) from public;
grant execute on function public.achievement_counts(), public.recent_achievements(text, integer) to anon, authenticated;
