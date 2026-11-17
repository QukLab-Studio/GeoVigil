import { deleteUser, reauthenticateWithPopup, type User } from 'firebase/auth';
import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  OperationType,
  db,
  googleProvider,
  handleFirestoreError,
} from './firebase';

export const DISCLAIMER_VERSION = '2026.1';
export const LOCAL_DISCLAIMER_VERSION = 'v2026.1';
export const LOCAL_ACK_STORAGE_KEY = 'GeoVigil_accountability_ack_v1';
export const ACCOUNTABILITY_STATEMENT =
  'I acknowledge GeoVigil is a quick-reference tool only, assume full personal accountability for its use, and will consult local government authorities during emergencies.';

const UID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
const DISCLAIMER_VERSION_PATTERN = /^[a-zA-Z0-9._\-]+$/;

export interface LocalAccountabilityState {
  acknowledged: boolean;
  version: string;
  timestamp: string;
}

export function loadLocalAccountabilityState(): LocalAccountabilityState | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_ACK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalAccountabilityState>;
    if (
      parsed.acknowledged === true &&
      typeof parsed.version === 'string' &&
      parsed.version === LOCAL_DISCLAIMER_VERSION &&
      typeof parsed.timestamp === 'string' &&
      parsed.timestamp.length > 0
    ) {
      return {
        acknowledged: true,
        version: parsed.version,
        timestamp: parsed.timestamp,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLocalAccountabilityState(): LocalAccountabilityState {
  const next: LocalAccountabilityState = {
    acknowledged: true,
    version: LOCAL_DISCLAIMER_VERSION,
    timestamp: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(LOCAL_ACK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors while preserving in-memory session state
  }
  return next;
}

export function clearLocalAccountabilityState(): void {
  try {
    window.localStorage.removeItem(LOCAL_ACK_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export interface UserAccountabilityState {
  uid: string;
  email: string;
  displayName: string;
  providerId: string;
  disclaimerVersion: string;
  acknowledged: boolean;
  acknowledgedStatement: string;
  createdAtIso: string | null;
  updatedAtIso: string | null;
}

function timestampToIso(val: unknown): string | null {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return null;
}

function getAccountabilityPath(uid: string): string {
  return `users/${uid}/private/accountability`;
}

export async function fetchUserAccountabilityRecord(
  uid: string
): Promise<UserAccountabilityState | null> {
  if (!uid || uid.length > 128 || !UID_PATTERN.test(uid)) {
    return null;
  }

  const path = getAccountabilityPath(uid);
  const docRef = doc(db, 'users', uid, 'private', 'accountability');

  try {
    let snap;
    try {
      snap = await getDocFromServer(docRef);
    } catch (err) {
      if (err instanceof Error && (err.message.includes('the client is offline') || err.message.includes('permission') || err.message.includes('Missing or insufficient'))) {
        try {
          snap = await getDoc(docRef);
        } catch {
          return null;
        }
      } else {
        return null;
      }
    }

    if (!snap || !snap.exists()) {
      return null;
    }

    const raw = snap.data();
    return {
      uid: String(raw.uid ?? uid),
      email: String(raw.email ?? ''),
      displayName: String(raw.displayName ?? ''),
      providerId: String(raw.providerId ?? 'google.com'),
      disclaimerVersion: String(raw.disclaimerVersion ?? ''),
      acknowledged: raw.acknowledged === true,
      acknowledgedStatement: String(raw.acknowledgedStatement ?? ''),
      createdAtIso: timestampToIso(raw.createdAt),
      updatedAtIso: timestampToIso(raw.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function saveUserAccountabilityRecord(
  user: User,
  existingRecord: UserAccountabilityState | null
): Promise<UserAccountabilityState> {
  const uid = user.uid?.trim() ?? '';
  if (!uid || uid.length > 128 || !UID_PATTERN.test(uid)) {
    throw new Error('Invalid authenticated user identifier.');
  }

  const email = user.email?.trim() ?? '';
  if (!email || email.length < 3 || email.length > 254) {
    throw new Error('Verified account email is required to record disclaimer acknowledgment.');
  }

  if (!user.emailVerified) {
    throw new Error('Please verify your email address before accepting the disclaimer.');
  }

  const fallbackName = email.split('@')[0] || 'GeoVigil User';
  const displayName = (user.displayName?.trim() || fallbackName).slice(0, 120);
  const providerId = (user.providerData?.[0]?.providerId?.trim() || 'google.com').slice(0, 64);

  if (
    !DISCLAIMER_VERSION ||
    DISCLAIMER_VERSION.length > 32 ||
    !DISCLAIMER_VERSION_PATTERN.test(DISCLAIMER_VERSION)
  ) {
    throw new Error('Invalid disclaimer version format.');
  }

  const statement = ACCOUNTABILITY_STATEMENT.slice(0, 320);
  const path = getAccountabilityPath(uid);
  const docRef = doc(db, 'users', uid, 'private', 'accountability');

  if (!existingRecord) {
    try {
      await setDoc(docRef, {
        uid,
        email,
        displayName,
        providerId,
        disclaimerVersion: DISCLAIMER_VERSION,
        acknowledged: true,
        acknowledgedStatement: statement,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }

    const nowIso = new Date().toISOString();
    return {
      uid,
      email,
      displayName,
      providerId,
      disclaimerVersion: DISCLAIMER_VERSION,
      acknowledged: true,
      acknowledgedStatement: statement,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
  }

  try {
    await updateDoc(docRef, {
      email,
      displayName,
      providerId,
      disclaimerVersion: DISCLAIMER_VERSION,
      acknowledged: true,
      acknowledgedStatement: statement,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return {
    uid,
    email,
    displayName,
    providerId,
    disclaimerVersion: DISCLAIMER_VERSION,
    acknowledged: true,
    acknowledgedStatement: statement,
    createdAtIso: existingRecord.createdAtIso,
    updatedAtIso: new Date().toISOString(),
  };
}

export async function deleteUserAccountAndData(user: User): Promise<void> {
  const uid = user.uid?.trim() ?? '';
  if (!uid || uid.length > 128 || !UID_PATTERN.test(uid)) {
    throw new Error('Invalid authenticated user identifier.');
  }

  const path = getAccountabilityPath(uid);
  const docRef = doc(db, 'users', uid, 'private', 'accountability');

  const removeFirestoreRecord = async (targetUser: User) => {
    if (!targetUser.emailVerified) return;
    try {
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  await removeFirestoreRecord(user);

  try {
    await deleteUser(user);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    if (code === 'auth/requires-recent-login') {
      const cred = await reauthenticateWithPopup(user, googleProvider);
      await removeFirestoreRecord(cred.user);
      await deleteUser(cred.user);
      return;
    }
    throw err;
  }
}

export function formatFirebaseAuthError(err: unknown): {
  message: string;
  needsEmailEnableGuide: boolean;
  quotaUpgradeUrl?: string;
} {
  const rawMessage = err instanceof Error ? err.message : String(err);

  if (rawMessage.includes("Quota exceeded for quota metric 'Free daily read units per project")) {
    return {
      message: 'Daily Firestore read quota exceeded for this project. Quota resets tomorrow or can be upgraded in Firebase Console.',
      needsEmailEnableGuide: false,
      quotaUpgradeUrl: `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIRESTORE_DATABASE_ID}/data?openUpgradeDialog=true`,
    };
  }

  if (rawMessage.includes('Quota exceeded')) {
    return {
      message: 'Firestore free-tier quota limit reached. Daily limits reset tomorrow.',
      needsEmailEnableGuide: false,
    };
  }

  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        message: 'Sign-in window was closed before completing verification. Please try again.',
        needsEmailEnableGuide: false,
      };
    case 'auth/popup-blocked':
      return {
        message: 'Your browser blocked the sign-in popup. Allow popups for this site and click Continue with Google again.',
        needsEmailEnableGuide: false,
      };
    case 'auth/operation-not-allowed':
      return {
        message:
          'Email/Password sign-in is not enabled yet in Firebase Console. Open Firebase Console -> Authentication -> Sign-in method -> Email/Password and enable it, or use Continue with Google above.',
        needsEmailEnableGuide: true,
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        message: 'Invalid email or password. Check your credentials or register a new email account.',
        needsEmailEnableGuide: false,
      };
    case 'auth/email-already-in-use':
      return {
        message: 'An account with this email already exists. Switch to Sign In instead.',
        needsEmailEnableGuide: false,
      };
    case 'auth/weak-password':
      return {
        message: 'Password must be at least 6 characters long.',
        needsEmailEnableGuide: false,
      };
    case 'auth/too-many-requests':
      return {
        message: 'Too many attempts. Please wait a brief moment before retrying.',
        needsEmailEnableGuide: false,
      };
    case 'auth/requires-recent-login':
      return {
        message: 'For security, Google requires a quick re-verification before deleting your account. Please complete the sign-in prompt and try again.',
        needsEmailEnableGuide: false,
      };
    case 'auth/network-request-failed':
      return {
        message: 'Network error reaching authentication server. Check connectivity and try again.',
        needsEmailEnableGuide: false,
      };
    default:
      return {
        message: rawMessage || 'Authentication failed. Please try again.',
        needsEmailEnableGuide: false,
      };
  }
}
