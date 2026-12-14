begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

-- 適用前に既存オブジェクトとの衝突や想定外の関数定義を確認する。
do $preflight$
declare
  unexpected text;
  actual_body text;
begin
  if to_regclass('public.missions') is null
     or to_regclass('public.achievements') is null
     or to_regclass('private.codes') is null
     or to_regclass('private.code_attempt_limits') is null
     or to_regprocedure('public.is_admin()') is null then
    raise exception '必要な既存テーブル・関数がありません。先行マイグレーションを確認してください。';
  end if;

  select string_agg(column_name, ', ' order by column_name) into unexpected
  from information_schema.columns
  where table_schema = 'public' and table_name = 'missions'
    and column_name in ('category', 'kind', 'description', 'instructions', 'published_at', 'archived_at');
  if unexpected is not null then
    raise exception 'missions に追加予定の列が既にあります: %', unexpected;
  end if;

  if to_regclass('public.events') is not null
     or to_regclass('public.site_settings') is not null
     or to_regclass('public.title_rules') is not null then
    raise exception '追加予定のテーブルが既にあります。適用状況を確認してください。';
  end if;

  select string_agg(distinct p.proname, ', ' order by p.proname) into unexpected
  from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('mission_catalog', 'admin_add_mission', 'admin_archive_mission',
      'admin_feature_mission', 'admin_issue_code', 'admin_add_event', 'admin_remove_event',
      'mission_totals', 'member_ranking')
    -- The earlier admin review migration defines a separate three-argument overload.
    and p.oid is distinct from to_regprocedure('public.admin_issue_code(text,text,integer)');
  if unexpected is not null then
    raise exception '追加予定の関数が既にあります: %', unexpected;
  end if;

  if exists (select 1 from public.missions where id = 'm_help') then
    raise exception 'm_help が既に存在します。上書きせず停止しました。';
  end if;

  select p.prosrc into actual_body from pg_catalog.pg_proc p
  join pg_catalog.pg_language l on l.oid = p.prolang
  where p.oid = to_regprocedure('public.submit_code(text,text)')
    and p.prosecdef and l.lanname = 'plpgsql'
    and p.proconfig @> array['search_path=""'];
  if actual_body is null or btrim(replace(actual_body, chr(13), '')) <> btrim(replace($expected$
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
$expected$, chr(13), '')) then
    raise exception 'submit_code の定義が想定と異なります。上書きせず停止しました。';
  end if;
end;
$preflight$;

alter table public.missions
  add column category text not null default 'make' check (category in ('start', 'join', 'voice', 'make', 'buy', 'daily')),
  add column kind text check (kind in ('code', 'approve')),
  add column description text not null default '',
  add column instructions text not null default '',
  add column published_at timestamptz,
  add column archived_at timestamptz;

-- Keep the existing mission IDs, point values, codes and achievements.
update public.missions set category = case when id = 'v_q' then 'voice' else 'join' end,
  kind = 'code', published_at =  '-infinity',
  instructions = case id when 'j_ev' then '会場で配るコード'
    when 'j_live' then '配信中に出すコード' when 'j_moku' then 'VCで配るコード'
    else '回答の最後に出るコード' end
where id in ('j_ev', 'j_live', 'j_moku', 'v_q');

insert into public.missions(id, title, pt, kind, description, instructions, published_at)
values ('m_help', '手伝った内容を申請する', 1, 'approve',
        '手伝った内容を申請すると、運営が確認してポイントとお礼を届けます。',
        '運営が確認して承認', '-infinity');

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  day date not null,
  starts_at time not null,
  ends_at time check (ends_at is null or ends_at > starts_at),
  place text not null default '' check (char_length(place) <= 160),
  mission_id text references public.missions(id)
);
create index events_day_start on public.events(day, starts_at);

create table public.site_settings (
  singleton boolean primary key default true check (singleton),
  featured_mission_id text references public.missions(id)
);
insert into public.site_settings default values;

create table public.title_rules (
  id text primary key,
  name text not null,
  description text not null,
  metric text not null check (metric in ('category', 'thanks', 'points')),
  category text,
  threshold integer not null check (threshold > 0),
  position integer not null unique,
  check ((metric = 'category') = (category is not null))
);
insert into public.title_rules(id, name, description, metric, category, threshold, position) values
  ('t_open', '扉をひらいた人', 'はじめの一歩を1つ達成する', 'category', 'start', 1, 1),
  ('t_voice', 'よく通る声', '声を届けるを10回達成する', 'category', 'voice', 10, 2),
  ('t_face', 'いつもの顔', '参加するを3回達成する', 'category', 'join', 3, 3),
  ('t_make', 'まちのつくり手', '作る・手伝うを1回達成する', 'category', 'make', 1, 4),
  ('t_thanks', 'たよりにされる人', 'お礼を3回受け取る', 'thanks', null, 3, 5),
  ('t_regular', 'TOBIRAPOLISの常連', '累計5,000に届く', 'points', null, 5000, 6),
  ('t_guard', '扉の守り手', '累計20,000に届く', 'points', null, 20000, 7);

alter table public.events enable row level security;
alter table public.site_settings enable row level security;
alter table public.title_rules enable row level security;
revoke all on public.events, public.site_settings, public.title_rules from public, anon, authenticated;
grant select on public.events, public.site_settings, public.title_rules to anon, authenticated;
create policy events_read on public.events for select to anon, authenticated using (true);
create policy settings_read on public.site_settings for select to anon, authenticated using (true);
create policy title_rules_read on public.title_rules for select to anon, authenticated using (true);

