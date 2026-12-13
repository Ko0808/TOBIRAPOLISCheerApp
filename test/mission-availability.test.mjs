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
const { mockMissions } = await vite.ssrLoadModule('/src/data/index.ts');
const { decorate, startProgress } = await vite.ssrLoadModule('/src/logic/missions.ts');
const { MissionDetail } = await vite.ssrLoadModule('/src/screens/MissionDetail.tsx');
const { MissionRow } = await vite.ssrLoadModule('/src/components/MissionRow.tsx');

function setup(mode, logged = true) {
  connect(mode === 'supabase' ? {} : null);
  const st = { ...initialState(mode !== 'demo'), pointsStatus: 'ready', logged, accountId: logged ? 'test-user' : null };
  const claims = [];
  const backend = {
    async claimCode(uid, id, code) {
      claims.push({ uid, id, code });
      return { awardedNow: true, balance: 100, points: 100, awardedAt: 0 };
    },
  };
  const act = createActions(() => st, (patch) => Object.assign(st, patch), () => true, mode === 'demo' ? null : backend);
  Object.assign(app, { st, act, wide: true });
  function render(id) {
    const m = decorate(mockMissions.find((item) => item.id === id), st, startProgress(mockMissions, st).clear);
    const row = renderToStaticMarkup(createElement(MissionRow, { m }));
    const detail = renderToStaticMarkup(createElement(MissionDetail, { m }));
    return { row, detail };
  }
  return { st, act, render, claims };
}

for (const id of ['v_q', 'j_live', 'j_moku', 'j_ev']) {
  test(`Supabase ${id} は開始前・入力中・達成後に準備中と表示されない`, async () => {
    const { st, act, render, claims } = setup('supabase');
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

test('未対応のミッションは開始状態が残っていても入力・送信できない', () => {
  for (const [mode, id] of [['firebase', 'v_q'], ['supabase', 'v_box']]) {
    const { st, act, render, claims } = setup(mode);
    act.challenge(id);
    assert.match(st.toast, /準備中/);
    st.stage[id] = 'started';
    st.code = 'TEST';
    const { row, detail } = render(id);
    assert.match(row, /準備中/);
    assert.match(detail, /準備中/);
    assert.doesNotMatch(detail, /report-code|report-op|コードを入力する/);
    act.finish(id);
    assert.equal(claims.length, 0);
  }
});

test('手伝い申請の専用フォームとゲストのログイン導線を維持する', () => {
  const { row, detail } = setup('supabase').render('m_help');
  assert.match(detail, /手伝いを申請する/);
  assert.doesNotMatch(row + detail, /準備中|コードを入力する|未開放/);
  const guest = setup('supabase', false);
  assert.match(guest.render('m_help').detail, /ログインして申請/);
  assert.match(guest.render('v_q').detail, /ログインしてチャレンジ/);
  guest.act.challenge('v_q');
  assert.equal(guest.st.view, 'login');
  assert.equal(guest.st.pendingId, 'v_q');
});

test('Firebase の会場コードとデモの報告フォームを維持する', () => {
  const firebase = setup('firebase');
  firebase.act.challenge('j_ev');
  assert.match(firebase.render('j_ev').detail, /report-code/);
  const demo = setup('demo');
  demo.act.challenge('v_box');
  assert.match(demo.render('v_box').detail, /report-op/);
  assert.match(demo.render('m_help').detail, /はじめの一歩をすべて達成/);
});
