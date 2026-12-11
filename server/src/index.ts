import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { createApi } from './api.js';
import { createCodeClaims } from './code-claims.js';
import { createFirebaseTokenVerifier } from './firebase-auth.js';
import { createFirestoreStore } from './firestore-store.js';

const authEmulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const firestoreEmulator = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GOOGLE_CLOUD_PROJECT;
if ((authEmulator || firestoreEmulator) && (!authEmulator || !firestoreEmulator || !projectId?.startsWith('demo-') || process.env.K_SERVICE)) {
  throw new Error('Use both Firebase emulators with a demo-* project outside Cloud Run');
}

const firebase = initializeApp(authEmulator ? { projectId } : { credential: applicationDefault(), projectId });
const auth = getAuth(firebase);
const claims = createCodeClaims(createFirestoreStore(getFirestore(firebase)), process.env.EVENT_CODE_SECRET ?? '');
const api = createApi({
  claims,
  logger: true,
  verifyToken: createFirebaseTokenVerifier(auth),
});

await api.listen({ port: Number(process.env.PORT ?? 8080), host: authEmulator ? '127.0.0.1' : '0.0.0.0' });
