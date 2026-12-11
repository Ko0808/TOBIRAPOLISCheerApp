import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { hashEventCode } from '../dist/code-claims.js';

const projectId = 'demo-tobirapolis-cheer';
if (process.env.GOOGLE_CLOUD_PROJECT !== projectId || process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8081') {
  throw new Error('Use only the local Firestore emulator with the demo project');
}
const secret = process.env.EVENT_CODE_SECRET ?? '';
if (Buffer.byteLength(secret, 'utf8') < 32) throw new Error('EVENT_CODE_SECRET must be at least 32 bytes');

const app = initializeApp({ projectId });
const missionId = 'j_ev';
const code = 'TOBIRA-LOCAL-400';
const now = Date.now();
try {
  await getFirestore(app).collection('codeMissions').doc(missionId).set({
    enabled: true, points: 400, startsAt: now, endsAt: now + 24 * 60 * 60 * 1000,
    codeHash: hashEventCode(secret, missionId, code),
  });
  console.log('ローカル確認用コード: ' + code);
} finally {
  await deleteApp(app);
}
