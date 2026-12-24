import crypto from 'node:crypto';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { adminAuth, adminDb, isAdminConfigured } from './_lib/firebaseAdmin.js';
import {
  STEP_UP_TTL_SECONDS,
  bearerToken,
  countFactors,
  enforcementEnabled,
  verifyAdminToken,
  type AdminContext,
} from './_lib/adminGuard.js';

/**
 * Single serverless endpoint for the admin second step (passkeys, TOTP, recovery codes).
 * POST /api/admin-auth  { action, ... }   Authorization: Bearer <Firebase ID token>
 *
 * Env: FIREBASE_SERVICE_ACCOUNT, ADMIN_SECRET_KEY (32 bytes, base64), optional
 *      WEBAUTHN_RP_ID, WEBAUTHN_ORIGIN (comma separated), ADMIN_ENFORCE_STEPUP.
 */

interface Req {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}
interface Res {
  status: (code: number) => Res;
  json: (data: unknown) => void;
  setHeader?: (name: string, value: string) => void;
}

const RP_NAME = 'წმ. ილია მართლის სკოლა';
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const LOCK_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 5;
const MAX_PASSKEYS = 10;
const RECOVERY_COUNT = 10;
const ALLOWED_TRANSPORTS = ['usb', 'nfc', 'ble', 'internal', 'hybrid', 'smart-card'];

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const GENERIC = 'მოქმედება ვერ შესრულდა';

// ---------- request helpers ----------

function header(req: Req, name: string): string {
  const v = req.headers?.[name];
  return ((Array.isArray(v) ? v[0] : v) || '').trim();
}

function host(req: Req): string {
  return header(req, 'x-forwarded-host').split(',')[0].trim() || header(req, 'host');
}

function isLocalHost(h: string): boolean {
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(h);
}

function rpId(req: Req): string {
  const env = (process.env.WEBAUTHN_RP_ID || '').trim();
  if (env) return env;
  return host(req).replace(/:\d+$/, '');
}

function allowedOrigins(req: Req): string[] {
  const env = (process.env.WEBAUTHN_ORIGIN || '').trim();
  if (env) return env.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
  const h = host(req);
  if (!h) return [];
  return [`${isLocalHost(h) ? 'http' : 'https'}://${h}`];
}

function sameOrigin(req: Req): boolean {
  const origin = header(req, 'origin').replace(/\/$/, '');
  if (!origin) return false; // browsers always send Origin on cross/same-origin POST
  const list = allowedOrigins(req);
  if (list.includes(origin)) return true;
  // Same host as the request itself (covers preview deployments / www vs apex when env is unset).
  try {
    return !process.env.WEBAUTHN_ORIGIN && new URL(origin).host === host(req);
  } catch {
    return false;
  }
}

function clientIp(req: Req): string {
  return header(req, 'x-forwarded-for').split(',')[0].trim() || req.socket?.remoteAddress || '';
}

function parseBody(req: Req): Record<string, unknown> {
  if (req.body && typeof req.body === 'object') return req.body as Record<string, unknown>;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

function str(v: unknown, max = 256): string {
  return typeof v === 'string' ? v.slice(0, max) : '';
}

// ---------- crypto helpers ----------

function secretKey(): Buffer {
  const key = Buffer.from((process.env.ADMIN_SECRET_KEY || '').trim(), 'base64');
  if (key.length !== 32) throw new HttpError(503, 'Server is not configured');
  return key;
}

export function encryptSecret(plain: string, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ['v1', iv.toString('base64url'), tag.toString('base64url'), ct.toString('base64url')].join('.');
}

export function decryptSecret(payload: string, key: Buffer): string {
  const [v, iv, tag, ct] = payload.split('.');
  if (v !== 'v1' || !iv || !tag || !ct) throw new Error('bad payload');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(ct, 'base64url')), decipher.final()]).toString('utf8');
}

