create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_ref text check (first_ref in ('A', 'B', 'C', 'D')),
  created_at timestamptz not null default now()
);
create table public.visits (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  ref text check (ref in ('A', 'B', 'C', 'D')),
  opened_at timestamptz not null default now()
);
create table public.missions (
  id text primary key,
  title text not null,
  pt integer not null check (pt > 0)
);
create table private.codes (
  code text primary key,
  mission_id text not null references public.missions(id),
  valid_until timestamptz not null
);
create table public.achievements (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_id text not null references public.missions(id),
  pt integer not null check (pt > 0),
  achieved_at timestamptz not null default now(),
  unique (user_id, mission_id)
);
alter table public.profiles enable row level security;
alter table public.visits enable row level security;
alter table public.missions enable row level security;
alter table public.achievements enable row level security;
revoke all on public.profiles, public.visits, public.missions, public.achievements from anon, authenticated;
grant select on public.missions to anon, authenticated;
grant select on public.achievements to authenticated;
create policy missions_read on public.missions for select to anon, authenticated using (true);
create policy achievements_own on public.achievements for select to authenticated using (user_id = (select auth.uid()));

insert into public.missions(id, title, pt) values
  ('j_ev', 'Clusterのイベントに参加する', 400),
  ('j_live', 'YouTube Liveを見る', 100),
  ('j_moku', 'もくもく会を見学する', 100),
  ('v_q', 'イベントの感想フォームに答える', 100);

create function public.record_visit(p_ref text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'sign_in_required'; end if;
  if p_ref is not null and p_ref not in ('A', 'B', 'C', 'D') then raise exception 'invalid_ref'; end if;
  insert into public.profiles(id, first_ref) values (v_user, p_ref) on conflict (id) do nothing;
  insert into public.visits(user_id, ref) values (v_user, p_ref);
end;
$$;

create function public.submit_code(p_mission_id text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_award public.achievements%rowtype; v_created boolean := false; v_balance bigint;
begin
  if v_user is null or not exists (select 1 from auth.users where id = v_user and is_anonymous = false) then
    raise exception 'sign_in_required';
  end if;
  if length(p_code) > 80 or not exists (
    select 1 from private.codes c where c.code = upper(trim(p_code)) and c.mission_id = p_mission_id and c.valid_until > now()
  ) then raise exception 'invalid_event_code'; end if;
  insert into public.achievements(user_id, mission_id, pt)
    select v_user, m.id, m.pt from public.missions m where m.id = p_mission_id
    on conflict (user_id, mission_id) do nothing returning * into v_award;
  v_created := found;
  if not v_created then select * into v_award from public.achievements where user_id = v_user and mission_id = p_mission_id; end if;
  select coalesce(sum(pt), 0) into v_balance from public.achievements where user_id = v_user;
  return jsonb_build_object('awarded_now', v_created, 'points', v_award.pt, 'balance', v_balance, 'awarded_at', v_award.achieved_at);
end;
$$;
revoke all on function public.record_visit(text), public.submit_code(text, text) from public, anon;
grant execute on function public.record_visit(text), public.submit_code(text, text) to authenticated;
