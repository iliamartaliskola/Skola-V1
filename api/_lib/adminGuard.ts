import { adminAuth, adminDb } from './firebaseAdmin.js';

/**
 * Shared admin verification for serverless functions.
 * Verifies the Firebase ID token (with revocation check), the verified email,
 * the admin status (bootstrap e-mail or admins/{uid}) and the second-step claim.
 */

export const BOOTSTRAP_ADMIN_EMAIL = 'ilia.martali.skola@gmail.com';
export const STEP_UP_TTL_SECONDS = 8 * 60 * 60;

export interface AdminContext {
  uid: string;
  email: string;
  authTime: number;
  /** pk claim present, not expired and bound to this sign-in session. */
  stepUpValid: boolean;
  claims: Record<string, unknown>;
}

export function enforcementEnabled(): boolean {
  return (process.env.ADMIN_ENFORCE_STEPUP || '').trim().toLowerCase() === 'true';
}

export function bearerToken(headers: Record<string, string | string[] | undefined> | undefined): string {
  const raw = headers?.authorization ?? headers?.Authorization;
  const value = Array.isArray(raw) ? raw[0] : raw || '';
  const token = value.startsWith('Bearer ') ? value.slice(7).trim() : '';
  return token.length > 0 && token.length <= 4096 ? token : '';
}

/** Returns null when the token is invalid, revoked, unverified or the user is not an admin. */
export async function verifyAdminToken(idToken: string): Promise<AdminContext | null> {
  if (!idToken) return null;
  try {
    const decoded = await adminAuth().verifyIdToken(idToken, true);
    if (decoded.email_verified !== true || !decoded.email) return null;
    const email = decoded.email.toLowerCase();
    let isAdmin = email === BOOTSTRAP_ADMIN_EMAIL;
    if (!isAdmin) {
      const snap = await adminDb().collection('admins').doc(decoded.uid).get();
      isAdmin = snap.exists;
    }
    if (!isAdmin) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    const claims = decoded as unknown as Record<string, unknown>;
    const stepUpValid =
      claims.pk === true &&
      typeof claims.pkExp === 'number' &&
      claims.pkExp > nowSec &&
      // The step-up must belong to this very sign-in session (a Google sign-in
      // on another device after the step-up does not inherit it).
      claims.pkAuth === decoded.auth_time;

    return { uid: decoded.uid, email, authTime: decoded.auth_time, stepUpValid, claims };
  } catch {
    return null;
  }
}

export async function countFactors(uid: string): Promise<{ passkeys: number; totp: boolean }> {
  const db = adminDb();
  const [pk, totp] = await Promise.all([
    db.collection('adminPasskeys').where('uid', '==', uid).count().get(),
    db.collection('adminTotp').doc(uid).get(),
  ]);
  return { passkeys: pk.data().count, totp: totp.exists && totp.data()?.enabled === true };
}

/** Second step is demanded when enforcement is on or the admin already enrolled a factor. */
export async function stepUpRequired(uid: string): Promise<boolean> {
  if (enforcementEnabled()) return true;
  const f = await countFactors(uid);
  return f.passkeys > 0 || f.totp;
}
