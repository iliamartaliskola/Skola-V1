import { createHash, pbkdf2, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { FieldValue } from 'firebase-admin/firestore';
import { adminAuth, adminDb, isAdminConfigured } from './_lib/firebaseAdmin';

/**
 * Student portal authentication (single serverless function to stay inside the
 * Vercel Hobby function limit). POST JSON with an `action` field:
 *
 *   login            { username, password }                -> { ok, token, account }
 *   refresh-session  (Authorization: Bearer <ID token>)    -> { ok, account }
 *   change-password  { currentPassword, newPassword } + Bearer ID token -> { ok, account }
 *   reset-request    { username, note? }                   -> { ok }   (always generic)
 *   logout-noop      -> { ok }  (Firebase sign-out is client-side; nothing to do on server)
 *
 * Verifier scheme (MUST stay identical to src/utils/studentCrypto.ts so existing accounts keep working):
 *   accountId = sha256("ilia-stu:" + normalizedUsername).hex.slice(0, 32)
 *   keyHex    = PBKDF2-HMAC-SHA256(password utf8, salt = bytes(saltHex), 100000 iters, 32 bytes).hex
 *   verifier  = sha256(keyHex as utf8 string).hex
 *
 * Never returns passwordSalt / passwordVerifier / lastProof.
 * When FIREBASE_SERVICE_ACCOUNT is not set: 503 { configured:false } so the client may fall back.
 */

interface VercelLikeRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}
interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  json: (data: unknown) => void;
  setHeader?: (name: string, value: string) => void;
}

const pbkdf2Async = promisify(pbkdf2);
const ACCOUNT_NAMESPACE = 'ilia-stu:';
const PBKDF2_ITERATIONS = 100000;
const MAX_PASSWORD_LEN = 256;
const GENERIC_LOGIN_ERROR = 'მოსწავლის შესაყვანი სახელი ან პაროლი არასწორია.';
const THROTTLED_ERROR = 'ძალიან ბევრი მცდელობა. სცადეთ მოგვიანებით.';

// Throttle policy (persisted in Firestore `authThrottle`, doc id prefixed "student_").
const WINDOW_MS = 15 * 60_000;
const USER_MAX_FAILS = 5;
// Per-IP is deliberately generous: a whole class may share one school NAT address.
const IP_MAX_FAILS = 60;
const RESET_MAX = 10;
const BASE_LOCK_MS = 30_000;
const MAX_LOCK_MS = 60 * 60_000;

function sha256Hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase().replace(/\s+/g, '');
}

function accountIdFor(normalized: string): string {
  return sha256Hex(`${ACCOUNT_NAMESPACE}${normalized}`).slice(0, 32);
}

async function computeVerifier(password: string, saltHex: string): Promise<string> {
  // Mirrors client hexToBytes: strips non-hex chars, floor(len/2) bytes.
  const clean = saltHex.replace(/[^0-9a-f]/gi, '');
  const salt = Buffer.from(clean.slice(0, Math.floor(clean.length / 2) * 2), 'hex');
  const key = await pbkdf2Async(Buffer.from(password, 'utf8'), salt, PBKDF2_ITERATIONS, 32, 'sha256');
  return sha256Hex(key.toString('hex'));
}

function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(String(a), 'utf8');
  const bb = Buffer.from(String(b), 'utf8');
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

function headerValue(req: VercelLikeRequest, name: string): string {
  const v = req.headers?.[name];
  return (Array.isArray(v) ? v[0] : v) || '';
}

function clientIp(req: VercelLikeRequest): string {
  // Vercel overwrites these headers at the edge, so they are not client-spoofable there.
  const real = headerValue(req, 'x-real-ip').trim();
  if (real) return real;
  const fwd = headerValue(req, 'x-forwarded-for').split(',')[0].trim();
  return fwd || req.socket?.remoteAddress || 'unknown';
}

function isSameOrigin(req: VercelLikeRequest): boolean {
  const origin = headerValue(req, 'origin');
  if (!origin) return true;
  try {
    const host = headerValue(req, 'x-forwarded-host') || headerValue(req, 'host');
    return !host || new URL(origin).host === host;
  } catch {
    return false;
  }
}

