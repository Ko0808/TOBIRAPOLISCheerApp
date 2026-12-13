-- 申請ごとに独立した達成を作る。説明は本人と管理者だけが読める。
create table private.help_requests (
  id uuid primary key,
  user_id uuid not null references auth.users(id),
  description text not null check (length(btrim(description)) between 3 and 500),
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  points integer,
  thanks text,
  approved_by uuid references auth.users(id)
);
revoke all on private.help_requests from public, anon, authenticated;

create function public.submit_help_request(p_id uuid, p_description text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null or not exists (select 1 from auth.users u where u.id = v_user and not coalesce(u.is_anonymous, true)
    and exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'google')) then
    raise exception 'sign_in_required';
  end if;
  if p_id is null or length(btrim(coalesce(p_description, ''))) not between 3 and 500 then raise exception 'invalid_description'; end if;
  insert into private.help_requests(id, user_id, description) values (p_id, v_user, btrim(p_description))
  on conflict (id) do nothing;
  if not exists (select 1 from private.help_requests r where r.id = p_id and r.user_id = v_user and r.description = btrim(p_description)) then
    raise exception 'request_id_conflict';
  end if;
end;
$$;

create function public.admin_help_requests()
returns table (id uuid, name text, description text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query select r.id, coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '名前なし'), r.description, r.created_at
    from private.help_requests r join auth.users u on u.id = r.user_id
    where r.approved_at is null order by r.created_at, r.id;
end;
$$;

create function public.admin_approve_help(p_id uuid, p_points integer, p_thanks text) returns void
language plpgsql security definer set search_path = '' as $$
declare r private.help_requests%rowtype; v_mission text;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_points is null or p_points < 1 or p_points > 100000 or length(btrim(coalesce(p_thanks, ''))) not between 1 and 120 then
    raise exception 'invalid_input';
  end if;
  select * into r from private.help_requests where id = p_id for update;
  if not found then raise exception 'request_not_found'; end if;
  if r.approved_at is not null then raise exception 'already_approved'; end if;
  -- 個別の非公開情報をミッション名に含めない。既存の一人一回の制約を維持する。
  v_mission := 'help_' || p_id::text;
  insert into public.missions(id, title, pt) values (v_mission, '手伝いへのお礼', p_points);
  insert into public.achievements(user_id, mission_id, pt) values (r.user_id, v_mission, p_points);
  update private.help_requests set approved_at = now(), approved_by = auth.uid(), points = p_points, thanks = btrim(p_thanks) where id = p_id;
end;
$$;

create function public.my_help_notifications()
returns table (id uuid, thanks text, points integer, approved_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.id, r.thanks, r.points, r.approved_at from private.help_requests r
  where r.user_id = (select auth.uid()) and r.approved_at is not null
  order by r.approved_at desc limit 100;
$$;

revoke all on function public.submit_help_request(uuid, text), public.admin_help_requests(), public.admin_approve_help(uuid, integer, text), public.my_help_notifications() from public, anon;
grant execute on function public.submit_help_request(uuid, text), public.admin_help_requests(), public.admin_approve_help(uuid, integer, text), public.my_help_notifications() to authenticated;
