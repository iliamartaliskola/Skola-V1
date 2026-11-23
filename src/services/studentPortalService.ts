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
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  MAX_LENGTHS,
  StudentAssignment,
  StudentAssignmentConfirmation,
  StudentAssignmentConfirmationStatus,
  StudentAssignmentTargetScope,
  StudentAssignmentType,
  StudentPortalAccount,
  StudentResetRequest,
} from '../types';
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

export async function provisionStudentPortalAccount(params: {
  username: string;
  displayName: string;
  groupName?: string;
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

    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as Partial<StudentPortalAccount>;
      if (existingData.username && existingData.username !== normalizedUsername) {
        throw new Error('ეს შესაყვანი სახელი უკვე დაკავებულია სხვა მოსწავლის მიერ.');
      }
      await updateDoc(docRef, {
        displayName: cleanDisplayName,
        groupName: groupClean,
        passwordSalt,
        passwordVerifier,
        lastProof: '',
        mustChangePassword: true,
        isActive: params.isActive ?? true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        username: normalizedUsername,
        displayName: cleanDisplayName,
        groupName: groupClean,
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
    isActive: boolean;
  },
): Promise<void> {
  const path = `studentPortalAccounts/${accountId}`;
  try {
    await updateDoc(doc(db, 'studentPortalAccounts', accountId), {
      displayName: updates.displayName.trim().slice(0, MAX_LENGTHS.name),
      groupName: (updates.groupName || '').trim().slice(0, MAX_LENGTHS.category),
      isActive: updates.isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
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

// ============================================================================
// Student Operations (Public /moswavle Portal)
// ============================================================================

export interface StudentPortalSession {
  account: StudentPortalAccount;
}

const STUDENT_SESSION_STORAGE_KEY = 'ilia_student_portal_session_v1';

interface StoredStudentSession {
  accountId: string;
  username: string;
  sessionHash: string;
  savedAt: number;
}

async function computeStudentSessionHash(account: {
  passwordVerifier: string;
  passwordSalt: string;
}): Promise<string> {
  return sha256Hex(`${account.passwordVerifier}:${account.passwordSalt}`);
}

export async function saveStudentPortalSession(account: StudentPortalAccount): Promise<void> {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const sessionHash = await computeStudentSessionHash(account);
    const record: StoredStudentSession = {
      accountId: account.id,
      username: account.username,
      sessionHash,
      savedAt: Date.now(),
    };
    window.localStorage.setItem(STUDENT_SESSION_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota or private-mode access errors
  }
}

export function clearStudentPortalSession(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(STUDENT_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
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
      typeof parsed.sessionHash !== 'string' ||
      !parsed.accountId ||
      !parsed.sessionHash
    ) {
      return null;
    }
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
}): Promise<StudentAssignmentConfirmation> {
  const confirmationId = `${params.assignmentId}__${params.account.id}`;
  const path = `studentAssignmentConfirmations/${confirmationId}`;
  const docRef = doc(db, 'studentAssignmentConfirmations', confirmationId);

  try {
    const existing = await getDoc(docRef);
    const cleanNote = (params.studentNote || '').trim().slice(0, 500);
    const cleanGroup = (params.account.groupName || '').trim().slice(0, 60);

    if (existing.exists()) {
      await updateDoc(docRef, {
        studentDisplayName: params.account.displayName.slice(0, 120),
        groupName: cleanGroup,
        status: params.status,
        studentNote: cleanNote,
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
