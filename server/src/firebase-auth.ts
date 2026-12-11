import type { Auth } from 'firebase-admin/auth';
import type { Identity } from './api.js';

const invalidCredentials = new Set(['auth/argument-error', 'auth/invalid-argument', 'auth/invalid-id-token', 'auth/id-token-expired']);

export function createFirebaseTokenVerifier(auth: Auth) {
  return async (token: string): Promise<Identity | null> => {
    try {
      const identity = await auth.verifyIdToken(token);
      return { userId: identity.uid, emailVerified: identity.email_verified === true };
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && invalidCredentials.has(String(error.code))) return null;
      throw error;
    }
  };
}
