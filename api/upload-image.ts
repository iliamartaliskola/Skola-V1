import { isAdminConfigured } from './_lib/firebaseAdmin.js';
import { bearerToken, stepUpRequired, verifyAdminToken } from './_lib/adminGuard.js';

interface VercelLikeRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
  on?: (event: string, listener: (chunk: Buffer | string) => void) => void;
}

interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  json: (data: unknown) => void;
  setHeader?: (name: string, value: string) => void;
}

function getConfiguredImgbbKey(): string {
  return (process.env.IMGBB_API_KEY || process.env.VITE_IMGBB_API_KEY || '').trim();
}


const MAX_BASE64_CHARS = 6_000_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function headerValue(req: VercelLikeRequest, name: string): string {
  const v = req.headers?.[name];
  return (Array.isArray(v) ? v[0] : v) || '';
}

function clientKey(req: VercelLikeRequest): string {
  const fwd = headerValue(req, 'x-forwarded-for').split(',')[0].trim();
  return fwd || req.socket?.remoteAddress || 'unknown';
}

function isRateLimited(key: string): boolean {
  const now = Date.now();
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets) if (v.resetAt <= now) rateBuckets.delete(k);
  }
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT_MAX;
}

function isSameOrigin(req: VercelLikeRequest): boolean {
  const origin = headerValue(req, 'origin');
  if (!origin) return true; // non-browser caller; auth is still required
  try {
    const host = headerValue(req, 'x-forwarded-host') || headerValue(req, 'host');
    return !host || new URL(origin).host === host;
  } catch {
    return false;
  }
}

const LEGACY_FIREBASE_API_KEY = process.env.FIREBASE_API_KEY || 'AIzaSyAh6LuaL1ku2AUwAXz7GjY01EB5g3zW9xI';
const LEGACY_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0788239688';
const LEGACY_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'ai-studio-edca675f-e848-4f60-b8c8-0793ff41ec9c';
const LEGACY_BOOTSTRAP_EMAIL = 'ilia.martali.skola@gmail.com';

