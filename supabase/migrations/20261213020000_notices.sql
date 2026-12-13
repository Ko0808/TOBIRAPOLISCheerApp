-- 公開するお知らせ。書き込みは管理者用の関数に限定する。
create table public.notices (
  id bigint generated always as identity primary key,
  title text not null check (length(btrim(title)) between 1 and 40),
  body text not null check (length(body) <= 300),
  created_at timestamptz not null default now()
);
alter table public.notices enable row level security;
revoke all on public.notices from public, anon, authenticated;
grant select on public.notices to anon, authenticated;
create policy notices_read on public.notices for select to anon, authenticated using (true);

create function public.admin_publish_notice(p_title text, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  insert into public.notices(title, body) values (btrim(p_title), p_body);
end;
$$;
revoke all on function public.admin_publish_notice(text, text) from public, anon;
grant execute on function public.admin_publish_notice(text, text) to authenticated;
