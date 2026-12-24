import { auth } from '../firebase';

const IMGBB_PROXY_ENDPOINT = '/api/upload-image';
const IMGBB_DIRECT_ENDPOINT = 'https://api.imgbb.com/1/upload';

let cachedServerConfigured: boolean | null = null;
let inflightStatusCheck: Promise<boolean> | null = null;

function getLegacyViteImgbbKey(): string {
  return (import.meta.env.VITE_IMGBB_API_KEY || '').trim();
}

export function isImgbbConfigured(): boolean {
  if (getLegacyViteImgbbKey().length > 0) return true;
  return cachedServerConfigured === true;
}

export async function checkImgbbStatus(forceRefresh = false): Promise<boolean> {
  if (getLegacyViteImgbbKey().length > 0) {
    cachedServerConfigured = true;
    return true;
  }
  if (!forceRefresh && cachedServerConfigured !== null) {
    return cachedServerConfigured;
  }
  if (!forceRefresh && inflightStatusCheck) {
    return inflightStatusCheck;
  }

  inflightStatusCheck = fetch(IMGBB_PROXY_ENDPOINT, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
    .then(async (res) => {
      if (!res.ok) return false;
      const json = (await res.json().catch(() => null)) as { configured?: boolean } | null;
      return Boolean(json?.configured);
    })
    .catch(() => false)
    .then((result) => {
      cachedServerConfigured = result;
      inflightStatusCheck = null;
      return result;
    });

  return inflightStatusCheck;
}

async function prepareUploadBlob(file: File): Promise<Blob> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return file;
  }

  // Keep lightweight SVGs or GIFs intact if small enough for Vercel serverless payload
  const isSvgOrGif = file.type === 'image/svg+xml' || file.type === 'image/gif';
  if (isSvgOrGif || file.size <= 1.2 * 1024 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1800;
      let { width, height } = img;
      if (width <= maxDim && height <= maxDim && file.size <= 2.2 * 1024 * 1024) {
        resolve(file);
        return;
      }

      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size <= 2.8 * 1024 * 1024) {
            resolve(blob);
            return;
          }
          // Second pass at JPEG 0.8 if PNG or large image still exceeds serverless threshold
          canvas.toBlob(
            (fallbackBlob) => resolve(fallbackBlob || blob || file),
            'image/jpeg',
            0.8,
          );
        },
        outputMime,
        0.84,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      if (!base64) {
        reject(new Error('Failed to encode image for upload.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(blob);
  });
}

export async function uploadImageToImgbb(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selected file must be an image.');
  }

  if (file.size > 25 * 1024 * 1024) {
    throw new Error('Image file is too large (max 25 MB).');
  }

  const uploadBlob = await prepareUploadBlob(file);
  const imageBase64 = await blobToBase64(uploadBlob);

  // Primary path: upload safely via server-side proxy (/api/upload-image using private IMGBB_API_KEY)
  try {
    const idToken = await auth.currentUser?.getIdToken().catch(() => '');
    const proxyRes = await fetch(IMGBB_PROXY_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({
        imageBase64,
        fileName: file.name || 'upload.jpg',
      }),
    });

    const proxyJson = (await proxyRes.json().catch(() => null)) as
      | { url?: string; error?: string }
      | null;

    if (proxyRes.ok && proxyJson?.url && proxyJson.url.startsWith('https://')) {
      cachedServerConfigured = true;
      return proxyJson.url;
    }

    // Only fall back to legacy VITE_ key if the user explicitly configured it as Config
    const legacyKey = getLegacyViteImgbbKey();
    if (!legacyKey || (proxyRes.status !== 404 && proxyRes.status !== 503)) {
      if (proxyRes.status === 503) {
        cachedServerConfigured = false;
      }
      throw new Error(
        proxyJson?.error ||
          'ImgBB API key is missing. Add IMGBB_API_KEY in Vercel Environment Variables and redeploy.',
      );
    }
  } catch (err) {
    const legacyKey = getLegacyViteImgbbKey();
    if (!legacyKey) {
      throw err instanceof Error
        ? err
        : new Error(
            'ImgBB API key is missing. Add IMGBB_API_KEY in Vercel Environment Variables and redeploy.',
          );
    }
  }

  // Legacy fallback if someone configured VITE_IMGBB_API_KEY as Config
  const legacyKey = getLegacyViteImgbbKey();
  const formData = new FormData();
  formData.append('key', legacyKey);
  formData.append('image', uploadBlob, file.name || 'upload.jpg');

  const response = await fetch(IMGBB_DIRECT_ENDPOINT, {
    method: 'POST',
    body: formData,
  });

  const json = (await response.json().catch(() => null)) as
    | {
        success?: boolean;
        data?: { url?: string; display_url?: string };
        error?: { message?: string };
      }
    | null;

  if (!response.ok || !json?.success) {
    const errMsg = json?.error?.message || `ImgBB upload failed (${response.status})`;
    throw new Error(errMsg);
  }

  const uploadedUrl = json.data?.display_url || json.data?.url || '';
  if (!uploadedUrl || !uploadedUrl.startsWith('https://')) {
    throw new Error('ImgBB did not return a valid HTTPS image URL.');
  }

  return uploadedUrl;
}
