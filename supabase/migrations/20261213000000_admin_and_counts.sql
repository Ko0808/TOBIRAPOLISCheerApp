-- 管理者の名簿と、管理画面のための集計（案。12-12 フロント側から提案）
-- 名簿は Supabase の画面（SQL エディタ）から手で足す。アプリから管理者を増やす機能は作らない。
--   insert into private.admins(user_id, note) values ('<Google でつないだあとの利用者ID>', 'フィーエル');

create table private.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);

-- 呼んだ人が管理者か。画面の「管理」タブの出し分けに使う
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins a where a.user_id = (select auth.uid()));
$$;

-- 管理者だけに集計を返す。仮IDの人と Google でつないだ人を分けて数える
create function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  with p as (
    select pr.id, pr.first_ref, coalesce(u.is_anonymous, true) as anon,
      (select count(*) from public.achievements a where a.user_id = pr.id) as ach
    from public.profiles pr left join auth.users u on u.id = pr.id
  )
  select jsonb_build_object(
    'opened', (select count(*) from p),
    'anon', (select count(*) from p where anon),
    'google', (select count(*) from p where not anon),
    'achievements', (select count(*) from public.achievements),
    'achievers', (select count(*) from p where ach > 0),
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object('ref', coalesce(r.first_ref, ''), 'opened', r.opened, 'google', r.google) order by r.first_ref nulls last)
      from (select first_ref, count(*) as opened, count(*) filter (where not anon) as google from p group by first_ref) r
    ), '[]'::jsonb)
  ) into v;
  return v;
end;
$$;

-- 管理者だけに参加者一覧を返す。表示名は Google の名前、仮IDの人は ID の頭4文字
create function public.admin_participants()
returns table (id uuid, name text, google boolean, ref text, ach bigint, pt bigint, first_opened timestamptz, last_opened timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query
  select pr.id,
    case when coalesce(u.is_anonymous, true) then '仮ID ' || left(pr.id::text, 4)
         else coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '名前なし') end,
    not coalesce(u.is_anonymous, true),
    coalesce(pr.first_ref, ''),
    (select count(*) from public.achievements a where a.user_id = pr.id),
    (select coalesce(sum(a.pt), 0) from public.achievements a where a.user_id = pr.id),
    pr.created_at,
    (select max(vi.opened_at) from public.visits vi where vi.user_id = pr.id)
  from public.profiles pr left join auth.users u on u.id = pr.id
  order by 5 desc, 8 desc nulls last;
end;
$$;

revoke all on function public.is_admin(), public.admin_stats(), public.admin_participants() from public, anon;
grant execute on function public.is_admin(), public.admin_stats(), public.admin_participants() to authenticated;

-- 管理者だけに、日ごとの数を返す（データ画面のグラフ用）。日付は日本時間で区切る
--   visitors: その日に開いた人（同じ人は1日1人）。visitors_google はそのうち、いま Google でつないでいる人
--   new_users: その日に初めて開いた人。by_ref はその入口別（'' は入口なし）
--   google: その日に初めて開いた人のうち、いま Google でつないでいる人
--   achievements: その日に記録された達成の数。achievements_google はそのうち、いま Google でつないでいる人の分
create function public.admin_daily(p_days integer default 90)
returns table (day date, visitors bigint, visitors_google bigint, new_users bigint, google bigint, achievements bigint, achievements_google bigint, by_ref jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare v_from date;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  v_from := (now() at time zone 'Asia/Tokyo')::date - greatest(1, least(coalesce(p_days, 90), 366)) + 1;
  return query
  with d as (
    select g::date as day from generate_series(v_from, (now() at time zone 'Asia/Tokyo')::date, interval '1 day') g
  ),
  g as (
    select u.id from auth.users u where not coalesce(u.is_anonymous, true)
  ),
  vis as (
    select (vi.opened_at at time zone 'Asia/Tokyo')::date as day, count(distinct vi.user_id) as n,
      count(distinct vi.user_id) filter (where vi.user_id in (select g.id from g)) as ng
    from public.visits vi where vi.opened_at >= v_from::timestamp at time zone 'Asia/Tokyo' group by 1
  ),
  np as (
    select (pr.created_at at time zone 'Asia/Tokyo')::date as day, coalesce(pr.first_ref, '') as ref,
      not coalesce(u.is_anonymous, true) as g
    from public.profiles pr left join auth.users u on u.id = pr.id
    where pr.created_at >= v_from::timestamp at time zone 'Asia/Tokyo'
  ),
  nu as (
    select np.day, count(*) as n, count(*) filter (where np.g) as g from np group by np.day
  ),
  nr as (
    select x.day, jsonb_object_agg(x.ref, x.n) as by_ref
    from (select np.day, np.ref, count(*) as n from np group by np.day, np.ref) x group by x.day
  ),
  ac as (
    select (a.achieved_at at time zone 'Asia/Tokyo')::date as day, count(*) as n,
      count(*) filter (where a.user_id in (select g.id from g)) as ng
    from public.achievements a where a.achieved_at >= v_from::timestamp at time zone 'Asia/Tokyo' group by 1
  )
  select d.day, coalesce(vis.n, 0), coalesce(vis.ng, 0), coalesce(nu.n, 0), coalesce(nu.g, 0), coalesce(ac.n, 0), coalesce(ac.ng, 0), coalesce(nr.by_ref, '{}'::jsonb)
  from d left join vis on vis.day = d.day left join nu on nu.day = d.day left join nr on nr.day = d.day left join ac on ac.day = d.day
  order by d.day;
end;
$$;

revoke all on function public.admin_daily(integer) from public, anon;
grant execute on function public.admin_daily(integer) to authenticated;

-- 管理者だけに、1人の達成の履歴を返す（参加者のまとめページ。ポイントの移り変わりは pt を古い順に足す）
create function public.admin_member_history(p_user uuid)
returns table (mission_id text, title text, pt integer, achieved_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query
  select a.mission_id, m.title, a.pt, a.achieved_at
  from public.achievements a join public.missions m on m.id = a.mission_id
  where a.user_id = p_user
  order by a.achieved_at;
end;
$$;

revoke all on function public.admin_member_history(uuid) from public, anon;
grant execute on function public.admin_member_history(uuid) to authenticated;
