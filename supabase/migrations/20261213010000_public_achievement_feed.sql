-- 個人を特定する名前やIDを含めず、達成を日単位で公開する。
create function public.recent_achievements(p_mission text default null, p_limit integer default 8)
returns table (mission_id text, title text, pt integer, day date)
language sql stable security definer set search_path = '' as $$
  select a.mission_id, m.title, a.pt, (a.achieved_at at time zone 'Asia/Tokyo')::date
  from public.achievements a
  join public.missions m on m.id = a.mission_id
  where p_mission is null or a.mission_id = p_mission
  order by a.achieved_at desc, a.id desc
  limit greatest(1, least(coalesce(p_limit, 8), 40));
$$;
revoke all on function public.recent_achievements(text, integer) from public;
grant execute on function public.recent_achievements(text, integer) to anon, authenticated;