// ---------- TOTP (RFC 6238, SHA-1, 6 digits, 30 s) ----------

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of s.replace(/=+$/, '').toUpperCase()) {
    const idx = B32.indexOf(ch);
    if (idx < 0) throw new Error('bad base32');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function totpAt(secret: Buffer, step: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', secret).update(msg).digest();
  const off = h[h.length - 1] & 15;
  const bin =
    ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(bin % 1_000_000).padStart(6, '0');
}

/** Returns the matching time step (within ±1) or null. */
export function verifyTotp(secret: Buffer, code: string, nowMs = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const current = Math.floor(nowMs / 30000);
  let matched: number | null = null;
  for (const delta of [-1, 0, 1]) {
    const step = current + delta;
    const expected = Buffer.from(totpAt(secret, step));
    if (crypto.timingSafeEqual(expected, Buffer.from(code)) && matched === null) matched = step;
  }
  return matched;
}

// ---------- recovery codes ----------

const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export function generateRecoveryCodes(n = RECOVERY_COUNT): string[] {
  return Array.from({ length: n }, () => {
    const bytes = crypto.randomBytes(10);
    const chars = Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
    return `${chars.slice(0, 5)}-${chars.slice(5)}`;
  });
}

export function normalizeRecovery(code: string): string {
  return code.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function hashRecovery(code: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${normalizeRecovery(code)}`).digest('hex');
}

function buildRecoveryDoc(codes: string[]) {
  return {
    codes: codes.map((c) => {
      const salt = crypto.randomBytes(16).toString('hex');
      return { salt, hash: hashRecovery(c, salt), used: false };
    }),
    createdAt: FieldValue.serverTimestamp(),
  };
}

// ---------- audit, rate limit, claims ----------

async function audit(req: Req, ctx: Pick<AdminContext, 'uid' | 'email'>, event: string, extra: Record<string, unknown> = {}) {
  try {
    await adminDb().collection('adminAuditLog').add({
      uid: ctx.uid,
      email: ctx.email,
      event,
      ip: clientIp(req).slice(0, 64),
      ua: header(req, 'user-agent').slice(0, 200),
      at: FieldValue.serverTimestamp(),
      ...extra,
    });
  } catch {
    /* audit is best-effort */
  }
}

async function assertNotLocked(uid: string): Promise<void> {
  const snap = await adminDb().collection('adminRate').doc(uid).get();
  const until = snap.exists ? (snap.data()?.lockedUntil as Timestamp | undefined) : undefined;
  if (until && until.toMillis() > Date.now()) throw new HttpError(429, 'ძალიან ბევრი მცდელობა. სცადეთ მოგვიანებით');
}

async function registerFailure(uid: string): Promise<void> {
  const ref = adminDb().collection('adminRate').doc(uid);
  await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const d = snap.data() || {};
    const now = Date.now();
    const start = (d.windowStart as Timestamp | undefined)?.toMillis() ?? 0;
    const fresh = now - start > LOCK_WINDOW_MS;
    const fails = (fresh ? 0 : (d.fails as number) || 0) + 1;
    tx.set(ref, {
      fails,
      windowStart: Timestamp.fromMillis(fresh ? now : start),
      lockedUntil: fails >= MAX_FAILS ? Timestamp.fromMillis(now + LOCK_WINDOW_MS) : null,
    });
  });
}

async function clearFailures(uid: string): Promise<void> {
  await adminDb().collection('adminRate').doc(uid).delete().catch(() => undefined);
}

async function grantStepUp(ctx: AdminContext): Promise<{ pkExp: number }> {
  const user = await adminAuth().getUser(ctx.uid);
  const pkExp = Math.floor(Date.now() / 1000) + STEP_UP_TTL_SECONDS;
  await adminAuth().setCustomUserClaims(ctx.uid, {
    ...(user.customClaims || {}),
    pk: true,
    pkExp,
    pkAuth: ctx.authTime,
  });
  return { pkExp };
}

// ---------- challenges ----------

async function saveChallenge(uid: string, type: 'reg' | 'auth', challenge: string) {
  await adminDb().collection('adminChallenges').doc(uid).set({
    challenge,
    type,
    expiresAt: Timestamp.fromMillis(Date.now() + CHALLENGE_TTL_MS),
  });
}

/** Single use: always deleted once read. */
async function consumeChallenge(uid: string, type: 'reg' | 'auth'): Promise<string> {
  const ref = adminDb().collection('adminChallenges').doc(uid);
  return adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpError(400, GENERIC);
    tx.delete(ref);
    const d = snap.data() as { challenge: string; type: string; expiresAt: Timestamp };
    if (d.type !== type || d.expiresAt.toMillis() < Date.now()) throw new HttpError(400, GENERIC);
    return d.challenge;
  });
}

// ---------- actions ----------

function requireStepUp(ctx: AdminContext) {
  if (!ctx.stepUpValid) throw new HttpError(403, 'საჭიროა მეორე ეტაპის დადასტურება');
}

async function listPasskeys(uid: string) {
  const snap = await adminDb().collection('adminPasskeys').where('uid', '==', uid).get();
  return snap.docs
    .map((d) => {
      const x = d.data();
      return {
        id: d.id,
        label: String(x.label || ''),
        createdAt: (x.createdAt as Timestamp | undefined)?.toMillis() ?? null,
        lastUsedAt: (x.lastUsedAt as Timestamp | undefined)?.toMillis() ?? null,
      };
    })
    .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
}

async function recoveryRemaining(uid: string): Promise<number> {
  const snap = await adminDb().collection('adminRecovery').doc(uid).get();
  const codes = (snap.data()?.codes as Array<{ used: boolean }> | undefined) || [];
  return codes.filter((c) => !c.used).length;
}

async function ensureRecoveryCodes(uid: string): Promise<string[] | undefined> {
  const ref = adminDb().collection('adminRecovery').doc(uid);
  const snap = await ref.get();
  if (snap.exists) return undefined;
  const codes = generateRecoveryCodes();
  await ref.set(buildRecoveryDoc(codes));
  return codes;
}

async function handle(action: string, body: Record<string, unknown>, ctx: AdminContext, req: Req) {
  const db = adminDb();
  const factors = await countFactors(ctx.uid);
  const hasFactor = factors.passkeys > 0 || factors.totp;
  const needStepUpForManage = () => {
    if (hasFactor) requireStepUp(ctx);
  };

  switch (action) {
    case 'status': {
      const base = {
        email: ctx.email,
        stepUpValid: ctx.stepUpValid,
        enforced: enforcementEnabled(),
        hasFactor,
        passkeyCount: factors.passkeys,
        totpEnabled: factors.totp,
      };
      if (!ctx.stepUpValid && hasFactor) return base;
      return {
        ...base,
        passkeys: await listPasskeys(ctx.uid),
        recoveryRemaining: await recoveryRemaining(ctx.uid),
      };
    }

    case 'passkey-register-options': {
      needStepUpForManage();
      if (factors.passkeys >= MAX_PASSKEYS) throw new HttpError(400, 'მოწყობილობების ლიმიტი ამოწურულია');
      const existing = await db.collection('adminPasskeys').where('uid', '==', ctx.uid).get();
      const options = await generateRegistrationOptions({
        rpName: RP_NAME,
        rpID: rpId(req),
        userName: ctx.email,
        userID: new TextEncoder().encode(ctx.uid),
        attestationType: 'none',
        excludeCredentials: existing.docs.map((d) => ({
          id: d.id,
          transports: (d.data().transports || []) as AuthenticatorTransport[],
        })),
        authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
      });
      await saveChallenge(ctx.uid, 'reg', options.challenge);
      return { options };
    }

    case 'passkey-register-verify': {
      needStepUpForManage();
      const challenge = await consumeChallenge(ctx.uid, 'reg');
      const response = body.response as RegistrationResponseJSON | undefined;
      if (!response || typeof response !== 'object') throw new HttpError(400, GENERIC);
      const verification = await verifyRegistrationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: allowedOrigins(req),
        expectedRPID: rpId(req),
        requireUserVerification: true,
      });
      if (!verification.verified || !verification.registrationInfo) throw new HttpError(400, GENERIC);
      const { credential } = verification.registrationInfo;
      const label = str(body.label, 60).trim() || 'ახალი მოწყობილობა';
      const transports = (credential.transports || response.response.transports || []).filter((t) =>
        ALLOWED_TRANSPORTS.includes(t),
      );
      const ref = db.collection('adminPasskeys').doc(credential.id);
      if ((await ref.get()).exists) throw new HttpError(400, GENERIC);
      await ref.set({
        uid: ctx.uid,
        publicKey: Buffer.from(credential.publicKey).toString('base64url'),
        counter: credential.counter,
        transports,
        label,
        createdAt: FieldValue.serverTimestamp(),
        lastUsedAt: null,
      });
      const recoveryCodes = await ensureRecoveryCodes(ctx.uid);
      const grant = hasFactor ? null : await grantStepUp(ctx); // first factor = proof of possession
      await audit(req, ctx, 'passkey-register', { label });
      return { ok: true, recoveryCodes, stepUp: !!grant };
    }

    case 'passkey-auth-options': {
      await assertNotLocked(ctx.uid);
      const keys = await db.collection('adminPasskeys').where('uid', '==', ctx.uid).get();
      if (keys.empty) throw new HttpError(400, GENERIC);
      const options = await generateAuthenticationOptions({
        rpID: rpId(req),
        userVerification: 'required',
        allowCredentials: keys.docs.map((d) => ({
          id: d.id,
          transports: (d.data().transports || []) as AuthenticatorTransport[],
        })),
      });
      await saveChallenge(ctx.uid, 'auth', options.challenge);
      return { options };
    }

    case 'passkey-auth-verify': {
      await assertNotLocked(ctx.uid);
      const challenge = await consumeChallenge(ctx.uid, 'auth');
      const response = body.response as AuthenticationResponseJSON | undefined;
      const credId = response && typeof response.id === 'string' ? response.id : '';
      if (!credId) throw new HttpError(400, GENERIC);
      const ref = db.collection('adminPasskeys').doc(credId);
      const snap = await ref.get();
      const data = snap.data();
      if (!snap.exists || !data || data.uid !== ctx.uid) {
        await registerFailure(ctx.uid);
        throw new HttpError(400, GENERIC);
      }
      let verified = false;
      let newCounter = data.counter as number;
      try {
        const result = await verifyAuthenticationResponse({
          response: response!,
          expectedChallenge: challenge,
          expectedOrigin: allowedOrigins(req),
          expectedRPID: rpId(req),
          requireUserVerification: true,
          credential: {
            id: credId,
            publicKey: new Uint8Array(Buffer.from(data.publicKey as string, 'base64url')),
            counter: data.counter as number,
            transports: (data.transports || []) as AuthenticatorTransport[],
          },
        });
        verified = result.verified;
        newCounter = result.authenticationInfo.newCounter;
      } catch {
        verified = false;
      }
      if (!verified) {
        await registerFailure(ctx.uid);
        await audit(req, ctx, 'passkey-auth-fail');
        throw new HttpError(400, GENERIC);
      }
      await ref.update({ counter: newCounter, lastUsedAt: FieldValue.serverTimestamp() });
      await clearFailures(ctx.uid);
      const grant = await grantStepUp(ctx);
      await audit(req, ctx, 'passkey-auth-ok', { credential: credId.slice(0, 12) });
      return { ok: true, ...grant };
    }

    case 'passkey-remove': {
      requireStepUp(ctx);
      const id = str(body.id, 600);
      if (!id) throw new HttpError(400, GENERIC);
      const ref = db.collection('adminPasskeys').doc(id);
      const snap = await ref.get();
      if (!snap.exists || snap.data()?.uid !== ctx.uid) throw new HttpError(400, GENERIC);
      if (factors.passkeys <= 1 && !factors.totp) {
        throw new HttpError(400, 'ბოლო მეორე ფაქტორის წაშლა შეუძლებელია — ჯერ დაამატეთ სხვა');
      }
      await ref.delete();
      await audit(req, ctx, 'passkey-remove', { label: String(snap.data()?.label || '') });
      return { ok: true };
    }

    case 'totp-setup': {
      needStepUpForManage();
      if (factors.totp) throw new HttpError(400, 'ავთენტიფიკატორი უკვე ჩართულია');
      const secret = crypto.randomBytes(20);
      await db
        .collection('adminTotp')
        .doc(ctx.uid)
        .set({
          secretEnc: encryptSecret(secret.toString('base64url'), secretKey()),
          enabled: false,
          lastUsedStep: 0,
          createdAt: FieldValue.serverTimestamp(),
        });
      const b32 = base32Encode(secret);
      const uri =
        `otpauth://totp/${encodeURIComponent('Skola Admin:' + ctx.email)}` +
        `?secret=${b32}&issuer=${encodeURIComponent('Skola Admin')}&algorithm=SHA1&digits=6&period=30`;
      return { secret: b32, uri };
    }

    case 'totp-enable': {
      await assertNotLocked(ctx.uid);
      needStepUpForManage();
      const ref = db.collection('adminTotp').doc(ctx.uid);
      const snap = await ref.get();
      const d = snap.data();
      if (!d || d.enabled === true) throw new HttpError(400, GENERIC);
      const secret = Buffer.from(decryptSecret(d.secretEnc as string, secretKey()), 'base64url');
      const step = verifyTotp(secret, str(body.code, 12).replace(/\s/g, ''));
      if (step === null) {
        await registerFailure(ctx.uid);
        throw new HttpError(400, 'კოდი არასწორია');
      }
      await ref.update({ enabled: true, lastUsedStep: step, enabledAt: FieldValue.serverTimestamp() });
      await clearFailures(ctx.uid);
      const recoveryCodes = await ensureRecoveryCodes(ctx.uid);
      const grant = hasFactor ? null : await grantStepUp(ctx);
      await audit(req, ctx, 'totp-enable');
      return { ok: true, recoveryCodes, stepUp: !!grant };
    }

    case 'totp-verify': {
      await assertNotLocked(ctx.uid);
      const ref = db.collection('adminTotp').doc(ctx.uid);
      const snap = await ref.get();
      const d = snap.data();
      if (!d || d.enabled !== true) throw new HttpError(400, GENERIC);
      const secret = Buffer.from(decryptSecret(d.secretEnc as string, secretKey()), 'base64url');
      const step = verifyTotp(secret, str(body.code, 12).replace(/\s/g, ''));
      let ok = false;
      if (step !== null) {
        // Replay protection: each time step may be used once.
        ok = await db.runTransaction(async (tx) => {
          const cur = await tx.get(ref);
          const last = (cur.data()?.lastUsedStep as number) || 0;
          if (step <= last) return false;
          tx.update(ref, { lastUsedStep: step });
          return true;
        });
      }
      if (!ok) {
        await registerFailure(ctx.uid);
        await audit(req, ctx, 'totp-fail');
        throw new HttpError(400, 'კოდი არასწორია');
      }
      await clearFailures(ctx.uid);
      const grant = await grantStepUp(ctx);
      await audit(req, ctx, 'totp-ok');
      return { ok: true, ...grant };
    }

    case 'totp-disable': {
      requireStepUp(ctx);
      if (!factors.totp) throw new HttpError(400, GENERIC);
      if (factors.passkeys === 0) {
        throw new HttpError(400, 'ბოლო მეორე ფაქტორის გამორთვა შეუძლებელია — ჯერ დაამატეთ პასკეი');
      }
      await db.collection('adminTotp').doc(ctx.uid).delete();
      await audit(req, ctx, 'totp-disable');
      return { ok: true };
    }

    case 'recovery-regenerate': {
      if (!hasFactor) throw new HttpError(400, 'ჯერ დააყენეთ პასკეი ან ავთენტიფიკატორი');
      requireStepUp(ctx);
      const codes = generateRecoveryCodes();
      await db.collection('adminRecovery').doc(ctx.uid).set(buildRecoveryDoc(codes));
      await audit(req, ctx, 'recovery-regenerate');
      return { ok: true, recoveryCodes: codes };
    }

    case 'recovery-use': {
      await assertNotLocked(ctx.uid);
      const input = normalizeRecovery(str(body.code, 40));
      const ref = db.collection('adminRecovery').doc(ctx.uid);
      const ok =
        input.length === 10 &&
        (await db.runTransaction(async (tx) => {
          const snap = await tx.get(ref);
          const codes = (snap.data()?.codes || []) as Array<{ salt: string; hash: string; used: boolean }>;
          let found = -1;
          codes.forEach((c, i) => {
            if (c.used) return;
            const a = Buffer.from(hashRecovery(input, c.salt));
            const b = Buffer.from(c.hash);
            if (a.length === b.length && crypto.timingSafeEqual(a, b)) found = i;
          });
          if (found < 0) return false;
          codes[found] = { ...codes[found], used: true };
          tx.update(ref, { codes });
          return true;
        }));
      if (!ok) {
        await registerFailure(ctx.uid);
        await audit(req, ctx, 'recovery-fail');
        throw new HttpError(400, 'კოდი არასწორია');
      }
      await clearFailures(ctx.uid);
      const grant = await grantStepUp(ctx);
      await audit(req, ctx, 'recovery-ok');
      return { ok: true, ...grant, recoveryRemaining: await recoveryRemaining(ctx.uid) };
    }

    case 'sign-out-all': {
      const user = await adminAuth().getUser(ctx.uid);
      await adminAuth().setCustomUserClaims(ctx.uid, { ...(user.customClaims || {}), pk: false, pkExp: 0, pkAuth: 0 });
      await adminAuth().revokeRefreshTokens(ctx.uid);
      await audit(req, ctx, 'sign-out-all');
      return { ok: true };
    }

    default:
      throw new HttpError(400, GENERIC);
  }
}

export default async function handler(req: Req, res: Res): Promise<void> {
  res.setHeader?.('Cache-Control', 'no-store');
  res.setHeader?.('X-Content-Type-Options', 'nosniff');

  try {
    if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
    if (!sameOrigin(req)) throw new HttpError(403, 'Forbidden');
    if (!isAdminConfigured()) throw new HttpError(503, 'Server is not configured');

    const ctx = await verifyAdminToken(bearerToken(req.headers));
    if (!ctx) throw new HttpError(401, 'ავტორიზაცია საჭიროა');

    const body = parseBody(req);
    const action = typeof body.action === 'string' ? body.action : '';
    const result = await handle(action, body, ctx, req);
    res.status(200).json(result);
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
    } else {
      // Never leak internals or secrets.
      console.error('admin-auth error', err instanceof Error ? err.name : 'unknown');
      res.status(500).json({ error: GENERIC });
    }
  }
}
