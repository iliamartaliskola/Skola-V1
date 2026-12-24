import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { auth } from '../firebase';

export interface PasskeyInfo {
  id: string;
  label: string;
  createdAt: number | null;
  lastUsedAt: number | null;
}

export interface AdminSecurityStatus {
  email: string;
  stepUpValid: boolean;
  enforced: boolean;
  hasFactor: boolean;
  passkeyCount: number;
  totpEnabled: boolean;
  passkeys?: PasskeyInfo[];
  recoveryRemaining?: number;
}

export class AdminAuthError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function call<T>(action: string, extra: Record<string, unknown> = {}): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new AdminAuthError('ავტორიზაცია საჭიროა', 401);
  const token = await user.getIdToken();
  let res: Response;
  try {
    res = await fetch('/api/admin-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action, ...extra }),
    });
  } catch {
    throw new AdminAuthError('კავშირის შეცდომა', 0);
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new AdminAuthError(data.error || 'მოქმედება ვერ შესრულდა', res.status);
  return data as T;
}

/** Pulls the new custom claims (pk / pkExp) into the current ID token. */
export async function refreshClaims(): Promise<void> {
  await auth.currentUser?.getIdToken(true);
}

export const getAdminStatus = () => call<AdminSecurityStatus>('status');

function webauthnMessage(err: unknown): string {
  const name = (err as { name?: string })?.name;
  if (name === 'NotAllowedError') return 'ოპერაცია გაუქმდა ან დრო ამოიწურა';
  if (name === 'InvalidStateError') return 'ეს მოწყობილობა უკვე დამატებულია';
  return 'პასკეის გამოყენება ვერ მოხერხდა';
}

export async function registerPasskey(label: string): Promise<{ recoveryCodes?: string[]; stepUp: boolean }> {
  const { options } = await call<{ options: Parameters<typeof startRegistration>[0]['optionsJSON'] }>(
    'passkey-register-options',
  );
  let response;
  try {
    response = await startRegistration({ optionsJSON: options });
  } catch (err) {
    throw new AdminAuthError(webauthnMessage(err), 0);
  }
  const result = await call<{ recoveryCodes?: string[]; stepUp: boolean }>('passkey-register-verify', {
    response,
    label,
  });
  await refreshClaims();
  return result;
}

export async function authenticateWithPasskey(): Promise<void> {
  const { options } = await call<{ options: Parameters<typeof startAuthentication>[0]['optionsJSON'] }>(
    'passkey-auth-options',
  );
  let response;
  try {
    response = await startAuthentication({ optionsJSON: options });
  } catch (err) {
    throw new AdminAuthError(webauthnMessage(err), 0);
  }
  await call('passkey-auth-verify', { response });
  await refreshClaims();
}

export const removePasskey = (id: string) => call<{ ok: true }>('passkey-remove', { id });

export const totpSetup = () => call<{ secret: string; uri: string }>('totp-setup');

export async function totpEnable(code: string): Promise<{ recoveryCodes?: string[]; stepUp: boolean }> {
  const r = await call<{ recoveryCodes?: string[]; stepUp: boolean }>('totp-enable', { code });
  await refreshClaims();
  return r;
}

export async function totpVerify(code: string): Promise<void> {
  await call('totp-verify', { code });
  await refreshClaims();
}

export const totpDisable = () => call<{ ok: true }>('totp-disable');

export const regenerateRecoveryCodes = () => call<{ recoveryCodes: string[] }>('recovery-regenerate');

export async function redeemRecoveryCode(code: string): Promise<void> {
  await call('recovery-use', { code });
  await refreshClaims();
}

/** Clears the step-up claim and revokes refresh tokens on every device. Best effort. */
export async function signOutEverywhere(): Promise<void> {
  try {
    await call('sign-out-all');
  } catch {
    /* ignore – the local sign-out still happens */
  }
}
