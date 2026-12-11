import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';

const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
const appId = import.meta.env.VITE_FIREBASE_APP_ID;
export const firebaseEmulator = import.meta.env.VITE_FIREBASE_EMULATOR === 'true';

function connect(): Auth | null {
  if (firebaseEmulator) {
    const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!local || (projectId && projectId !== 'demo-tobirapolis-cheer')) {
      throw new Error('Firebase Emulator requires localhost and the demo project');
    }
    const auth = getAuth(initializeApp({
      projectId: 'demo-tobirapolis-cheer', apiKey: 'demo-api-key', authDomain: 'demo-tobirapolis-cheer.firebaseapp.com',
    }));
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    return auth;
  }
  if (!projectId && !apiKey && !authDomain && !appId) return null;
  if (!projectId || !apiKey || !authDomain || !appId) throw new Error('Incomplete Firebase Web configuration');
  return getAuth(initializeApp({ projectId, apiKey, authDomain, appId }));
}

export const firebaseAuth = connect();
