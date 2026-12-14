-- 12-14 確かめ方を3つ足す（台本5段の「フォロー」「URLを貼る」「ご意見箱」）
--   link : 公式アカウントなどのリンクを開いたら記録する（開いたかまでは確かめない。お金をかけずに行動を見るため）
--   url  : ハッシュタグ付きの投稿や作品の URL を貼ったら記録する（https で始まる500字まで）
--   form : ご意見箱。1〜1000字の文を送ったら記録する
-- 記録は今の achievements に1人1回で入る（コードと同じ）。貼った URL とご意見の文は private.mission_submissions に残し、管理者だけが読める。
-- 今ある submit_code・手伝いの承認・コードの表には手を入れない。
begin;

-- 1. ミッションの種類と、link のときに開く先
alter table public.missions drop constraint if exists missions_kind_check;
alter table public.missions add constraint missions_kind_check check (kind in ('code', 'approve', 'link', 'url', 'form'));
alter table public.missions add column if not exists link text
  check (link is null or (length(link) <= 500 and link ~ '^https://[^[:space:]]+$'));

-- 2. 貼った URL とご意見の文
create table private.mission_submissions (
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_id text not null references public.missions(id),
  kind text not null check (kind in ('link', 'url', 'form')),
  body text not null default '' check (length(body) <= 1000),
  created_at timestamptz not null default now(),
  primary key (user_id, mission_id)
);

-- 3. 一覧に link を足すので作り直す（返す列が変わるため drop してから作る）
drop function if exists public.mission_catalog();
create function public.mission_catalog()
returns table (id text, title text, pt integer, category text, kind text, description text, instructions text,
               published_at timestamptz, archived_at timestamptz, link text)
language sql stable security invoker set search_path = '' as $$
  select m.id, m.title, m.pt, m.category, m.kind, m.description, m.instructions, m.published_at, m.archived_at, m.link
  from public.missions m
  where m.published_at is not null and m.kind is not null
  order by m.published_at desc, m.id;
$$;
revoke all on function public.mission_catalog() from public, anon, authenticated;
grant execute on function public.mission_catalog() to anon, authenticated;

-- 4. 3つの確かめ方の記録。返す形は submit_code と同じ
create function public.submit_mission(p_mission_id text, p_value text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_kind text;
  v_value text := btrim(coalesce(p_value, ''));
  v_award public.achievements%rowtype;
  v_created boolean;
  v_balance bigint;
begin
  if v_user is null or not exists (
    select 1 from auth.users u where u.id = v_user and u.is_anonymous = false
      and exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'google')
  ) then
    raise exception 'sign_in_required';
  end if;
  select m.kind into v_kind from public.missions m
    where m.id = p_mission_id and m.kind in ('link', 'url', 'form') and m.published_at is not null and m.archived_at is null
    for share;
  if not found then return jsonb_build_object('error', 'mission_not_found'); end if;
  if v_kind = 'link' then v_value := '';
  elsif v_kind = 'url' and (length(v_value) > 500 or v_value !~ '^https://[^[:space:]]+$') then
    return jsonb_build_object('error', 'invalid_url');
  elsif v_kind = 'form' and char_length(v_value) not between 1 and 1000 then
    return jsonb_build_object('error', 'invalid_text');
  end if;
  insert into public.achievements(user_id, mission_id, pt)
    select v_user, m.id, m.pt from public.missions m where m.id = p_mission_id
    on conflict (user_id, mission_id) do nothing returning * into v_award;
  v_created := found;
  if v_created then
    insert into private.mission_submissions(user_id, mission_id, kind, body) values (v_user, p_mission_id, v_kind, v_value)
    on conflict (user_id, mission_id) do nothing;
  else
    select * into v_award from public.achievements where user_id = v_user and mission_id = p_mission_id;
  end if;
  select coalesce(sum(pt), 0) into v_balance from public.achievements where user_id = v_user;
  return jsonb_build_object('awarded_now', v_created, 'points', v_award.pt, 'balance', v_balance, 'awarded_at', v_award.achieved_at);
end;
$$;
revoke all on function public.submit_mission(text, text) from public, anon;
grant execute on function public.submit_mission(text, text) to authenticated;

-- 5. 管理画面から種類を選んで足す（今の4つの引数の版はそのまま残す。こちらは6つの引数）
create function public.admin_add_mission(p_title text, p_category text, p_points integer, p_description text, p_kind text, p_link text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_link text := nullif(btrim(coalesce(p_link, '')), '');
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if coalesce(char_length(btrim(p_title)), 0) not between 1 and 120
     or p_category is null or p_category not in ('start', 'join', 'voice', 'make', 'buy')
     or p_points is null or p_points not between 1 and 100000
     or coalesce(char_length(p_description), 0) > 2000
     or p_kind is null or p_kind not in ('code', 'link', 'url', 'form')
     or (p_kind = 'link' and (v_link is null or length(v_link) > 500 or v_link !~ '^https://[^[:space:]]+$'))
  then raise exception 'invalid_input'; end if;
  insert into public.missions(id, category, title, pt, kind, description, instructions, published_at, link)
  values ('m_' || gen_random_uuid()::text, p_category, btrim(p_title), p_points, p_kind,
          btrim(coalesce(p_description, '')),
          case p_kind when 'code' then '運営が配るコード' when 'link' then 'リンクを開いたら記録'
            when 'url' then '投稿や作品のURLを貼る' else 'ご意見を送ったら記録' end,
          now(), case when p_kind = 'link' then v_link end);
end;
$$;

-- 6. 公開の終了を、足した3つの種類にも使えるようにする（手伝いの承認だけは終了できないまま）
create or replace function public.admin_archive_mission(p_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.missions set archived_at = now() where id = p_id and kind in ('code', 'link', 'url', 'form') and archived_at is null;
  if not found then raise exception 'mission_not_found'; end if;
  update public.site_settings set featured_mission_id = null where featured_mission_id = p_id;
end;
$$;

-- 7. 届いた URL とご意見（新しい順、500件まで）
create function public.admin_submissions()
returns table (user_id uuid, name text, mission_id text, title text, kind text, body text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query
  select s.user_id,
    coalesce(nullif(btrim(u.raw_user_meta_data->>'display_name'), ''), u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '名前なし'),
    s.mission_id, m.title, s.kind, s.body, s.created_at
  from private.mission_submissions s
  join public.missions m on m.id = s.mission_id
  left join auth.users u on u.id = s.user_id
  where s.kind in ('url', 'form')
  order by s.created_at desc
  limit 500;
end;
$$;
revoke all on function public.admin_add_mission(text, text, integer, text, text, text), public.admin_submissions() from public, anon;
grant execute on function public.admin_add_mission(text, text, integer, text, text, text), public.admin_submissions() to authenticated;

commit;
