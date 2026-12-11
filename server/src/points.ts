export interface MissionAward {
  source: 'event_code';
  proofHash: string;
  points: number;
  awardedAt: number;
}

export interface ClaimResult {
  awardedNow: boolean;
  points: number;
  balance: number;
  awardedAt: number;
}

export interface PointsSummary {
  balance: number;
  awards: Array<{ missionId: string; points: number; awardedAt: number }>;
}

export interface AwardState {
  award: MissionAward | undefined;
  balance: number;
}

export interface AwardDecision {
  result: ClaimResult;
  award?: MissionAward;
}

export function awardMission(
  state: AwardState,
  evidence: Pick<MissionAward, 'source' | 'proofHash'>,
  authorize: () => Pick<MissionAward, 'points' | 'awardedAt'>,
): AwardDecision | undefined {
  if (state.award) {
    const sameEvidence = state.award.source === evidence.source && state.award.proofHash === evidence.proofHash;
    if (!sameEvidence) return undefined;
    return {
      result: { awardedNow: false, points: state.award.points, balance: state.balance, awardedAt: state.award.awardedAt },
    };
  }

  const award = { ...evidence, ...authorize() };
  const balance = state.balance + award.points;
  if (!Number.isSafeInteger(balance)) throw new Error('Point balance overflow');
  return {
    award,
    result: { awardedNow: true, points: award.points, balance, awardedAt: award.awardedAt },
  };
}
