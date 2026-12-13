-- 12-13 レビューを受けた管理画面の直し
-- 1. 参加者一覧に「来た日数」を出す（同じ日に何度開いても1日。日付は日本時間で区切る）。2日以上ならリピートしている人
-- 2. 手伝いの申請に、成果物のリンク（Googleドライブのフォルダなど）を付けられるようにする
-- 3. お礼の承認で、申請した人の達成数・これまで承認された手伝いの数・リンクを見られるようにする

-- 1. 参加者一覧。返す列が増えるので作り直す
drop function if exists public.admin_participants();
create function public.admin_participants()
returns table (id uuid, name text, google boolean, ref text, ach bigint, pt bigint, first_opened timestamptz, last_opened timestamptz, visit_days bigint)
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
    (select count(distinct (vi.opened_at at time zone 'Asia/Tokyo')::date) from public.visits vi where vi.user_id = pr.id)
  from public.profiles pr left join auth.users u on u.id = pr.id
  order by 5 desc, 8 desc nulls last;
end;
$$;
revoke all on function public.admin_participants() from public, anon;
grant execute on function public.admin_participants() to authenticated;

-- 2. 成果物のリンク。https で始まる500文字までだけ受け付ける
alter table private.help_requests add column if not exists link text
  check (link is null or (length(link) <= 500 and link ~ '^https://[^[:space:]]+$'));

create function public.submit_help_request(p_id uuid, p_description text, p_link text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_link text := nullif(btrim(coalesce(p_link, '')), '');
begin
  if v_link is not null and (length(v_link) > 500 or v_link !~ '^https://[^[:space:]]+$') then raise exception 'invalid_link'; end if;
  perform public.submit_help_request(p_id, p_description);
  if v_link is not null then
    update private.help_requests set link = v_link where id = p_id and user_id = auth.uid() and approved_at is null;
  end if;
end;
$$;
revoke all on function public.submit_help_request(uuid, text, text) from public, anon;
grant execute on function public.submit_help_request(uuid, text, text) to authenticated;

-- 3. お礼の承認の一覧。返す列が増えるので作り直す
drop function if exists public.admin_help_requests();
create function public.admin_help_requests()
returns table (id uuid, name text, description text, created_at timestamptz, link text, user_id uuid, ach bigint, helps_approved bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query select r.id,
    coalesce(nullif(btrim(u.raw_user_meta_data->>'display_name'), ''), u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '名前なし'),
    r.description, r.created_at, r.link, r.user_id,
    (select count(*) from public.achievements a where a.user_id = r.user_id),
    (select count(*) from private.help_requests h where h.user_id = r.user_id and h.approved_at is not null)
    from private.help_requests r join auth.users u on u.id = r.user_id
    where r.approved_at is null order by r.created_at, r.id;
end;
$$;
revoke all on function public.admin_help_requests() from public, anon;
grant execute on function public.admin_help_requests() to authenticated;
