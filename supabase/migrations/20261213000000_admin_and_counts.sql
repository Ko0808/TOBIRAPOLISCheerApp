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
returns table (id uuid, name text, google boolean, ref text, ach bigint, pt bigint, last_opened timestamptz)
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
    (select max(vi.opened_at) from public.visits vi where vi.user_id = pr.id)
  from public.profiles pr left join auth.users u on u.id = pr.id
  order by 5 desc, 7 desc nulls last;
end;
$$;

revoke all on function public.is_admin(), public.admin_stats(), public.admin_participants() from public, anon;
grant execute on function public.is_admin(), public.admin_stats(), public.admin_participants() to authenticated;
