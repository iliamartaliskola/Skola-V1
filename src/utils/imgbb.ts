const IMGBB_UPLOAD_ENDPOINT = 'https://api.imgbb.com/1/upload';

export function getImgbbApiKey(): string {
  return (import.meta.env.VITE_IMGBB_API_KEY || '').trim();
}

export function isImgbbConfigured(): boolean {
  return getImgbbApiKey().length > 0;
}

async function prepareUploadBlob(file: File): Promise<Blob> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return file;
  }

  // Keep SVGs or already lightweight GIFs/WebPs/PNGs intact
  const isSvgOrGif = file.type === 'image/svg+xml' || file.type === 'image/gif';
  if (isSvgOrGif || file.size <= 1.5 * 1024 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 2000;
      let { width, height } = img;
      if (width <= maxDim && height <= maxDim && file.size <= 4 * 1024 * 1024) {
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
          resolve(blob || file);
        },
        outputMime,
        0.86,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export async function uploadImageToImgbb(file: File): Promise<string> {
  const apiKey = getImgbbApiKey();
  if (!apiKey) {
    throw new Error(
      'ImgBB API key is missing. Add VITE_IMGBB_API_KEY in Vercel Environment Variables and redeploy.',
    );
  }

  if (!file.type.startsWith('image/')) {
    throw new Error('Selected file must be an image.');
  }

  if (file.size > 25 * 1024 * 1024) {
    throw new Error('Image file is too large (max 25 MB).');
  }

  const uploadBlob = await prepareUploadBlob(file);
  const formData = new FormData();
  formData.append('key', apiKey);
  formData.append('image', uploadBlob, file.name || 'upload.jpg');

  const response = await fetch(IMGBB_UPLOAD_ENDPOINT, {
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
