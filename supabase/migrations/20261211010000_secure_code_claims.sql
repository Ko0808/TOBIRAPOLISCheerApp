-- Apply after 20261211000000_initial.sql. Existing achievements are retained.
begin;
create table private.code_attempt_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  attempts integer not null check (attempts >= 0)
);
revoke all on private.code_attempt_limits from public, anon, authenticated;

create or replace function public.submit_code(p_mission_id text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_award public.achievements%rowtype;
  v_created boolean;
  v_balance bigint;
  v_attempts integer;
  v_now timestamptz := clock_timestamp();
begin
  if v_user is null or not exists (
    select 1 from auth.users u where u.id = v_user and u.is_anonymous = false
      and exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'google')
  ) then
    raise exception 'sign_in_required';
  end if;
  -- The upsert locks this user's row, including concurrent requests.
  -- Return errors as data so the attempt counter is committed.
  insert into private.code_attempt_limits as limits (user_id, window_started_at, attempts)
    values (v_user, v_now, 1)
  on conflict (user_id) do update set
    window_started_at = case when limits.window_started_at <= v_now - interval '15 minutes'
      then v_now else limits.window_started_at end,
    attempts = case when limits.window_started_at <= v_now - interval '15 minutes'
      then 1 else least(limits.attempts + 1, 11) end
  returning attempts into v_attempts;
  if v_attempts > 10 then
    return jsonb_build_object('error', 'too_many_attempts');
  end if;
  if p_code is null or length(trim(p_code)) = 0 or length(p_code) > 80 or not exists (
    select 1 from private.codes c
    where c.code = upper(trim(p_code)) and c.mission_id = p_mission_id and c.valid_until > v_now
  ) then
    return jsonb_build_object('error', 'invalid_event_code');
  end if;
  insert into public.achievements(user_id, mission_id, pt)
    select v_user, m.id, m.pt from public.missions m where m.id = p_mission_id
    on conflict (user_id, mission_id) do nothing returning * into v_award;
  v_created := found;
  if not v_created then
    select * into v_award from public.achievements where user_id = v_user and mission_id = p_mission_id;
  end if;
  select coalesce(sum(pt), 0) into v_balance from public.achievements where user_id = v_user;
  return jsonb_build_object('awarded_now', v_created, 'points', v_award.pt, 'balance', v_balance, 'awarded_at', v_award.achieved_at);
end;
$$;
revoke all on function public.submit_code(text, text) from public, anon;
grant execute on function public.submit_code(text, text) to authenticated;
commit;
