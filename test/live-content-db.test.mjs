import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

const databaseModule = process.env.TOBIRA_PGLITE_MODULE;

test('全マイグレーションを適用し、公開データ・管理操作・既存履歴を検証する', { skip: !databaseModule }, async () => {
  const { PGlite } = await import(pathToFileURL(databaseModule).href);
  const db = new PGlite();
  const folder = new URL('../supabase/migrations/', import.meta.url);
  const admin = '00000000-0000-0000-0000-000000000001';
  const member = '00000000-0000-0000-0000-000000000002';
  const asUser = async (id, role = 'authenticated') => {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    await db.exec(role === 'anon' ? 'set role anon' : 'set role authenticated');
  };
  try {
    // Supabase Auth が与えるロール、テーブル、認証中のユーザーIDを用意する。
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      grant usage on schema auth to anon, authenticated;
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      create table auth.users(id uuid primary key, is_anonymous boolean, raw_user_meta_data jsonb);
      create table auth.identities(user_id uuid references auth.users(id), provider text);
    `);
    for (const file of (await readdir(folder)).filter((name) => name.endsWith('.sql')).sort()) {
      if (file.endsWith('_live_content.sql')) {
        await db.query("insert into auth.users values ($1, false, '{}'), ($2, false, '{}')", [admin, member]);
        await db.query("insert into auth.identities values ($1, 'google')", [member]);
        await db.query('insert into private.admins(user_id) values ($1)', [admin]);
        await db.query("insert into public.achievements(user_id, mission_id, pt, achieved_at) values ($1, 'j_ev', 400, now() - interval '2 months')", [member]);
        await db.exec("insert into private.codes values ('EXISTING', 'j_live', now() + interval '1 day')");
        const migration = await readFile(new URL(file, folder), 'utf8');
        const previousFunction = (await db.query("select pg_get_functiondef('public.submit_code(text,text)'::regprocedure) as definition")).rows[0].definition;
        for (const [setup, cleanup, expected] of [
          ["insert into public.missions(id,title,pt) values ('m_help','既存',5)", "delete from public.missions where id = 'm_help'", /m_help が既に存在/],
          ['create table public.events(id integer)', 'drop table public.events', /追加予定のテーブルが既にあります/],
          ["alter function public.submit_code(text,text) set search_path = 'public'", previousFunction, /submit_code の定義が想定と異なります/],
        ]) {
          await db.exec(setup);
          await assert.rejects(db.exec(migration), expected);
          await db.exec('rollback');
          assert.equal((await db.query("select count(*)::int as n from information_schema.columns where table_schema='public' and table_name='missions' and column_name='category'")).rows[0].n, 0);
          assert.equal((await db.query('select count(*)::int as n from public.achievements')).rows[0].n, 1);
          assert.equal((await db.query('select count(*)::int as n from private.codes')).rows[0].n, 1);
          await db.exec(cleanup);
        }
      }
      await db.exec(await readFile(new URL(file, folder), 'utf8'));
    }
    await asUser('', 'anon');
    assert.equal((await db.query('select * from public.mission_catalog()')).rows.length, 5);
    assert.equal((await db.query('select * from public.events')).rows.length, 0);
    await assert.rejects(db.exec('select public.admin_issue_code(null::text, null::timestamptz)'), /permission denied/);
    await assert.rejects(db.exec('select * from private.codes'), /permission denied/);

    await asUser(member);
    await assert.rejects(db.exec("select public.admin_add_mission('不可', 'join', 10, '')"), /forbidden/);
    assert.equal((await db.query("select public.submit_code('j_live', 'EXISTING') as result")).rows[0].result.balance, 500);

    await asUser(admin);
    await db.exec("select public.admin_add_mission('公開テスト', 'join', 250, '説明')");
    const added = (await db.query("select id from public.mission_catalog() where title = '公開テスト'")).rows[0].id;
    await db.query('select public.admin_feature_mission($1)', [added]);
    assert.equal((await db.query('select featured_mission_id from public.site_settings')).rows[0].featured_mission_id, added);
    const code = (await db.query("select public.admin_issue_code($1, now() + interval '1 day') as code", [added])).rows[0].code;
    assert.match(code, /^[0-9A-F]{12}$/);
    await db.query("select public.admin_add_event('予定', current_date, '12:00', '13:00', 'Cluster', $1)", [added]);
    const eventId = (await db.query('select id from public.events')).rows[0].id;

    await asUser(member);
    const result = (await db.query('select public.submit_code($1, $2) as result', [added, code])).rows[0].result;
    assert.equal(result.balance, 750);
    assert.equal((await db.query('select public.submit_code($1, $2) as result', [added, code])).rows[0].result.awarded_now, false);
    assert.equal((await db.query('select * from public.mission_totals(true)')).rows.some((row) => row.mission_id === 'j_ev'), false);
    const ranking = (await db.query('select * from public.member_ranking(false, false, 30, 0)')).rows;
    assert.equal(Number(ranking[0].points), 750);
    assert.equal(ranking[0].is_me, true);
    assert.deepEqual(Object.keys(ranking[0]).sort(), ['is_me', 'n', 'points', 'position', 'total']);

    await asUser(admin);
    await db.query('select public.admin_archive_mission($1)', [added]);
    await db.query('select public.admin_remove_event($1)', [eventId]);
    assert.equal((await db.query('select * from public.events')).rows.length, 0);
    assert.equal((await db.query('select featured_mission_id from public.site_settings')).rows[0].featured_mission_id, null);
    await asUser(member);
    assert.ok((await db.query('select archived_at from public.mission_catalog() where id = $1', [added])).rows[0].archived_at);
    assert.equal((await db.query('select * from public.achievements')).rows.length, 3);
    assert.equal((await db.query('select public.submit_code($1, $2) as result', [added, code])).rows[0].result.error, 'invalid_event_code');
  } finally {
    await db.close();
  }
});
