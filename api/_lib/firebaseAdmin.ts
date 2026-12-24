import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

/**
 * Shared Firebase Admin bootstrap for serverless functions.
 *
 * Required env var (server-side only, NEVER prefix with VITE_):
 *   FIREBASE_SERVICE_ACCOUNT  – the service-account JSON, either raw JSON or base64-encoded.
 * Optional:
 *   FIRESTORE_DATABASE_ID     – defaults to the project's named database.
 */

const DEFAULT_DATABASE_ID = 'ai-studio-edca675f-e848-4f60-b8c8-0793ff41ec9c';

function loadServiceAccount(): Record<string, unknown> {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not configured');
  const text = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  return JSON.parse(text) as Record<string, unknown>;
}

function getAdminApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  return initializeApp({ credential: cert(loadServiceAccount() as Parameters<typeof cert>[0]) });
}

export function adminAuth() {
  return getAuth(getAdminApp());
}

export function adminDb() {
  return getFirestore(getAdminApp(), process.env.FIRESTORE_DATABASE_ID || DEFAULT_DATABASE_ID);
}

export function isAdminConfigured(): boolean {
  return (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim().length > 0;
}
