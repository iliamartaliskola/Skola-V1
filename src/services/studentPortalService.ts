import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { signInWithCustomToken, signOut } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  MAX_LENGTHS,
  StudentAssignment,
  StudentAssignmentConfirmation,
  StudentAssignmentConfirmationStatus,
  StudentAssignmentTargetScope,
  StudentAssignmentType,
  StudentMessage,
  StudentPortalAccount,
  StudentResetRequest,
} from '../types';
import type { StudentAttachmentPayload } from '../utils/studentAttachments';
import {
  computeStudentAccountId,
  deriveStudentKeyHex,
  generateRandomSaltHex,
  normalizeStudentUsername,
  sha256Hex,
} from '../utils/studentCrypto';

export interface StudentPortalSession {
  account: StudentPortalAccount;
}

function toTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'object' && val !== null) {
    const ts = val as { toMillis?: () => number; seconds?: number };
    if (typeof ts.toMillis === 'function') {
      try {
        return ts.toMillis();
      } catch {
        // fallback to seconds below
      }
    }
    if (typeof ts.seconds === 'number') {
      return ts.seconds * 1000;
    }
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  return 0;
}

export function buildAssignmentTargetKeys(
  scope: StudentAssignmentTargetScope,
  groupName?: string,
  studentAccountId?: string,
): string[] {
  if (scope === 'group' && groupName?.trim()) {
    return [`group:${groupName.trim()}`];
  }
  if (scope === 'individual' && studentAccountId?.trim()) {
    return [`student:${studentAccountId.trim()}`];
  }
  return ['all'];
}

// ============================================================================
// Admin Operations (Chancellery -> Student Portal Management)
// ============================================================================

export function subscribeAllStudentPortalAccounts(
  onData: (accounts: StudentPortalAccount[]) => void,
  onError?: (err: unknown) => void,
) {
  const path = 'studentPortalAccounts';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentPortalAccount, 'id'>) }))
        .sort((a, b) => a.displayName.localeCompare(b.displayName, 'ka'));
      onData(items);
    },
    (err) => {
      if (onError) {
        console.error(`Firestore subscription error (${path}):`, err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    },
  );
}

export function subscribeAllStudentAssignments(
  onData: (assignments: StudentAssignment[]) => void,
  onError?: (err: unknown) => void,
) {
  const path = 'studentAssignments';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentAssignment, 'id'>) }))
        .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
      onData(items);
    },
    (err) => {
      if (onError) {
        console.error(`Firestore subscription error (${path}):`, err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    },
  );
}

export function subscribeAllAssignmentConfirmations(
  onData: (confirmations: StudentAssignmentConfirmation[]) => void,
  onError?: (err: unknown) => void,
) {
  const path = 'studentAssignmentConfirmations';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentAssignmentConfirmation, 'id'>),
        }))
        .sort((a, b) => toTimestampMs(b.updatedAt) - toTimestampMs(a.updatedAt));
      onData(items);
    },
    (err) => {
      if (onError) {
        console.error(`Firestore subscription error (${path}):`, err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    },
  );
}

export function subscribeAllStudentResetRequests(
  onData: (requests: StudentResetRequest[]) => void,
  onError?: (err: unknown) => void,
) {
  const path = 'studentResetRequests';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentResetRequest, 'id'>) }))
        .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
      onData(items);
    },
    (err) => {
      if (onError) {
        console.error(`Firestore subscription error (${path}):`, err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    },
  );
}

export function subscribeAllStudentMessages(
  onData: (messages: StudentMessage[]) => void,
  onError?: (err: unknown) => void,
) {
  const path = 'studentMessages';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentMessage, 'id'>) }))
        .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
      onData(items);
    },
    (err) => {
      if (onError) {
        console.error(`Firestore subscription error (${path}):`, err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    },
  );
}