/** Rollout fallback: used only until FIREBASE_SERVICE_ACCOUNT is configured (no step-up check possible). */
async function legacyIsAuthorizedAdmin(req: VercelLikeRequest): Promise<boolean> {
  const idToken = bearerToken(req.headers);
  if (!idToken) return false;
  try {
    const lookup = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(LEGACY_FIREBASE_API_KEY)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }), signal: AbortSignal.timeout(8000) },
    );
    if (!lookup.ok) return false;
    const data = (await lookup.json()) as { users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }> };
    const user = data.users?.[0];
    if (!user?.localId || user.emailVerified !== true) return false;
    if ((user.email || '').toLowerCase() === LEGACY_BOOTSTRAP_EMAIL) return true;
    const docUrl =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(LEGACY_PROJECT_ID)}` +
      `/databases/${encodeURIComponent(LEGACY_DATABASE_ID)}/documents/admins/${encodeURIComponent(user.localId)}`;
    const adminDoc = await fetch(docUrl, { headers: { Authorization: `Bearer ${idToken}` }, signal: AbortSignal.timeout(8000) });
    return adminDoc.ok;
  } catch {
    return false;
  }
}

/**
 * Verifies the Firebase ID token with the Admin SDK (revocation checked), that the user is an
 * admin/teacher (mirrors firestore.rules) and, when a second step is enrolled or enforced, that
 * a valid step-up claim is present.
 */
async function isAuthorizedAdmin(req: VercelLikeRequest): Promise<boolean> {
  if (process.env.UPLOAD_ALLOW_ANONYMOUS === 'true') return true;
  if (!isAdminConfigured()) return legacyIsAuthorizedAdmin(req);
  try {
    const ctx = await verifyAdminToken(bearerToken(req.headers));
    if (!ctx) return false;
    if (ctx.stepUpValid) return true;
    return !(await stepUpRequired(ctx.uid));
  } catch {
    return false;
  }
}

/** Checks the decoded file signature so only real images are forwarded upstream. */
function looksLikeImage(base64: string): boolean {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64.slice(0, 4096))) return false;
  const head = Buffer.from(base64.slice(0, 64), 'base64');
  const hex = head.subarray(0, 16).toString('hex');
  const ascii = head.subarray(0, 16).toString('latin1');
  return (
    hex.startsWith('ffd8ff') ||
    hex.startsWith('89504e47') ||
    ascii.startsWith('GIF8') ||
    (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP') ||
    ascii.startsWith('BM') ||
    ascii.slice(4, 8) === 'ftyp' ||
    hex.startsWith('49492a00') ||
    hex.startsWith('4d4d002a') ||
    hex.startsWith('00000100')
  );
}

async function readJsonBody(req: VercelLikeRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (!req.on) return {};

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const maxBytes = 6 * 1024 * 1024;

    req.on?.('data', (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(buf);
    });
    req.on?.('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on?.('error', (err: unknown) => reject(err));
  });
}

export async function handleImgbbUploadRequest(
  req: VercelLikeRequest,
  res: VercelLikeResponse,
): Promise<void> {
  res.setHeader?.('Cache-Control', 'no-store');
  res.setHeader?.('X-Content-Type-Options', 'nosniff');

  const apiKey = getConfiguredImgbbKey();

  if (req.method === 'GET') {
    res.status(200).json({ configured: apiKey.length > 0 });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!isSameOrigin(req)) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  if (isRateLimited(clientKey(req))) {
    res.setHeader?.('Retry-After', '60');
    res.status(429).json({ error: 'Too many uploads. Please try again in a minute.' });
    return;
  }

  if (!apiKey) {
    res.status(503).json({
      error:
        'IMGBB_API_KEY is not configured. Add IMGBB_API_KEY (without VITE_ prefix) in Vercel Environment Variables and redeploy.',
    });
    return;
  }

  if (!(await isAuthorizedAdmin(req))) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const cleanedBase64 = rawBase64.replace(/^data:image\/[a-z0-9+.-]+;base64,/i, '');

    if (!cleanedBase64 || cleanedBase64.length > MAX_BASE64_CHARS) {
      res.status(400).json({ error: 'Invalid or oversized image payload.' });
      return;
    }
    if (!looksLikeImage(cleanedBase64)) {
      res.status(415).json({ error: 'Unsupported file type. Only images are allowed.' });
      return;
    }

    const rawName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
    const safeName = rawName
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .slice(0, 60);

    const formBody = new URLSearchParams();
    formBody.set('key', apiKey);
    formBody.set('image', cleanedBase64);
    if (safeName) {
      formBody.set('name', safeName);
    }

    const upstream = await fetch('https://api.imgbb.com/1/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formBody.toString(),
      signal: AbortSignal.timeout(25000),
    });

    const json = (await upstream.json().catch(() => null)) as
      | {
          success?: boolean;
          data?: { url?: string; display_url?: string };
          error?: { message?: string };
        }
      | null;

    if (!upstream.ok || !json?.success) {
      res.status(upstream.status || 502).json({
        error: json?.error?.message || `ImgBB upload failed (${upstream.status})`,
      });
      return;
    }

    const uploadedUrl = json.data?.display_url || json.data?.url || '';
    if (!uploadedUrl || !uploadedUrl.startsWith('https://')) {
      res.status(502).json({ error: 'ImgBB did not return a valid HTTPS image URL.' });
      return;
    }

    res.status(200).json({ url: uploadedUrl });
  } catch (err) {
    const tooLarge = err instanceof Error && err.message === 'Payload too large';
    res.status(tooLarge ? 413 : 500).json({
      error: tooLarge ? 'Payload too large.' : 'Unexpected upload proxy error.',
    });
  }
}

export default handleImgbbUploadRequest;