function parseBody(req: VercelLikeRequest): Record<string, unknown> {
  const b = req.body;
  if (b && typeof b === 'object') return b as Record<string, unknown>;
  if (typeof b === 'string') {
    try {
      const p = JSON.parse(b);
      return p && typeof p === 'object' ? (p as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return {};
}

// ---------------------------------------------------------------- throttle

type ThrottleKind = 'user' | 'ip' | 'reset';

function throttleRef(kind: ThrottleKind, value: string) {
  return adminDb().collection('authThrottle').doc(`student_${kind}_${sha256Hex(value).slice(0, 40)}`);
}

/** Returns ms remaining if currently locked, else 0. */
async function lockRemaining(kind: ThrottleKind, value: string): Promise<number> {
  const snap = await throttleRef(kind, value).get();
  if (!snap.exists) return 0;
  const lockedUntil = Number(snap.get('lockedUntil') || 0);
  return Math.max(0, lockedUntil - Date.now());
}

async function recordFailure(kind: ThrottleKind, value: string): Promise<void> {
  const ref = throttleRef(kind, value);
  const max = kind === 'user' ? USER_MAX_FAILS : kind === 'reset' ? RESET_MAX : IP_MAX_FAILS;
  await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const now = Date.now();
    let fails = 0;
    let windowStart = now;
    if (snap.exists) {
      const ws = Number(snap.get('windowStart') || 0);
      if (now - ws < WINDOW_MS) {
        fails = Number(snap.get('fails') || 0);
        windowStart = ws;
      }
    }
    fails += 1;
    const patch: Record<string, unknown> = {
      fails,
      windowStart,
      updatedAt: FieldValue.serverTimestamp(),
      // lets a Firestore TTL policy on `expireAt` clean old docs (optional)
      expireAt: new Date(now + 24 * 60 * 60_000),
    };
    if (fails >= max) {
      const over = Math.min(fails - max, 10);
      patch.lockedUntil = now + Math.min(MAX_LOCK_MS, BASE_LOCK_MS * 2 ** over);
    }
    tx.set(ref, patch, { merge: true });
  });
}

async function clearFailures(kind: ThrottleKind, value: string): Promise<void> {
  await throttleRef(kind, value).delete().catch(() => undefined);
}

// ---------------------------------------------------------------- helpers

interface AccountData {
  username: string;
  displayName: string;
  groupName?: string;
  photoUrl?: string;
  passwordSalt: string;
  passwordVerifier: string;
  mustChangePassword: boolean;
  isActive: boolean;
}

function publicProfile(id: string, d: AccountData) {
  return {
    id,
    username: d.username,
    displayName: d.displayName,
    groupName: d.groupName || '',
    photoUrl: d.photoUrl || '',
    mustChangePassword: d.mustChangePassword === true,
    isActive: d.isActive === true,
  };
}

async function authedAccountId(req: VercelLikeRequest): Promise<string | null> {
  const auth = headerValue(req, 'authorization');
  const idToken = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!idToken || idToken.length > 4096) return null;
  try {
    const decoded = await adminAuth().verifyIdToken(idToken);
    const accountId = decoded.accountId;
    if (decoded.role !== 'student' || typeof accountId !== 'string' || decoded.uid !== `student_${accountId}`) {
      return null;
    }
    return accountId;
  } catch {
    return null;
  }
}

// Burn comparable CPU for unknown accounts so timing does not reveal existence.
const DUMMY_SALT = '00112233445566778899aabbccddeeff';
const DUMMY_VERIFIER = '0'.repeat(64);

// ---------------------------------------------------------------- handler

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  res.setHeader?.('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  if (!isAdminConfigured()) {
    return res.status(503).json({ ok: false, configured: false });
  }
  if (!isSameOrigin(req)) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }

  const body = parseBody(req);
  const action = typeof body.action === 'string' ? body.action : '';

  try {
    if (action === 'logout-noop') {
      return res.status(200).json({ ok: true });
    }

    if (action === 'login') return await handleLogin(req, res, body);
    if (action === 'refresh-session') return await handleRefresh(req, res);
    if (action === 'change-password') return await handleChangePassword(req, res, body);
    if (action === 'reset-request') return await handleResetRequest(req, res, body);

    return res.status(400).json({ ok: false, error: 'Bad request' });
  } catch {
    // Never leak internals (and never log credentials).
    return res.status(500).json({ ok: false, error: 'სერვერის შეცდომა. სცადეთ მოგვიანებით.' });
  }
}

async function handleLogin(
  req: VercelLikeRequest,
  res: VercelLikeResponse,
  body: Record<string, unknown>,
) {
  const rawUser = typeof body.username === 'string' ? body.username : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const username = normalizeUsername(rawUser);
  if (username.length < 2 || username.length > 60 || !password || password.length > MAX_PASSWORD_LEN) {
    return res.status(401).json({ ok: false, error: GENERIC_LOGIN_ERROR });
  }

  const ip = clientIp(req);
  const accountId = accountIdFor(username);

  const [ipLock, userLock] = await Promise.all([
    lockRemaining('ip', ip),
    lockRemaining('user', accountId),
  ]);
  const remaining = Math.max(ipLock, userLock);
  if (remaining > 0) {
    res.setHeader?.('Retry-After', String(Math.ceil(remaining / 1000)));
    return res.status(429).json({ ok: false, error: THROTTLED_ERROR });
  }

  const snap = await adminDb().collection('studentPortalAccounts').doc(accountId).get();
  const data = snap.exists ? (snap.data() as AccountData) : null;

  const salt = data && typeof data.passwordSalt === 'string' ? data.passwordSalt : DUMMY_SALT;
  const expected = data && typeof data.passwordVerifier === 'string' ? data.passwordVerifier : DUMMY_VERIFIER;
  const derived = await computeVerifier(password, salt);
  const match = safeEqualHex(derived, expected) && data !== null;

  if (!match || !data) {
    await Promise.all([recordFailure('ip', ip), recordFailure('user', accountId)]).catch(() => undefined);
    return res.status(401).json({ ok: false, error: GENERIC_LOGIN_ERROR });
  }
  if (data.isActive !== true) {
    // Correct credentials but suspended: tell the (authenticated) student, issue no token.
    return res
      .status(403)
      .json({ ok: false, error: 'ეს ანგარიში დროებით შეჩერებულია. მიმართეთ სკოლის ადმინისტრაციას.' });
  }

  await clearFailures('user', accountId);
  const token = await adminAuth().createCustomToken(`student_${accountId}`, {
    role: 'student',
    accountId,
  });
  return res.status(200).json({ ok: true, token, account: publicProfile(accountId, data) });
}

