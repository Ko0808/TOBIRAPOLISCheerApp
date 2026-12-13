import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false,
  envDir: false,
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  plugins: [{
    name: 'title-test',
    load(id) {
      if (id.endsWith('/src/supabase/client.ts')) return 'export const supabase = {};';
      if (id.endsWith('/src/state/AppContext.tsx')) return 'export const app = {}; export function useApp() { return app; }';
    },
  }],
});
after(() => vite.close());
const { app } = await vite.ssrLoadModule('/src/state/AppContext.tsx');
const { initialState } = await vite.ssrLoadModule('/src/state/initialState.ts');
const { createActions } = await vite.ssrLoadModule('/src/state/actions.ts');
const { createSupabasePointsApi } = await vite.ssrLoadModule('/src/supabase/points-api.ts');
const { titleList, rewardLines } = await vite.ssrLoadModule('/src/logic/ranking.ts');
const { MypageScreen } = await vite.ssrLoadModule('/src/screens/MypageScreen.tsx');
const { RewardsScreen } = await vite.ssrLoadModule('/src/screens/RewardsScreen.tsx');
const catalog = [
  ...['j_ev', 'j_live', 'j_moku'].map((id) => ({ id, cat: 'join' })),
  { id: 'v_q', cat: 'voice' },
  { id: 'm_help', cat: 'make' },
].map((mission) => ({ ...mission, title: mission.id, kind: mission.id === 'm_help' ? 'approve' : 'code', archived: false, pt: 100, n: 0, publishedAt: null }));
const rules = [
  ['t_voice', 'よく通る声', 'category', 'voice', 10],
  ['t_face', 'いつもの顔', 'category', 'join', 3],
  ['t_make', 'まちのつくり手', 'category', 'make', 1],
  ['t_thanks', 'たよりにされる人', 'thanks', null, 3],
  ['t_regular', 'TOBIRAPOLISの常連', 'points', null, 5000],
  ['t_guard', '扉の守り手', 'points', null, 20000],
].map(([id, name, metric, category, threshold]) => ({ id, name, metric, category, threshold, description: name }));

// Supabase の通信だけを置き換え、本人の履歴の取得から画面表示まで確認する。
function setup(rows) {
  const st = { ...initialState(), catalog, catalogStatus: 'ready', logged: true, accountId: 'me' };
  const backend = createSupabasePointsApi({
    from(table) {
      assert.equal(table, 'achievements');
      return this;
    },
    select() { return this; },
    eq(column, uid) {
      assert.equal(column, 'user_id');
      assert.equal(uid, 'me');
      return this;
    },
    async order() {
      const data = rows.map(([mission_id, pt]) => ({ mission_id, pt, achieved_at: '2026-12-13T00:00:00Z' }));
      return { data, error: null };
    },
    async rpc(name, args) {
      assert.equal(name, 'submit_code');
      rows.push([args.p_mission_id, 100]);
      const balance = rows.reduce((sum, [, pt]) => sum + pt, 0);
      return { data: { awarded_now: true, points: 100, balance, awarded_at: '2026-12-13T01:00:00Z' } };
    },
  });
  const act = createActions(() => st, (patch) => Object.assign(st, patch), () => true, backend);
  const title = (id) => titleList(st, st.catalog, rules).list.find((item) => item.id === id);
  function render(screen) {
    Object.assign(app, { st, act, reward: rewardLines(st.pt, rules), titles: titleList(st, st.catalog, rules), titlesStatus: 'ready', wide: true });
    return renderToStaticMarkup(createElement(screen));
  }
  return { st, act, title, render };
}

test('読み込み中・取得失敗・達成なしを区別する', async () => {
  const { st, act, title, render } = setup([]);
  assert.match(render(MypageScreen), /称号　読み込み中/);
  assert.doesNotMatch(render(RewardsScreen), /0 \/ 3/);
  st.pointsStatus = 'error';
  assert.match(render(RewardsScreen), /再読み込み/);
  assert.doesNotMatch(render(MypageScreen), /未取得/);
  await act.refreshPoints();
  assert.match(render(MypageScreen), /称号　未取得/);
  assert.equal(titleList(st, st.catalog, rules).current, null);
  assert.equal(title('t_voice').progText, '0 / 10');
  assert.equal(title('t_thanks').progText, '0 / 3');
});

test('参加の3件目で「いつもの顔」を取得し、感想フォームは参加に含めない', async () => {
  const rows = [['j_ev', 400], ['j_live', 100], ['v_q', 100]];
  const { act, title, render } = setup(rows);
  await act.refreshPoints();
  assert.equal(title('t_face').progText, '2 / 3');
  assert.match(render(RewardsScreen), /2 \/ 3/);
  rows.push(['j_moku', 100]);
  await act.refreshPoints();
  assert.equal(title('t_face').got, true);
  assert.match(render(MypageScreen), /称号　いつもの顔/);
});

test('履歴の読み込み前にコードが通っても、過去の達成を含めて称号を判定する', async () => {
  const { st, act, title } = setup([['j_ev', 400], ['j_live', 100]]);
  act.challenge('j_moku');
  st.code = 'TEST';
  act.finish('j_moku');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(st.pointsStatus, 'ready');
  assert.equal(title('t_face').got, true);
  assert.equal(st.history.length, 3);
});

test('承認済みの手伝いを1件ずつ数え、通知と二重に加算しない', async () => {
  const rows = [['help_a', 100], ['help_b', 200]];
  const { st, act, title } = setup(rows);
  st.helpNotifications = [{ id: 'a' }, { id: 'b' }];
  await act.refreshPoints();
  assert.equal(title('t_make').got, true);
  assert.equal(title('t_thanks').progText, '2 / 3');
  assert.equal(st.count.m_help, undefined);
  rows.push(['help_c', 4700]);
  await act.refreshPoints();
  assert.equal(title('t_thanks').got, true);
  assert.equal(title('t_regular').got, true);
  assert.equal(title('t_guard').got, false);
  act.syncAccount(null);
  assert.equal(titleList(st, st.catalog, rules).current, null);
});