export async function provisionStudentPortalAccount(params: {
  username: string;
  displayName: string;
  groupName?: string;
  photoUrl?: string;
  temporaryPassword: string;
  isActive?: boolean;
}): Promise<{ accountId: string; normalizedUsername: string }> {
  const normalizedUsername = normalizeStudentUsername(params.username);
  if (normalizedUsername.length < 2 || normalizedUsername.length > 60) {
    throw new Error('შესაყვანი სახელი უნდა შეიცავდეს 2-დან 60 სიმბოლომდე.');
  }
  const cleanDisplayName = params.displayName.trim().slice(0, MAX_LENGTHS.name);
  if (!cleanDisplayName) {
    throw new Error('მიუთითეთ მოსწავლის სახელი და გვარი.');
  }
  if (params.temporaryPassword.trim().length < 4) {
    throw new Error('დროებითი პაროლი უნდა შეიცავდეს მინიმუმ 4 სიმბოლოს.');
  }

  const accountId = await computeStudentAccountId(normalizedUsername);
  const path = `studentPortalAccounts/${accountId}`;
  const docRef = doc(db, 'studentPortalAccounts', accountId);

  try {
    const existingSnap = await getDoc(docRef);
    const passwordSalt = generateRandomSaltHex(16);
    const secretKeyHex = await deriveStudentKeyHex(params.temporaryPassword, passwordSalt);
    const passwordVerifier = await sha256Hex(secretKeyHex);
    const groupClean = (params.groupName || '').trim().slice(0, MAX_LENGTHS.category);
    const cleanPhotoUrl =
      params.photoUrl !== undefined
        ? params.photoUrl.trim().slice(0, MAX_LENGTHS.url)
        : undefined;

    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as Partial<StudentPortalAccount>;
      if (existingData.username && existingData.username !== normalizedUsername) {
        throw new Error('ეს შესაყვანი სახელი უკვე დაკავებულია სხვა მოსწავლის მიერ.');
      }
      const updatePayload: Record<string, unknown> = {
        displayName: cleanDisplayName,
        groupName: groupClean,
        passwordSalt,
        passwordVerifier,
        lastProof: '',
        mustChangePassword: true,
        isActive: params.isActive ?? true,
        updatedAt: serverTimestamp(),
      };
      if (cleanPhotoUrl !== undefined) {
        updatePayload.photoUrl = cleanPhotoUrl;
      }
      await updateDoc(docRef, updatePayload);
    } else {
      await setDoc(docRef, {
        username: normalizedUsername,
        displayName: cleanDisplayName,
        groupName: groupClean,
        photoUrl: cleanPhotoUrl || '',
        passwordSalt,
        passwordVerifier,
        lastProof: '',
        mustChangePassword: true,
        isActive: params.isActive ?? true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return { accountId, normalizedUsername };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateStudentPortalAccountMeta(
  accountId: string,
  updates: {
    displayName: string;
    groupName?: string;
    photoUrl?: string;
    isActive: boolean;
  },
): Promise<void> {
  const path = `studentPortalAccounts/${accountId}`;
  try {
    const payload: Record<string, unknown> = {
      displayName: updates.displayName.trim().slice(0, MAX_LENGTHS.name),
      groupName: (updates.groupName || '').trim().slice(0, MAX_LENGTHS.category),
      isActive: updates.isActive,
      updatedAt: serverTimestamp(),
    };
    if (updates.photoUrl !== undefined) {
      payload.photoUrl = updates.photoUrl.trim().slice(0, MAX_LENGTHS.url);
    }
    await updateDoc(doc(db, 'studentPortalAccounts', accountId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function sanitizePublicStudentId(rawId: string): string {
  const cleaned = rawId.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, MAX_LENGTHS.id);
  return cleaned || `stu-${Date.now()}`;
}

export async function upsertPublicStudentProfile(params: {
  id: string;
  displayName: string;
  photoUrl?: string;
  isPublished: boolean;
}): Promise<void> {
  const docId = sanitizePublicStudentId(params.id);
  const cleanName = params.displayName.trim().slice(0, MAX_LENGTHS.name);
  if (!cleanName) return;
  const cleanPhotoUrl = (params.photoUrl || '').trim().slice(0, MAX_LENGTHS.url);
  const path = `publicStudents/${docId}`;
  const docRef = doc(db, 'publicStudents', docId);

  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, {
        displayName: cleanName,
        photoUrl: cleanPhotoUrl,
        isPublished: Boolean(params.isPublished),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        displayName: cleanName,
        photoUrl: cleanPhotoUrl,
        isPublished: Boolean(params.isPublished),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deletePublicStudentProfile(rawId: string): Promise<void> {
  const docId = sanitizePublicStudentId(rawId);
  const path = `publicStudents/${docId}`;
  try {
    await deleteDoc(doc(db, 'publicStudents', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncAllPublicStudents(
  records: Array<{
    id: string;
    displayName: string;
    photoUrl?: string;
    isPublished: boolean;
  }>,
): Promise<number> {
  const path = 'publicStudents';
  try {
    const existingSnap = await getDocs(collection(db, path));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const validRecords = records
      .map((r) => ({
        id: sanitizePublicStudentId(r.id),
        displayName: r.displayName.trim().slice(0, MAX_LENGTHS.name),
        photoUrl: (r.photoUrl || '').trim().slice(0, MAX_LENGTHS.url),
        isPublished: Boolean(r.isPublished),
      }))
      .filter((r) => r.displayName.length > 0);

    let synced = 0;
    const chunkSize = 350;
    for (let i = 0; i < validRecords.length; i += chunkSize) {
      const chunk = validRecords.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const ref = doc(db, path, item.id);
        if (existingIds.has(item.id)) {
          batch.update(ref, {
            displayName: item.displayName,
            photoUrl: item.photoUrl,
            isPublished: item.isPublished,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            displayName: item.displayName,
            photoUrl: item.photoUrl,
            isPublished: item.isPublished,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        synced += 1;
      }
      await batch.commit();
    }
    return synced;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteStudentPortalAccount(accountId: string): Promise<void> {
  const path = `studentPortalAccounts/${accountId}`;
  try {
    await deleteDoc(doc(db, 'studentPortalAccounts', accountId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createStudentAssignment(input: {
  title: string;
  message?: string;
  assignmentType: StudentAssignmentType;
  targetScope: StudentAssignmentTargetScope;
  targetGroup?: string;
  targetStudentId?: string;
  targetStudentName?: string;
  dueDate?: string;
  driveFileId?: string;
  driveFileName?: string;
  driveMimeType?: string;
  driveWebViewLink?: string;
  authorName: string;
}): Promise<string> {
  const path = 'studentAssignments';
  const cleanTitle = input.title.trim().slice(0, 180);
  if (!cleanTitle) {
    throw new Error('მიუთითეთ დავალების ან მასალის სათაური.');
  }

  const targetKeys = buildAssignmentTargetKeys(
    input.targetScope,
    input.targetGroup,
    input.targetStudentId,
  );

  const payload = {
    title: cleanTitle,
    message: (input.message || '').trim().slice(0, 8000),
    assignmentType: input.assignmentType,
    targetScope: input.targetScope,
    targetGroup:
      input.targetScope === 'group' ? (input.targetGroup || '').trim().slice(0, 60) : '',
    targetStudentId:
      input.targetScope === 'individual' ? (input.targetStudentId || '').trim().slice(0, 128) : '',
    targetStudentName:
      input.targetScope === 'individual'
        ? (input.targetStudentName || '').trim().slice(0, 120)
        : '',
    targetKeys,
    dueDate: (input.dueDate || '').trim().slice(0, 20),
    driveFileId: (input.driveFileId || '').trim().slice(0, 160),
    driveFileName: (input.driveFileName || '').trim().slice(0, 200),
    driveMimeType: (input.driveMimeType || '').trim().slice(0, 160),
    driveWebViewLink: (input.driveWebViewLink || '').trim().slice(0, 500),
    authorName: (input.authorName || 'პედაგოგი').trim().slice(0, 120),
    isPublished: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const docRef = await addDoc(collection(db, path), payload);
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateStudentAssignment(
  assignmentId: string,
  input: {
    title: string;
    message?: string;
    assignmentType: StudentAssignmentType;
    targetScope: StudentAssignmentTargetScope;
    targetGroup?: string;
    targetStudentId?: string;
    targetStudentName?: string;
    dueDate?: string;
    driveFileId?: string;
    driveFileName?: string;
    driveMimeType?: string;
    driveWebViewLink?: string;
    authorName: string;
    isPublished?: boolean;
  },
): Promise<void> {
  const path = `studentAssignments/${assignmentId}`;
  const cleanTitle = input.title.trim().slice(0, 180);
  if (!cleanTitle) {
    throw new Error('მიუთითეთ დავალების ან მასალის სათაური.');
  }
  const targetKeys = buildAssignmentTargetKeys(
    input.targetScope,
    input.targetGroup,
    input.targetStudentId,
  );
  try {
    await updateDoc(doc(db, 'studentAssignments', assignmentId), {
      title: cleanTitle,
      message: (input.message || '').trim().slice(0, 8000),
      assignmentType: input.assignmentType,
      targetScope: input.targetScope,
      targetGroup:
        input.targetScope === 'group' ? (input.targetGroup || '').trim().slice(0, 60) : '',
      targetStudentId:
        input.targetScope === 'individual' ? (input.targetStudentId || '').trim().slice(0, 128) : '',
      targetStudentName:
        input.targetScope === 'individual'
          ? (input.targetStudentName || '').trim().slice(0, 120)
          : '',
      targetKeys,
      dueDate: (input.dueDate || '').trim().slice(0, 20),
      driveFileId: (input.driveFileId || '').trim().slice(0, 160),
      driveFileName: (input.driveFileName || '').trim().slice(0, 200),
      driveMimeType: (input.driveMimeType || '').trim().slice(0, 160),
      driveWebViewLink: (input.driveWebViewLink || '').trim().slice(0, 500),
      authorName: (input.authorName || 'პედაგოგი').trim().slice(0, 120),
      isPublished: input.isPublished ?? true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteStudentAssignment(assignmentId: string): Promise<void> {
  const path = `studentAssignments/${assignmentId}`;
  try {
    await deleteDoc(doc(db, 'studentAssignments', assignmentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function resolveStudentResetRequest(requestId: string): Promise<void> {
  const path = `studentResetRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'studentResetRequests', requestId), {
      status: 'resolved',
      resolvedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteStudentResetRequest(requestId: string): Promise<void> {
  const path = `studentResetRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'studentResetRequests', requestId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function replyOrMarkStudentMessage(
  messageId: string,
  updates: {
    status: 'unread' | 'read';
    teacherReply?: string;
  },
): Promise<void> {
  const path = `studentMessages/${messageId}`;
  try {
    const payload: Record<string, unknown> = {
      status: updates.status,
      updatedAt: serverTimestamp(),
    };
    if (updates.teacherReply !== undefined) {
      const cleanReply = updates.teacherReply.trim().slice(0, 2000);
      payload.teacherReply = cleanReply;
      if (cleanReply) {
        payload.repliedAt = serverTimestamp();
      }
    }
    await updateDoc(doc(db, 'studentMessages', messageId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteStudentMessage(messageId: string): Promise<void> {
  const path = `studentMessages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'studentMessages', messageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ============================================================================
// Student Operations (Public /moswavle Portal)
// ============================================================================
//
// Login now happens on the server (api/student-auth.ts). The server verifies the
// password, returns a Firebase custom token ({role:'student', accountId}) and a
// sanitized profile. Session validity is the Firebase Auth session. The legacy
// direct-Firestore login below is used ONLY when the API answers
// 503 {configured:false} (owner has not yet set FIREBASE_SERVICE_ACCOUNT).

export interface StudentPortalSession {
  account: StudentPortalAccount;
}

const STUDENT_SESSION_STORAGE_KEY = 'ilia_student_portal_session_v1';
const STUDENT_UID_PREFIX = 'student_';
const STUDENT_AUTH_API = '/api/student-auth';

interface StoredStudentSession {
  accountId: string;
  username: string;
  /** 'server' = Firebase-auth-backed session; absent = legacy (fallback-only) session. */
  mode?: 'server';
  /** Legacy fallback only. */
  sessionHash?: string;
  savedAt: number;
}

interface StudentAuthApiResponse {
  status: number;
  data: Record<string, unknown>;
}

/** Returns null when the API reports it is not configured (or is absent in local dev). */
async function callStudentAuthApi(
  payload: Record<string, unknown>,
  idToken?: string,
): Promise<StudentAuthApiResponse | null> {
  let resp: Response;
  try {
    resp = await fetch(STUDENT_AUTH_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('კავშირის შეცდომა. შეამოწმეთ ინტერნეტი და სცადეთ თავიდან.');
  }
  let data: Record<string, unknown> = {};
  try {
    data = (await resp.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }
  if (resp.status === 503 && data.configured === false) return null;
  // `vite dev` has no /api routes: treat that as "not configured" in development only.
  if (import.meta.env.DEV && (resp.status === 404 || resp.status === 405) && !('ok' in data)) {
    return null;
  }
  return { status: resp.status, data };
}

function apiErrorMessage(res: StudentAuthApiResponse, fallback: string): string {
  const msg = res.data.error;
  return typeof msg === 'string' && msg ? msg : fallback;
}

function toClientAccount(raw: unknown): StudentPortalAccount {
  const a = raw as Partial<StudentPortalAccount> & { id: string };
  return {
    id: a.id,
    username: a.username || '',
    displayName: a.displayName || '',
    groupName: a.groupName || '',
    photoUrl: a.photoUrl || '',
    // Secrets never reach the client in server mode.
    passwordSalt: '',
    passwordVerifier: '',
    mustChangePassword: a.mustChangePassword === true,
    isActive: a.isActive !== false,
  };
}

function isStudentFirebaseUser(): boolean {
  return !!auth.currentUser && auth.currentUser.uid.startsWith(STUDENT_UID_PREFIX);
}

async function computeStudentSessionHash(account: {
  passwordVerifier: string;
  passwordSalt: string;
}): Promise<string> {
  // LEGACY FALLBACK ONLY (API not configured).
  return sha256Hex(`${account.passwordVerifier}:${account.passwordSalt}`);
}

export async function saveStudentPortalSession(account: StudentPortalAccount): Promise<void> {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const record: StoredStudentSession = {
      accountId: account.id,
      username: account.username,
      savedAt: Date.now(),
    };
    if (auth.currentUser?.uid === `${STUDENT_UID_PREFIX}${account.id}`) {
      record.mode = 'server';
    } else {
      record.sessionHash = await computeStudentSessionHash(account);
    }
    window.localStorage.setItem(STUDENT_SESSION_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota or private-mode access errors
  }
}

/** Removes only the "remember me" marker (keeps the live Firebase session). */
export function forgetStudentPortalSessionMarker(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(STUDENT_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/** Full logout: removes the marker and signs the student out of Firebase. */
export function clearStudentPortalSession(): void {
  forgetStudentPortalSessionMarker();
  if (isStudentFirebaseUser()) {
    void signOut(auth).catch(() => undefined);
  }
}

/**
 * Called on load when there is no "remember me" marker: a leftover student Firebase
 * session (persisted by the SDK) must not silently survive.
 */
export async function dropOrphanStudentFirebaseSession(): Promise<void> {
  try {
    await auth.authStateReady();
    if (isStudentFirebaseUser()) await signOut(auth);
  } catch {
    // ignore
  }
}

function readStoredStudentSession(): StoredStudentSession | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(STUDENT_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredStudentSession>;
    if (
      !parsed ||
      typeof parsed.accountId !== 'string' ||
      typeof parsed.username !== 'string' ||
      !parsed.accountId
    ) {
      return null;
    }
    if (parsed.mode === 'server') {
      return {
        accountId: parsed.accountId,
        username: parsed.username,
        mode: 'server',
        savedAt: Number(parsed.savedAt || 0),
      };
    }
    if (typeof parsed.sessionHash !== 'string' || !parsed.sessionHash) return null;
    return {
      accountId: parsed.accountId,
      username: parsed.username,
      sessionHash: parsed.sessionHash,
      savedAt: Number(parsed.savedAt || 0),
    };
  } catch {
    return null;
  }
}

export function hasSavedStudentPortalSession(): boolean {
  return readStoredStudentSession() !== null;
}

export async function restoreStudentPortalSession(): Promise<StudentPortalAccount | null> {
  const saved = readStoredStudentSession();
  if (!saved) return null;

  try {
    if (saved.mode === 'server') {
      await auth.authStateReady();
      const user = auth.currentUser;
      if (!user || user.uid !== `${STUDENT_UID_PREFIX}${saved.accountId}`) {
        forgetStudentPortalSessionMarker();
        return null;
      }
      const idToken = await user.getIdToken();
      const res = await callStudentAuthApi({ action: 'refresh-session' }, idToken);
      if (!res) return null; // API temporarily not configured: keep the session untouched
      if (res.status === 401) {
        clearStudentPortalSession();
        return null;
      }
      if (res.status !== 200 || !res.data.account) return null;
      return toClientAccount(res.data.account);
    }

    // Legacy marker (created before server login existed).
    const probe = await callStudentAuthApi({ action: 'refresh-session' });
    if (probe) {
      // Server login is live now: the old client-verified session is no longer accepted.
      clearStudentPortalSession();
      return null;
    }
    const snap = await getDoc(doc(db, 'studentPortalAccounts', saved.accountId));
    if (!snap.exists()) {
      clearStudentPortalSession();
      return null;
    }
    const data = snap.data() as Omit<StudentPortalAccount, 'id'>;
    if (!data.isActive || data.username !== saved.username) {
      clearStudentPortalSession();
      return null;
    }
    const expectedHash = await computeStudentSessionHash({
      passwordVerifier: data.passwordVerifier,
      passwordSalt: data.passwordSalt,
    });
    if (expectedHash !== saved.sessionHash) {
      clearStudentPortalSession();
      return null;
    }
    return {
      id: snap.id,
      ...data,
    };
  } catch {
    // Do not wipe saved session on transient network/offline failures
    return null;
  }
}

export async function authenticateStudentPortal(
  username: string,
  password: string,
): Promise<StudentPortalSession> {
  const normalizedUsername = normalizeStudentUsername(username);
  if (normalizedUsername.length < 2) {
    throw new Error('შეიყვანეთ სწორი შესაყვანი სახელი.');
  }
  if (!password) {
    throw new Error('შეიყვანეთ პაროლი.');
  }

  const res = await callStudentAuthApi({ action: 'login', username: normalizedUsername, password });
  if (res) {
    if (res.status !== 200 || typeof res.data.token !== 'string' || !res.data.account) {
      throw new Error(apiErrorMessage(res, 'მოსწავლის შესაყვანი სახელი ან პაროლი არასწორია.'));
    }
    try {
      await signInWithCustomToken(auth, res.data.token);
    } catch {
      throw new Error('შესვლა ვერ მოხერხდა. სცადეთ თავიდან.');
    }
    return { account: toClientAccount(res.data.account) };
  }

  return legacyAuthenticateStudentPortal(normalizedUsername, password);
}

/** FALLBACK ONLY: used while the server API is not configured (503 {configured:false}). */
async function legacyAuthenticateStudentPortal(
  normalizedUsername: string,
  password: string,
): Promise<StudentPortalSession> {
  const accountId = await computeStudentAccountId(normalizedUsername);
  const path = `studentPortalAccounts/${accountId}`;

  let snap;
  try {
    snap = await getDoc(doc(db, 'studentPortalAccounts', accountId));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (!snap.exists()) {
    throw new Error('მოსწავლის შესაყვანი სახელი ან პაროლი არასწორია.');
  }

  const data = snap.data() as Omit<StudentPortalAccount, 'id'>;
  if (!data.isActive) {
    throw new Error('ეს ანგარიში დროებით შეჩერებულია. მიმართეთ სკოლის ადმინისტრაციას.');
  }

  const derivedSecretKeyHex = await deriveStudentKeyHex(password, data.passwordSalt);
  const verifier = await sha256Hex(derivedSecretKeyHex);

  if (verifier !== data.passwordVerifier) {
    throw new Error('მოსწავლის შესაყვანი სახელი ან პაროლი არასწორია.');
  }

  return {
    account: {
      id: snap.id,
      ...data,
    },
  };
}

export async function changeStudentPortalPassword(params: {
  accountId: string;
  currentPassword: string;
  newPassword: string;
}): Promise<StudentPortalAccount> {
  if (params.newPassword.length < 6) {
    throw new Error('ახალი პაროლი უნდა შეიცავდეს მინიმუმ 6 სიმბოლოს.');
  }
  if (params.currentPassword === params.newPassword) {
    throw new Error('ახალი პაროლი უნდა განსხვავდებოდეს ძველი პაროლისგან.');
  }

  if (auth.currentUser?.uid === `${STUDENT_UID_PREFIX}${params.accountId}`) {
    const idToken = await auth.currentUser.getIdToken();
    const res = await callStudentAuthApi(
      {
        action: 'change-password',
        currentPassword: params.currentPassword,
        newPassword: params.newPassword,
      },
      idToken,
    );
    if (res) {
      if (res.status !== 200 || !res.data.account) {
        throw new Error(apiErrorMessage(res, 'პაროლის შეცვლა ვერ მოხერხდა.'));
      }
      return toClientAccount(res.data.account);
    }
  }
  return legacyChangeStudentPortalPassword(params);
}

async function legacyChangeStudentPortalPassword(params: {
  accountId: string;
  currentPassword: string;
  newPassword: string;
}): Promise<StudentPortalAccount> {
  if (params.newPassword.length < 6) {
    throw new Error('ახალი პაროლი უნდა შეიცავდეს მინიმუმ 6 სიმბოლოს.');
  }
  if (params.currentPassword === params.newPassword) {
    throw new Error('ახალი პაროლი უნდა განსხვავდებოდეს ძველი პაროლისგან.');
  }

  const path = `studentPortalAccounts/${params.accountId}`;
  const docRef = doc(db, 'studentPortalAccounts', params.accountId);

  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      throw new Error('მოსწავლის ანგარიში ვერ მოიძებნა.');
    }
    const current = snap.data() as Omit<StudentPortalAccount, 'id'>;
    if (!current.isActive) {
      throw new Error('ანგარიში დროებით გათიშულია.');
    }

    const oldSecretKeyHex = await deriveStudentKeyHex(
      params.currentPassword,
      current.passwordSalt,
    );
    const oldVerifier = await sha256Hex(oldSecretKeyHex);
    if (oldVerifier !== current.passwordVerifier) {
      throw new Error('მიმდინარე პაროლი არასწორია.');
    }

    const newSalt = generateRandomSaltHex(16);
    const newSecretKeyHex = await deriveStudentKeyHex(params.newPassword, newSalt);
    const newVerifier = await sha256Hex(newSecretKeyHex);

    await updateDoc(docRef, {
      passwordSalt: newSalt,
      passwordVerifier: newVerifier,
      lastProof: oldSecretKeyHex,
      mustChangePassword: false,
      updatedAt: serverTimestamp(),
    });

    return {
      id: snap.id,
      ...current,
      passwordSalt: newSalt,
      passwordVerifier: newVerifier,
      mustChangePassword: false,
    };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('მიმდინარე პაროლი') ||
        err.message.includes('ვერ მოიძებნა') ||
        err.message.includes('გათიშულია'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitStudentPasswordResetRequest(params: {
  username: string;
  note?: string;
}): Promise<void> {
  const normalizedUsername = normalizeStudentUsername(params.username);
  if (normalizedUsername.length < 2) {
    throw new Error('მიუთითეთ თქვენი შესაყვანი სახელი.');
  }

  // Server path (no account-existence leak). Falls back only if API is not configured.
  const apiRes = await callStudentAuthApi({
    action: 'reset-request',
    username: normalizedUsername,
    note: params.note || '',
  });
  if (apiRes) {
    if (apiRes.status !== 200) {
      throw new Error(apiErrorMessage(apiRes, 'მოთხოვნის გაგზავნა ვერ მოხერხდა.'));
    }
    return;
  }

  const accountId = await computeStudentAccountId(normalizedUsername);
  const accountPath = `studentPortalAccounts/${accountId}`;

  let accountSnap;
  try {
    accountSnap = await getDoc(doc(db, 'studentPortalAccounts', accountId));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, accountPath);
  }

  if (!accountSnap.exists()) {
    throw new Error('ასეთი შესაყვანი სახელი სისტემაში ვერ მოიძებნა. გადაამოწმეთ მართლწერა.');
  }

  const reqPath = 'studentResetRequests';
  try {
    await addDoc(collection(db, reqPath), {
      accountId,
      username: normalizedUsername,
      note: (params.note || '').trim().slice(0, 300),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, reqPath);
  }
}

export function doesAssignmentMatchStudent(
  assignment: StudentAssignment,
  account: StudentPortalAccount,
): boolean {
  if (!assignment.isPublished) return false;
  const keys = assignment.targetKeys || [];
  if (keys.includes('all') || assignment.targetScope === 'all') return true;
  if (account.groupName && keys.includes(`group:${account.groupName}`)) return true;
  if (keys.includes(`student:${account.id}`)) return true;
  return false;
}

export async function fetchStudentPortalAssignments(
  account: StudentPortalAccount,
): Promise<{
  assignments: StudentAssignment[];
  confirmationsByAssignmentId: Record<string, StudentAssignmentConfirmation>;
}> {
  const path = 'studentAssignments';
  let assignments: StudentAssignment[] = [];
  try {
    const snap = await getDocs(
      query(collection(db, path), where('isPublished', '==', true)),
    );
    assignments = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentAssignment, 'id'>) }))
      .filter((a) => doesAssignmentMatchStudent(a, account))
      .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }

  const confirmationsByAssignmentId: Record<string, StudentAssignmentConfirmation> = {};
  await Promise.all(
    assignments.map(async (item) => {
      const confirmationId = `${item.id}__${account.id}`;
      try {
        const cSnap = await getDoc(doc(db, 'studentAssignmentConfirmations', confirmationId));
        if (cSnap.exists()) {
          confirmationsByAssignmentId[item.id] = {
            id: cSnap.id,
            ...(cSnap.data() as Omit<StudentAssignmentConfirmation, 'id'>),
          };
        }
      } catch {
        // Non-fatal per-card read failure
      }
    }),
  );

  return { assignments, confirmationsByAssignmentId };
}

export async function confirmStudentAssignment(params: {
  assignmentId: string;
  account: StudentPortalAccount;
  status: StudentAssignmentConfirmationStatus;
  studentNote?: string;
  attachment?: StudentAttachmentPayload | null;
}): Promise<StudentAssignmentConfirmation> {
  const confirmationId = `${params.assignmentId}__${params.account.id}`;
  const path = `studentAssignmentConfirmations/${confirmationId}`;
  const docRef = doc(db, 'studentAssignmentConfirmations', confirmationId);

  try {
    const existing = await getDoc(docRef);
    const cleanNote = (params.studentNote || '').trim().slice(0, 500);
    const cleanGroup = (params.account.groupName || '').trim().slice(0, 60);

    const attachmentFields: Record<string, unknown> = {};
    if (params.attachment === null) {
      attachmentFields.attachmentName = '';
      attachmentFields.attachmentMimeType = '';
      attachmentFields.attachmentUrl = '';
      attachmentFields.attachmentDataUrl = '';
      attachmentFields.attachmentSizeBytes = 0;
    } else if (params.attachment) {
      attachmentFields.attachmentName = params.attachment.name.slice(0, 200);
      attachmentFields.attachmentMimeType = params.attachment.mimeType.slice(0, 160);
      attachmentFields.attachmentUrl = (params.attachment.url || '').slice(0, 500);
      attachmentFields.attachmentDataUrl = (params.attachment.dataUrl || '').slice(0, 720000);
      attachmentFields.attachmentSizeBytes = Math.max(
        0,
        Math.min(25000000, Math.round(params.attachment.sizeBytes || 0)),
      );
    }

    if (existing.exists()) {
      await updateDoc(docRef, {
        studentDisplayName: params.account.displayName.slice(0, 120),
        groupName: cleanGroup,
        status: params.status,
        studentNote: cleanNote,
        ...attachmentFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        assignmentId: params.assignmentId,
        accountId: params.account.id,
        studentUsername: params.account.username,
        studentDisplayName: params.account.displayName.slice(0, 120),
        groupName: cleanGroup,
        status: params.status,
        studentNote: cleanNote,
        ...attachmentFields,
        confirmedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const updatedSnap = await getDoc(docRef);
    return {
      id: confirmationId,
      ...(updatedSnap.data() as Omit<StudentAssignmentConfirmation, 'id'>),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function sendStudentMessageToTeacher(params: {
  account: StudentPortalAccount;
  subject?: string;
  message?: string;
  attachment?: StudentAttachmentPayload | null;
}): Promise<StudentMessage> {
  const cleanMessage = (params.message || '').trim().slice(0, 4000);
  const att = params.attachment || null;
  if (!cleanMessage && !att) {
    throw new Error('ჩაწერეთ შეტყობინება ან მიამაგრეთ ფაილი მასწავლებლისთვის.');
  }

  const rawSubject = (params.subject || '').trim();
  const cleanSubject = (
    rawSubject || (att ? `ფაილი: ${att.name}` : 'შეტყობინება მასწავლებელს')
  ).slice(0, 180);

  const cleanGroup = (params.account.groupName || '').trim().slice(0, 60);
  const msgRef = doc(collection(db, 'studentMessages'));
  const boxRef = doc(db, 'studentMessageBoxes', params.account.id);

  const msgPayload: Record<string, unknown> = {
    accountId: params.account.id,
    studentUsername: params.account.username,
    studentDisplayName: params.account.displayName.slice(0, 120),
    groupName: cleanGroup,
    subject: cleanSubject,
    status: 'unread',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanMessage) {
    msgPayload.message = cleanMessage;
  }

  if (att) {
    msgPayload.attachmentName = att.name.slice(0, 200);
    msgPayload.attachmentMimeType = att.mimeType.slice(0, 160);
    if (att.url) msgPayload.attachmentUrl = att.url.slice(0, 500);
    if (att.dataUrl) msgPayload.attachmentDataUrl = att.dataUrl.slice(0, 720000);
    msgPayload.attachmentSizeBytes = Math.max(
      0,
      Math.min(25000000, Math.round(att.sizeBytes || 0)),
    );
  }

  try {
    const boxSnap = await getDoc(boxRef);
    const existingIds: string[] =
      boxSnap.exists() && Array.isArray((boxSnap.data() as { messageIds?: unknown }).messageIds)
        ? ((boxSnap.data() as { messageIds: unknown[] }).messageIds.filter(
            (x): x is string => typeof x === 'string' && x.length > 0,
          ))
        : [];
    const nextIds = [msgRef.id, ...existingIds.filter((id) => id !== msgRef.id)].slice(0, 50);

    const batch = writeBatch(db);
    batch.set(msgRef, msgPayload);
    if (boxSnap.exists()) {
      batch.update(boxRef, {
        messageIds: nextIds,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(boxRef, {
        accountId: params.account.id,
        messageIds: nextIds,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    const savedSnap = await getDoc(msgRef);
    return {
      id: msgRef.id,
      ...(savedSnap.data() as Omit<StudentMessage, 'id'>),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `studentMessages/${msgRef.id}`);
  }
}

export async function fetchStudentSentMessages(
  account: StudentPortalAccount,
): Promise<StudentMessage[]> {
  const boxPath = `studentMessageBoxes/${account.id}`;
  try {
    const boxSnap = await getDoc(doc(db, 'studentMessageBoxes', account.id));
    if (!boxSnap.exists()) return [];
    const data = boxSnap.data() as { messageIds?: unknown };
    const messageIds = Array.isArray(data.messageIds)
      ? data.messageIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [];
    if (messageIds.length === 0) return [];

    const results = await Promise.all(
      messageIds.map(async (id) => {
        try {
          const snap = await getDoc(doc(db, 'studentMessages', id));
          if (!snap.exists()) return null;
          return {
            id: snap.id,
            ...(snap.data() as Omit<StudentMessage, 'id'>),
          } as StudentMessage;
        } catch {
          return null;
        }
      }),
    );

    return results
      .filter((m): m is StudentMessage => m !== null)
      .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, boxPath);
  }
}
