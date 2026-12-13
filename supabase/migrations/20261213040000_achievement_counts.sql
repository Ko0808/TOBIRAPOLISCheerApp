-- 子猫の広場の匹数に使う、ミッションごとの達成の数。人を特定する情報は返さない。
create function public.achievement_counts()
returns table (mission_id text, n bigint)
language sql stable security definer set search_path = '' as $$
  select a.mission_id, count(*) from public.achievements a group by a.mission_id;
$$;
revoke all on function public.achievement_counts() from public;
grant execute on function public.achievement_counts() to anon, authenticated;
