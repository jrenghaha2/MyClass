import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import appletFirebaseConfig from '../../firebase-applet-config.json';

/**
 * Isolated Firebase App Name.
 * On GitHub Pages (https://<username>.github.io/<repo>/), all repositories share
 * the same browser origin. Naming the Firebase instance explicitly ('kelasku-app')
 * prevents IndexedDB auth sessions from colliding with other web apps using '[DEFAULT]'.
 */
export const KELASKU_FIREBASE_APP_NAME = 'kelasku-app';

const env = import.meta.env;

function validOverride(val: unknown, check: (s: string) => boolean): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed || trimmed === '42' || trimmed.startsWith('MY_')) return undefined;
  return check(trimmed) ? trimmed : undefined;
}

const resolvedConfig = {
  apiKey:
    validOverride(env.VITE_FIREBASE_API_KEY, (s) => s.startsWith('AIza') && s.length >= 20) ||
    appletFirebaseConfig.apiKey,
  authDomain:
    validOverride(env.VITE_FIREBASE_AUTH_DOMAIN, (s) => s.includes('.')) ||
    appletFirebaseConfig.authDomain,
  projectId:
    validOverride(env.VITE_FIREBASE_PROJECT_ID, (s) => s.length >= 4) ||
    appletFirebaseConfig.projectId,
  storageBucket:
    validOverride(env.VITE_FIREBASE_STORAGE_BUCKET, (s) => s.includes('.')) ||
    appletFirebaseConfig.storageBucket,
  messagingSenderId:
    validOverride(env.VITE_FIREBASE_MESSAGING_SENDER_ID, (s) => /^\d{6,}$/.test(s)) ||
    appletFirebaseConfig.messagingSenderId,
  appId:
    validOverride(env.VITE_FIREBASE_APP_ID, (s) => s.includes(':')) ||
    appletFirebaseConfig.appId,
  firestoreDatabaseId:
    validOverride(env.VITE_FIREBASE_DATABASE_ID, (s) => s.length >= 4) ||
    appletFirebaseConfig.firestoreDatabaseId,
};

export const firebaseProjectId = resolvedConfig.projectId;
export const ISOLATED_STORAGE_PREFIX = `kelasku_${resolvedConfig.projectId}`;
export const INITIAL_SUPERADMIN_UID =
  validOverride(env.VITE_INITIAL_SUPERADMIN_UID, (s) => s.length >= 10) ||
  'iUv9zpPl6xatlNbbozFQ1L67oxz1';
const customSuperAdminEmails = (
  validOverride(env.VITE_SUPERADMIN_EMAIL, (s) => s.includes('@')) || ''
)
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter((e) => e.includes('@'));

export const BOOTSTRAP_SUPERADMIN_EMAILS: string[] = Array.from(
  new Set(['ziednab@gmail.com', 'jrenghaha2@gmail.com', ...customSuperAdminEmails])
);

const existingApp = getApps().find((a) => a.name === KELASKU_FIREBASE_APP_NAME);
export const firebaseApp: FirebaseApp =
  existingApp || initializeApp(resolvedConfig, KELASKU_FIREBASE_APP_NAME);

export const db =
  resolvedConfig.firestoreDatabaseId && resolvedConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(firebaseApp, resolvedConfig.firestoreDatabaseId)
    : getFirestore(firebaseApp);

export const auth = getAuth(firebaseApp);
setPersistence(auth, browserLocalPersistence).catch(() => {
  // Non-fatal fallback in restricted iframe storage contexts
});

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied on nonexistent test/connection confirms live server connectivity.
    return true;
  }
}

export function friendlyAuthError(code: string): string {
  const map: Record<string, string> = {
    'auth/user-not-found': 'Email tidak terdaftar.',
    'auth/wrong-password': 'Password salah.',
    'auth/invalid-credential': 'Email atau password salah.',
    'auth/email-already-in-use': 'Email sudah terdaftar.',
    'auth/weak-password': 'Password terlalu lemah (min. 6 karakter).',
    'auth/invalid-email': 'Format email tidak valid.',
    'auth/too-many-requests': 'Terlalu banyak percobaan. Coba lagi nanti.',
    'auth/popup-closed-by-user': 'Login Google dibatalkan.',
    'auth/unauthorized-domain':
      'Domain ini belum didaftarkan di Firebase Console → Authentication → Authorized domains.',
    'auth/operation-not-allowed':
      'Metode login Email/Password belum diaktifkan di Firebase Console. Gunakan Google Sign-In atau aktifkan Email/Password di Authentication → Sign-in method.',
  };
  return map[code] || `Terjadi kesalahan autentikasi (${code || 'unknown'}).`;
}
