import { createHmac, timingSafeEqual } from 'node:crypto';
import { awardMission, type AwardDecision, type AwardState, type ClaimResult, type PointsSummary } from './points.js';

export interface CodeMission {
  codeHash: string;
  points: number;
  startsAt: number;
  endsAt: number;
  enabled: boolean;
}

export interface ClaimStore {
  getPoints(userId: string): Promise<PointsSummary>;
  updateClaim(
    userId: string,
    missionId: string,
    decide: (state: AwardState & { mission: CodeMission | undefined }) => AwardDecision,
  ): Promise<ClaimResult>;
}

export class InvalidEventCode extends Error {}
export class MissionAlreadyAwarded extends Error {}

export function hashEventCode(secret: string, missionId: string, code: string): string {
  return createHmac('sha256', secret).update(missionId).update('\0').update(code.trim().toUpperCase()).digest('hex');
}

export function createCodeClaims(store: ClaimStore, secret: string, now = Date.now) {
  if (Buffer.byteLength(secret, 'utf8') < 32) throw new Error('EVENT_CODE_SECRET must be at least 32 bytes');

  return {
    getPoints: (userId: string) => store.getPoints(userId),
    claim(userId: string, missionId: string, code: string) {
      const normalizedCode = code.trim().toUpperCase();
      if (!/^[A-Z0-9-]{4,64}$/.test(normalizedCode)) throw new InvalidEventCode();
      const proofHash = hashEventCode(secret, missionId, normalizedCode);
      const receivedAt = now();

      return store.updateClaim(userId, missionId, (state) => {
        const decision = awardMission(state, { source: 'event_code', proofHash }, () => {
          const mission = state.mission;
          if (!mission?.enabled || receivedAt < mission.startsAt || receivedAt >= mission.endsAt) {
            throw new InvalidEventCode();
          }
          if (!timingSafeEqual(Buffer.from(mission.codeHash, 'hex'), Buffer.from(proofHash, 'hex'))) {
            throw new InvalidEventCode();
          }
          return { points: mission.points, awardedAt: receivedAt };
        });
        if (!decision) throw new MissionAlreadyAwarded();
        return decision;
      });
    },
  };
}
