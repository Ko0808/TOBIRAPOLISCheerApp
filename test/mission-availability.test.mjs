import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

// 実際の一覧と詳細を描画する。認証と通信だけをローカルの代役に置き換える。
const vite = await createServer({
  configFile: false,
  envDir: false,
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  plugins: [{
    name: 'mission-test',
    load(id) {
      if (id.endsWith('/src/supabase/client.ts')) return 'export let supabase; export function connect(client) { supabase = client; }';
      if (id.endsWith('/src/state/AppContext.tsx')) return 'export const app = {}; export function useApp() { return app; }';
    },
  }],
});
after(() => vite.close());
const { connect } = await vite.ssrLoadModule('/src/supabase/client.ts');
const { app } = await vite.ssrLoadModule('/src/state/AppContext.tsx');
const { initialState } = await vite.ssrLoadModule('/src/state/initialState.ts');
const { createActions } = await vite.ssrLoadModule('/src/state/actions.ts');
const { decorate, listMissions } = await vite.ssrLoadModule('/src/logic/missions.ts');
const { MissionDetail } = await vite.ssrLoadModule('/src/screens/MissionDetail.tsx');
const { MissionsScreen } = await vite.ssrLoadModule('/src/screens/MissionsScreen.tsx');
const { MissionRow } = await vite.ssrLoadModule('/src/components/MissionRow.tsx');

const catalog = ['j_ev', 'j_live', 'j_moku', 'v_q', 'm_help'].map((id, order) => ({
  id, order, title: id, cat: id === 'm_help' ? 'make' : 'join', kind: id === 'm_help' ? 'approve' : 'code',
  desc: '', url: '', site: '', how: '', pt: 100, n: 0, limit: 1, archived: false, publishedAt: null,
}));

function setup(logged = true) {
  connect({});
  const st = { ...initialState(), catalog, catalogStatus: 'ready', pointsStatus: 'ready', logged, accountId: logged ? 'test-user' : null };
  const claims = [];
  const backend = {
    async getPoints() { return { awards: [], balance: 0 }; },
    async claimCode(uid, id, code) {
      claims.push({ uid, id, code });
      return { awardedNow: true, balance: 100, points: 100, awardedAt: 0 };
    },
  };
  const act = createActions(() => st, (patch) => Object.assign(st, patch), () => true, backend);
  Object.assign(app, { st, act, wide: true });
  function render(id) {
    const m = decorate(catalog.find((item) => item.id === id), st);
    const row = renderToStaticMarkup(createElement(MissionRow, { m }));
    const detail = renderToStaticMarkup(createElement(MissionDetail, { m }));
    return { row, detail };
  }
  return { st, act, render, claims };
}

for (const id of ['v_q', 'j_live', 'j_moku', 'j_ev']) {
  test(`Supabase ${id} は開始前・入力中・達成後に準備中と表示されない`, async () => {
    const { st, act, render, claims } = setup();
    const before = render(id);
    assert.match(before.row, /チャレンジ/);
    assert.match(before.detail, /コードを入力する/);
    assert.doesNotMatch(before.row + before.detail, /準備中/);
    act.challenge(id);
    const started = render(id);
    assert.match(started.detail, /id="report-code"/);
    assert.doesNotMatch(started.row + started.detail, /準備中/);
    st.code = 'TEST';
    act.finish(id);
    await Promise.resolve();
    assert.deepEqual(claims, [{ uid: 'test-user', id, code: 'TEST' }]);
    const done = render(id);
    assert.match(done.detail, /達成しました/);
    assert.doesNotMatch(done.row + done.detail, /準備中|report-code|コードを入力する/);
  });
}


test('未公開のミッションのコードは送れない', async () => {
  const { st, act, claims } = setup();
  st.stage.v_box = 'started';
  st.code = 'CODE';
  await act.finish('v_box');
  assert.deepEqual(claims, []);
});

test('手伝い申請とゲストのログイン導線を維持する', () => {
  const { detail } = setup().render('m_help');
  assert.match(detail, /手伝いを申請する/);
  assert.doesNotMatch(detail, /コードを入力する/);
  const { act, st, render } = setup(false);
  assert.equal(render('m_help').detail.match(/ログインして申請/g)?.length, 1);
  assert.doesNotMatch(render('m_help').detail, /ログインしてチャレンジ/);
  assert.match(render('v_q').detail, /ログインしてチャレンジ/);
  act.challenge('m_help');
  assert.equal(st.view, 'login');
  assert.equal(st.pendingId, 'm_help');
  act.syncAccount({ id: 'test-user', verified: true, name: '利用者', email: '', avatar: '' });
  assert.equal(st.view, 'missions');
  assert.equal(st.sel, 'm_help');
  assert.match(render('m_help').detail, /手伝いを申請する/);
});

test('詳細を開いた後に画面の幅を変えても入力中のフォームが残る', () => {
  const { st, act } = setup();
  act.challenge('v_q');
  st.code = 'INPUT';
  const missions = catalog.map((mission) => decorate(mission, st));
  Object.assign(app, { missions, list: listMissions(missions, st), counts: {},
    byId: Object.fromEntries(missions.map((mission) => [mission.id, mission])) });
  for (const [view, wide] of [['missions', false], ['detail', true]]) {
    st.view = view;
    app.wide = wide;
    assert.match(renderToStaticMarkup(createElement(MissionsScreen)), /id="report-code"[^>]+value="INPUT"/);
  }
  act.goBack();
  assert.equal(st.sel, null);
});