async function handleRefresh(req: VercelLikeRequest, res: VercelLikeResponse) {
  const accountId = await authedAccountId(req);
  if (!accountId) return res.status(401).json({ ok: false, error: 'Unauthorized' });
  const snap = await adminDb().collection('studentPortalAccounts').doc(accountId).get();
  const data = snap.exists ? (snap.data() as AccountData) : null;
  if (!data || data.isActive !== true) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }
  return res.status(200).json({ ok: true, account: publicProfile(accountId, data) });
}

async function handleChangePassword(
  req: VercelLikeRequest,
  res: VercelLikeResponse,
  body: Record<string, unknown>,
) {
  const accountId = await authedAccountId(req);
  if (!accountId) return res.status(401).json({ ok: false, error: 'Unauthorized' });

  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (newPassword.length < 6 || newPassword.length > MAX_PASSWORD_LEN || currentPassword.length > MAX_PASSWORD_LEN) {
    return res.status(400).json({ ok: false, error: 'ახალი პაროლი უნდა შეიცავდეს მინიმუმ 6 სიმბოლოს.' });
  }
  if (currentPassword === newPassword) {
    return res.status(400).json({ ok: false, error: 'ახალი პაროლი უნდა განსხვავდებოდეს ძველი პაროლისგან.' });
  }

  const lock = await lockRemaining('user', accountId);
  if (lock > 0) {
    res.setHeader?.('Retry-After', String(Math.ceil(lock / 1000)));
    return res.status(429).json({ ok: false, error: THROTTLED_ERROR });
  }

  const ref = adminDb().collection('studentPortalAccounts').doc(accountId);
  const snap = await ref.get();
  const data = snap.exists ? (snap.data() as AccountData) : null;
  if (!data || data.isActive !== true) return res.status(401).json({ ok: false, error: 'Unauthorized' });

  const oldVerifier = await computeVerifier(currentPassword, data.passwordSalt);
  if (!safeEqualHex(oldVerifier, data.passwordVerifier)) {
    await recordFailure('user', accountId).catch(() => undefined);
    return res.status(403).json({ ok: false, error: 'მიმდინარე პაროლი არასწორია.' });
  }

  // Same salt/verifier format as the client (random 16-byte salt hex).
  const newSalt = Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(16))).toString('hex');
  const newVerifier = await computeVerifier(newPassword, newSalt);
  await ref.update({
    passwordSalt: newSalt,
    passwordVerifier: newVerifier,
    lastProof: '',
    mustChangePassword: false,
    updatedAt: FieldValue.serverTimestamp(),
  });
  await clearFailures('user', accountId);
  return res
    .status(200)
    .json({ ok: true, account: publicProfile(accountId, { ...data, mustChangePassword: false }) });
}

async function handleResetRequest(
  req: VercelLikeRequest,
  res: VercelLikeResponse,
  body: Record<string, unknown>,
) {
  const username = normalizeUsername(typeof body.username === 'string' ? body.username : '');
  const note = (typeof body.note === 'string' ? body.note : '').trim().slice(0, 300);
  const generic = { ok: true };
  if (username.length < 2 || username.length > 60) return res.status(200).json(generic);

  const ip = clientIp(req);
  if ((await lockRemaining('reset', ip)) > 0) {
    return res.status(429).json({ ok: false, error: THROTTLED_ERROR });
  }
  await recordFailure('reset', ip).catch(() => undefined);

  const accountId = accountIdFor(username);
  const snap = await adminDb().collection('studentPortalAccounts').doc(accountId).get();
  if (snap.exists) {
    const dup = await adminDb()
      .collection('studentResetRequests')
      .where('accountId', '==', accountId)
      .where('status', '==', 'pending')
      .limit(1)
      .get();
    if (dup.empty) {
      const doc: Record<string, unknown> = {
        accountId,
        username,
        status: 'pending',
        createdAt: FieldValue.serverTimestamp(),
      };
      if (note) doc.note = note;
      await adminDb().collection('studentResetRequests').add(doc);
    }
  }
  // Identical response whether or not the account exists (no enumeration).
  return res.status(200).json(generic);
}
