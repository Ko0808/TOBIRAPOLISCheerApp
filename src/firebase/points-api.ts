import type { Auth } from 'firebase/auth';

export interface PointAward { missionId: string; points: number; awardedAt: number }
export interface PointsSummary { balance: number; awards: PointAward[] }
interface ClaimReceipt { awardedNow: boolean; points: number; balance: number; awardedAt: number }

export class PointsApiError extends Error {}

export function createPointsApi(auth: Auth) {
  async function request<T>(uid: string, path: string, body?: object): Promise<T> {
    const user = auth.currentUser;
    if (!user || user.uid !== uid) throw new PointsApiError('sign_in_required');
    const token = await user.getIdToken();
    const response = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
    const data = await response.json();
    if (!response.ok) throw new PointsApiError(data.error || 'request_failed');
    return data as T;
  }
  return {
    getPoints: (uid: string) => request<PointsSummary>(uid, '/api/me/points'),
    claimCode: (uid: string, missionId: string, code: string) =>
      request<ClaimReceipt>(uid, `/api/missions/${encodeURIComponent(missionId)}/claims/code`, { code }),
  };
}
