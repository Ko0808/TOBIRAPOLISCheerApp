import type { DocumentData, Firestore } from 'firebase-admin/firestore';
import type { ClaimStore, CodeMission } from './code-claims.js';
import type { MissionAward } from './points.js';

function readBalance(data: DocumentData | undefined): number {
  if (!data) return 0;
  if (typeof data.balance !== 'number' || !Number.isSafeInteger(data.balance) || data.balance < 0) {
    throw new Error('Invalid point balance');
  }
  return data.balance;
}

function readMission(data: DocumentData | undefined): CodeMission | undefined {
  if (!data) return undefined;
  const { codeHash, points, startsAt, endsAt, enabled } = data;
  if (typeof codeHash !== 'string' || !/^[a-f0-9]{64}$/.test(codeHash)
    || typeof points !== 'number' || !Number.isSafeInteger(points) || points <= 0
    || typeof startsAt !== 'number' || !Number.isSafeInteger(startsAt)
    || typeof endsAt !== 'number' || !Number.isSafeInteger(endsAt) || startsAt >= endsAt
    || typeof enabled !== 'boolean') {
    throw new Error('Invalid code mission');
  }
  return { codeHash, points, startsAt, endsAt, enabled };
}

function readAward(data: DocumentData | undefined): MissionAward | undefined {
  if (!data) return undefined;
  if (data.source !== 'event_code' || typeof data.proofHash !== 'string' || !/^[a-f0-9]{64}$/.test(data.proofHash)
    || typeof data.points !== 'number' || !Number.isSafeInteger(data.points) || data.points <= 0
    || typeof data.awardedAt !== 'number' || !Number.isSafeInteger(data.awardedAt)) {
    throw new Error('Invalid mission award');
  }
  return { source: data.source, proofHash: data.proofHash, points: data.points, awardedAt: data.awardedAt };
}

export function createFirestoreStore(db: Firestore): ClaimStore {
  const account = (userId: string) => db.collection('pointAccounts').doc(Buffer.from(userId).toString('base64url'));

  return {
    getPoints(userId) {
      const accountRef = account(userId);
      const recentAwards = accountRef.collection('missionAwards').orderBy('awardedAt', 'desc').limit(30);
      return db.runTransaction(async (transaction) => {
        const savedAccount = await transaction.get(accountRef);
        const savedAwards = await transaction.get(recentAwards);
        const awards = savedAwards.docs.map((document) => {
          const { points, awardedAt } = readAward(document.data())!;
          return { missionId: document.id, points, awardedAt };
        });
        return { balance: readBalance(savedAccount.data()), awards };
      }, { readOnly: true });
    },
    updateClaim(userId, missionId, decide) {
      const accountRef = account(userId);
      const awardRef = accountRef.collection('missionAwards').doc(missionId);
      const missionRef = db.collection('codeMissions').doc(missionId);

      return db.runTransaction(async (transaction) => {
        const [savedAccount, savedAward, savedMission] = await transaction.getAll(accountRef, awardRef, missionRef);
        const decision = decide({
          balance: readBalance(savedAccount.data()),
          award: readAward(savedAward.data()),
          mission: readMission(savedMission.data()),
        });
        if (decision.award) {
          transaction.create(awardRef, decision.award);
          transaction.set(accountRef, { userId, balance: decision.result.balance }, { merge: true });
        }
        return decision.result;
      });
    },
  };
}