create function public.mission_catalog()
returns table (id text, title text, pt integer, category text, kind text, description text, instructions text,
               published_at timestamptz, archived_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select m.id, m.title, m.pt, m.category, m.kind, m.description, m.instructions, m.published_at, m.archived_at
  from public.missions m
  where m.published_at is not null and m.kind is not null
  order by m.published_at desc, m.id;
$$;

create function public.admin_add_mission(p_title text, p_category text, p_points integer, p_description text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if coalesce(char_length(btrim(p_title)), 0) not between 1 and 120
     or p_category is null or p_category not in ('start', 'join', 'voice', 'make', 'buy')
     or p_points is null or p_points not between 1 and 100000
     or coalesce(char_length(p_description), 0) > 2000 then raise exception 'invalid_input'; end if;
  insert into public.missions(id, category, title, pt, kind, description, instructions, published_at)
  values ('m_' || gen_random_uuid()::text, p_category, btrim(p_title), p_points, 'code',
          btrim(coalesce(p_description, '')), '運営が配るコード', now());
end;
$$;

create function public.admin_archive_mission(p_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.missions set archived_at = now() where id = p_id and kind = 'code' and archived_at is null;
  if not found then raise exception 'mission_not_found'; end if;
  update public.site_settings set featured_mission_id = null where featured_mission_id = p_id;
end;
$$;

create function public.admin_feature_mission(p_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_id is not null then
    perform 1 from public.missions where id = p_id and published_at is not null and archived_at is null for share;
    if not found then raise exception 'mission_not_found'; end if;
  end if;
  update public.site_settings set featured_mission_id = p_id where singleton = true;
end;
$$;

create function public.admin_issue_code(p_mission_id text, p_valid_until timestamptz)
returns text language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_valid_until is null or p_valid_until <= now() then raise exception 'invalid_expiry'; end if;
  perform 1 from public.missions where id = p_mission_id and kind = 'code' and published_at is not null and archived_at is null for share;
  if not found then raise exception 'mission_not_found'; end if;
  loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
    insert into private.codes(code, mission_id, valid_until) values (v_code, p_mission_id, p_valid_until)
      on conflict (code) do nothing;
    if found then return v_code; end if;
  end loop;
end;
$$;

create function public.admin_add_event(p_title text, p_day date, p_start time, p_end time, p_place text, p_mission_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_mission_id is not null then
    perform 1 from public.missions where id = p_mission_id and published_at is not null and archived_at is null for share;
    if not found then raise exception 'mission_not_found'; end if;
  end if;
  insert into public.events(title, day, starts_at, ends_at, place, mission_id)
    values (btrim(p_title), p_day, p_start, p_end, btrim(coalesce(p_place, '')), p_mission_id);
end;
$$;

create function public.admin_remove_event(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  delete from public.events where id = p_id;
end;
$$;

create function public.mission_totals(p_month boolean)
returns table (mission_id text, title text, category text, n bigint)
language sql stable security definer set search_path = '' as $$
  select m.id, m.title, m.category, count(a.id)
  from public.achievements a
  join public.missions m on m.id = case when left(a.mission_id, 5) = 'help_' then 'm_help' else a.mission_id end
  where not p_month or a.achieved_at >= (date_trunc('month', now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo')
  group by m.id, m.title, m.category;
$$;

-- Public rankings do not expose names, account IDs or contact information.
create function public.member_ranking(p_month boolean, p_by_count boolean, p_limit integer, p_offset integer)
returns table ("position" bigint, points bigint, n bigint, is_me boolean, total bigint)
language sql stable security definer set search_path = '' as $$
  with totals as (
    select a.user_id, sum(a.pt) as points, count(*) as n
    from public.achievements a join auth.users u on u.id = a.user_id and not u.is_anonymous
    where not p_month or a.achieved_at >= (date_trunc('month', now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo')
    group by a.user_id
  ), ranked as (
    select *, row_number() over (order by case when p_by_count then n else points end desc, user_id) as rank_position,
      count(*) over () as total
    from totals
  )
  select rank_position, points, n, coalesce(user_id = (select auth.uid()), false), total from ranked
  order by rank_position limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$$;

revoke all on function public.mission_catalog(), public.mission_totals(boolean), public.member_ranking(boolean, boolean, integer, integer)
  from public, anon, authenticated;
grant execute on function public.mission_catalog(), public.mission_totals(boolean), public.member_ranking(boolean, boolean, integer, integer)
  to anon, authenticated;
revoke all on function public.admin_add_mission(text, text, integer, text), public.admin_archive_mission(text),
  public.admin_feature_mission(text), public.admin_issue_code(text, timestamptz),
  public.admin_add_event(text, date, time, time, text, text), public.admin_remove_event(uuid)
  from public, anon, authenticated;
grant execute on function public.admin_add_mission(text, text, integer, text), public.admin_archive_mission(text),
  public.admin_feature_mission(text), public.admin_issue_code(text, timestamptz),
  public.admin_add_event(text, date, time, time, text, text), public.admin_remove_event(uuid)
  to authenticated;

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
  -- Serialize claims and archival for this mission. Earlier codes stay in the ledger.
  perform 1 from public.missions m
    where m.id = p_mission_id and m.kind = 'code' and m.published_at is not null and m.archived_at is null
    for share;
  if not found then return jsonb_build_object('error', 'invalid_event_code'); end if;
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

commit;
