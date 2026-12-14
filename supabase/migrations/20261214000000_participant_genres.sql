-- 12-14 参加者ごとに、どのジャンルのミッションを何回達成したかを返す
-- 管理画面の流れの図で「達成まで」の先をジャンル（参加する、作る・手伝う など）に分け、参加者一覧にも出すため。
-- 記録の表は変えない。admin_participants の返す列に cats（{"join": 2, "make": 1} の形）を足すだけ。
-- 返す列が増えるので作り直す（20261213070000_admin_review.sql の版に cats を足したもの）
begin;
drop function if exists public.admin_participants();
create function public.admin_participants()
returns table (id uuid, name text, google boolean, ref text, ach bigint, pt bigint, first_opened timestamptz, last_opened timestamptz, visit_days bigint, cats jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query
  select pr.id,
    case when coalesce(u.is_anonymous, true) then '仮ID ' || left(pr.id::text, 4)
         else coalesce(nullif(btrim(u.raw_user_meta_data->>'display_name'), ''), u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '名前なし') end,
    not coalesce(u.is_anonymous, true),
    coalesce(pr.first_ref, ''),
    (select count(*) from public.achievements a where a.user_id = pr.id),
    (select coalesce(sum(a.pt), 0) from public.achievements a where a.user_id = pr.id),
    pr.created_at,
    (select max(vi.opened_at) from public.visits vi where vi.user_id = pr.id),
    (select count(distinct (vi.opened_at at time zone 'Asia/Tokyo')::date) from public.visits vi where vi.user_id = pr.id),
    coalesce((select jsonb_object_agg(c.category, c.n) from (
      select m.category, count(*) as n from public.achievements a join public.missions m on m.id = a.mission_id
      where a.user_id = pr.id group by m.category) c), '{}'::jsonb)
  from public.profiles pr left join auth.users u on u.id = pr.id
  order by 5 desc, 8 desc nulls last;
end;
$$;
revoke all on function public.admin_participants() from public, anon;
grant execute on function public.admin_participants() to authenticated;

commit;
