interface VercelLikeRequest {
  method?: string;
  body?: unknown;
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

  const apiKey = getConfiguredImgbbKey();

  if (req.method === 'GET') {
    res.status(200).json({ configured: apiKey.length > 0 });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!apiKey) {
    res.status(503).json({
      error:
        'IMGBB_API_KEY is not configured. Add IMGBB_API_KEY (without VITE_ prefix) in Vercel Environment Variables and redeploy.',
    });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const cleanedBase64 = rawBase64.replace(/^data:image\/[a-z0-9+.-]+;base64,/i, '');

    if (!cleanedBase64 || cleanedBase64.length > 6_000_000) {
      res.status(400).json({ error: 'Invalid or oversized image payload.' });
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
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unexpected upload proxy error.',
    });
  }
}

export default handleImgbbUploadRequest;
