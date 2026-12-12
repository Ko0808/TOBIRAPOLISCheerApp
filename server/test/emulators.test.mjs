import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { createApi } from '../dist/api.js';
import { createCodeClaims, hashEventCode } from '../dist/code-claims.js';
import { createFirebaseTokenVerifier } from '../dist/firebase-auth.js';
import { createFirestoreStore } from '../dist/firestore-store.js';

test('Firebase Auth and Firestore award only once on simultaneous submissions', async (t) => {
  const { FIREBASE_AUTH_EMULATOR_HOST: authHost, FIRESTORE_EMULATOR_HOST: dbHost } = process.env;
  assert.match(authHost ?? '', /^127\.0\.0\.1:\d+$/);
  assert.match(dbHost ?? '', /^127\.0\.0\.1:\d+$/);

  const projectId = 'demo-tobirapolis-cheer';
  const firebase = initializeApp({ projectId });
  t.after(() => deleteApp(firebase));
  const auth = getAuth(firebase);
  const db = getFirestore(firebase);
  const secret = 'test-only-secret-for-firebase-emulators';
  const missionId = `event-${randomUUID()}`;
  const code = 'TEST-ONLY-CHEER';
  await db.collection('codeMissions').doc(missionId).set({
    enabled: true, points: 400, startsAt: Date.now() - 1_000, endsAt: Date.now() + 60_000,
    codeHash: hashEventCode(secret, missionId, code),
  });
  const email = `${randomUUID()}@example.test`;
  const password = 'test-only-password';
  const { uid } = await auth.createUser({ email, password, emailVerified: true });
  const signIn = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  assert.equal(signIn.status, 200);
  const { idToken } = await signIn.json();
  const headers = { authorization: `Bearer ${idToken}` };
  const app = createApi({
    claims: createCodeClaims(createFirestoreStore(db), secret),
    verifyToken: createFirebaseTokenVerifier(auth),
  });
  t.after(() => app.close());
  const requests = await Promise.all(Array.from({ length: 8 }, () => app.inject({
    method: 'POST', url: `/api/missions/${missionId}/claims/code`, headers, payload: { code },
  })));
  assert.deepEqual(requests.map((response) => response.statusCode), Array(8).fill(200));
  assert.equal(requests.filter((response) => response.json().awardedNow).length, 1);
  const account = db.collection('pointAccounts').doc(Buffer.from(uid).toString('base64url'));
  assert.equal((await account.get()).data().balance, 400);
  assert.equal((await account.collection('missionAwards').get()).size, 1);
  const summary = await app.inject({ method: 'GET', url: '/api/me/points', headers });
  assert.deepEqual(summary.json(), {
    balance: 400, awards: [{ missionId, points: 400, awardedAt: requests[0].json().awardedAt }],
  });
});
