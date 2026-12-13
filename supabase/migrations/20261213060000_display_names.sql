-- 本人が設定した表示名を管理画面にも反映する。未設定時は Google の名前を使う。
create or replace function public.admin_participants()
returns table (id uuid, name text, google boolean, ref text, ach bigint, pt bigint, first_opened timestamptz, last_opened timestamptz)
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
    (select max(vi.opened_at) from public.visits vi where vi.user_id = pr.id)
  from public.profiles pr left join auth.users u on u.id = pr.id
  order by 5 desc, 8 desc nulls last;
end;
$$;

create or replace function public.admin_help_requests()
returns table (id uuid, name text, description text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query select r.id, coalesce(nullif(btrim(u.raw_user_meta_data->>'display_name'), ''), u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '名前なし'), r.description, r.created_at
    from private.help_requests r join auth.users u on u.id = r.user_id
    where r.approved_at is null order by r.created_at, r.id;
end;
$$;
revoke all on function public.admin_participants(), public.admin_help_requests() from public, anon;
grant execute on function public.admin_participants(), public.admin_help_requests() to authenticated;
