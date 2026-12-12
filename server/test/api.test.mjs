import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApi } from '../dist/api.js';
import { createCodeClaims, hashEventCode } from '../dist/code-claims.js';

const secret = 'test-only-secret-for-an-in-memory-store';
const code = 'TEST-CHEER-1234';
const missionId = 'j_ev';
const path = '/api/missions/j_ev/claims/code';
const now = () => 2_000;
const user = (token) => ({ authorization: `Bearer ${token}` });

function setup(t) {
  const missions = new Map([[missionId, {
    enabled: true, points: 400, startsAt: 1_000, endsAt: 3_000,
    codeHash: hashEventCode(secret, missionId, code),
  }]]);
  const awards = new Map();
  const balances = new Map();
  const store = {
    async getPoints(userId) {
      const award = awards.get(`${userId}:${missionId}`);
      return { balance: balances.get(userId) ?? 0, awards: award ? [{ missionId, points: award.points, awardedAt: award.awardedAt }] : [] };
    },
    async updateClaim(userId, id, decide) {
      const key = `${userId}:${id}`;
      const change = decide({ balance: balances.get(userId) ?? 0, award: awards.get(key), mission: missions.get(id) });
      if (change.award) {
        awards.set(key, change.award);
        balances.set(userId, change.result.balance);
      }
      return change.result;
    },
  };
  const identities = new Map([
    ['first', { userId: 'first', emailVerified: true }],
    ['second', { userId: 'second', emailVerified: true }],
    ['unverified', { userId: 'unverified', emailVerified: false }],
  ]);
  const app = createApi({ claims: createCodeClaims(store, secret, now), verifyToken: async (token) => identities.get(token) ?? null });
  t.after(() => app.close());
  const submit = (token, payload = { code }) => app.inject({ method: 'POST', url: path, headers: token ? user(token) : {}, payload });
  const balance = (token) => app.inject({ method: 'GET', url: '/api/me/points', headers: user(token) });
  return { submit, balance, missions };
}

test('requires a verified sign-in and rejects invalid input and expired or wrong codes', async (t) => {
  const { submit, balance, missions } = setup(t);
  assert.equal((await submit()).statusCode, 401);
  assert.equal((await submit('invalid')).statusCode, 401);
  assert.equal((await submit('unverified')).statusCode, 403);
  assert.equal((await submit('first', { code: 1234 })).statusCode, 400);
  assert.equal((await submit('first', { code, points: 999 })).statusCode, 400);
  assert.equal((await submit('first', { code: 'WRONG-CODE' })).json().error, 'invalid_event_code');
  missions.get(missionId).endsAt = now();
  assert.equal((await submit('first')).json().error, 'invalid_event_code');
  assert.equal((await balance('first')).json().balance, 0);
});

test('awards the server-defined points once per account and replays the original receipt after expiry', async (t) => {
  const { submit, balance, missions } = setup(t);
  const result = await submit('first', { code: ` ${code.toLowerCase()} ` });
  assert.equal(result.headers['cache-control'], 'no-store');
  assert.deepEqual(result.json(), { awardedNow: true, points: 400, balance: 400, awardedAt: now() });
  assert.equal((await balance('second')).json().balance, 0);
  assert.equal((await submit('second')).json().awardedNow, true);
  missions.get(missionId).endsAt = now();
  assert.deepEqual((await submit('first')).json(), { ...result.json(), awardedNow: false });
  assert.equal((await submit('first', { code: 'OTHER-CODE' })).statusCode, 409);
  assert.equal((await balance('first')).json().balance, 400);
  assert.deepEqual((await balance('first')).json().awards, [{ missionId, points: 400, awardedAt: now() }]);
  assert.equal((await balance('second')).json().balance, 400);
});
