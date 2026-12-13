-- YOUR_ADMIN_USER_ID を Google 連携済みの管理者の UUID に置き換えてください。
-- テストは最後にロールバックされ、申請・ポイント・お礼は残りません。
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'YOUR_ADMIN_USER_ID', true);
select set_config('request.jwt.claims', '{"sub":"YOUR_ADMIN_USER_ID","role":"authenticated"}', true);

do $$
declare
  v_id uuid := gen_random_uuid();
  v_count integer;
begin
  if not public.is_admin() then raise exception '管理者の認証を確認できません'; end if;
  perform public.submit_help_request(v_id, 'テスト用の手伝い');
  -- 同じ申請の再送は1件のまま。
  perform public.submit_help_request(v_id, 'テスト用の手伝い');
  select count(*) into v_count from public.admin_help_requests() where id = v_id;
  if v_count <> 1 then raise exception '申請の重複防止に失敗'; end if;
  perform public.admin_approve_help(v_id, 123, 'テストのお礼');
  begin
    perform public.admin_approve_help(v_id, 123, 'テストのお礼');
    raise exception '二重承認を防げませんでした';
  exception when raise_exception then
    if sqlerrm <> 'already_approved' then raise; end if;
  end;
  select count(*) into v_count from public.achievements where mission_id = 'help_' || v_id::text and pt = 123;
  if v_count <> 1 then raise exception 'ポイント付与の確認に失敗'; end if;
  select count(*) into v_count from public.my_help_notifications() where id = v_id and points = 123 and thanks = 'テストのお礼';
  if v_count <> 1 then raise exception 'お礼の通知の確認に失敗'; end if;
end;
$$;
rollback;
select 'すべての確認に成功しました。テストデータは残っていません。' as result;
