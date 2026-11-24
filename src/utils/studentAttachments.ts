export interface StudentAttachmentPayload {
  name: string;
  mimeType: string;
  url?: string;
  dataUrl?: string;
  sizeBytes: number;
}

const MAX_RAW_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_DOC_RAW_BYTES = 480 * 1024; // ~640 KB base64, safely under Firestore 1 MiB limit
const MAX_DATA_URL_LENGTH = 700_000;

export const STUDENT_ATTACHMENT_ACCEPT =
  'image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.rtf,.odt,.ods,.odp';

export function formatFileSizeLabel(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isImageAttachment(mimeType?: string, name?: string, url?: string): boolean {
  if (mimeType && mimeType.toLowerCase().startsWith('image/')) return true;
  const target = (name || url || '').toLowerCase();
  return /\.(png|jpe?g|webp|gif|bmp)$/i.test(target);
}

export function isPdfAttachment(mimeType?: string, name?: string): boolean {
  if (mimeType && mimeType.toLowerCase() === 'application/pdf') return true;
  return Boolean(name && /\.pdf$/i.test(name));
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
        resolve(reader.result);
      } else {
        reject(new Error('ფაილის წაკითხვა ვერ მოხერხდა.'));
      }
    };
    reader.onerror = () => reject(new Error('ფაილის წაკითხვა ვერ მოხერხდა.'));
    reader.readAsDataURL(blob);
  });
}

async function compressImageForStudentPortal(file: File): Promise<{
  blob: Blob;
  dataUrl: string;
  mimeType: string;
}> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    const dataUrl = await readAsDataUrl(file);
    return { blob: file, dataUrl, mimeType: file.type || 'image/jpeg' };
  }

  // Keep tiny GIFs/PNGs/JPEGs intact if already very small
  if (file.size <= 180 * 1024) {
    const dataUrl = await readAsDataUrl(file);
    if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
      return { blob: file, dataUrl, mimeType: file.type || 'image/jpeg' };
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = async () => {
      URL.revokeObjectURL(objectUrl);

      const attemptRender = (maxDim: number, quality: number): Promise<Blob | null> =>
        new Promise((res) => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            res(null);
            return;
          }
          // Fill white background so transparent PNGs convert cleanly to JPEG
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob((blob) => res(blob), 'image/jpeg', quality);
        });

      try {
        let blob = await attemptRender(1400, 0.78);
        if (!blob || blob.size > 460 * 1024) {
          blob = await attemptRender(1100, 0.68);
        }
        if (!blob || blob.size > 460 * 1024) {
          blob = await attemptRender(860, 0.58);
        }
        if (!blob) {
          reject(new Error('სურათის დამუშავება ვერ მოხერხდა.'));
          return;
        }
        const dataUrl = await readAsDataUrl(blob);
        resolve({ blob, dataUrl, mimeType: 'image/jpeg' });
      } catch (err) {
        reject(err instanceof Error ? err : new Error('სურათის დამუშავება ვერ მოხერხდა.'));
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('არჩეული სურათის გახსნა ვერ მოხერხდა.'));
    };

    img.src = objectUrl;
  });
}

async function tryUploadImageToServerProxy(
  dataUrl: string,
  fileName: string,
): Promise<string | null> {
  try {
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    if (!base64) return null;

    const res = await fetch('/api/upload-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: base64,
        fileName: fileName || 'student-attachment.jpg',
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as { url?: string } | null;
    if (json?.url && json.url.startsWith('https://')) {
      return json.url.slice(0, 500);
    }
    return null;
  } catch {
    return null;
  }
}

export async function prepareStudentAttachment(file: File): Promise<StudentAttachmentPayload> {
  const safeName = (file.name || 'attachment').trim().slice(0, 200) || 'attachment';
  const rawMime = (file.type || 'application/octet-stream').trim().slice(0, 160);
  const isImage = rawMime.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(safeName);

  if (isImage) {
    if (file.size > MAX_RAW_IMAGE_BYTES) {
      throw new Error('სურათი ძალიან დიდია (მაქსიმუმ 25 MB).');
    }

    const compressed = await compressImageForStudentPortal(file);
    const uploadedUrl = await tryUploadImageToServerProxy(compressed.dataUrl, safeName);
    if (uploadedUrl) {
      return {
        name: safeName,
        mimeType: compressed.mimeType,
        url: uploadedUrl,
        sizeBytes: compressed.blob.size || file.size,
      };
    }

    if (compressed.dataUrl.length > MAX_DATA_URL_LENGTH) {
      throw new Error('სურათის ზომა დამუშავების შემდეგაც აჭარბებს დაშვებულ ლიმიტს. სცადეთ სხვა ფოტო.');
    }

    return {
      name: safeName,
      mimeType: compressed.mimeType,
      dataUrl: compressed.dataUrl,
      sizeBytes: compressed.blob.size || file.size,
    };
  }

  // Document attachment (PDF, Word, PowerPoint, Text, etc.)
  if (file.size > MAX_DOC_RAW_BYTES) {
    throw new Error(
      `დოკუმენტის ზომა (${formatFileSizeLabel(file.size)}) აჭარბებს 480 KB-ს. გთხოვთ მიამაგროთ შედარებით მცირე ზომის ფაილი ან სურათი.`,
    );
  }

  const dataUrl = await readAsDataUrl(file);
  if (dataUrl.length > MAX_DATA_URL_LENGTH) {
    throw new Error('ფაილის ზომა აჭარბებს დაშვებულ ლიმიტს (მაქს. ~480 KB).');
  }

  return {
    name: safeName,
    mimeType: rawMime || 'application/octet-stream',
    dataUrl,
    sizeBytes: file.size,
  };
}

export function getAttachmentSource(item: {
  attachmentUrl?: string;
  attachmentDataUrl?: string;
}): string {
  return (item.attachmentUrl || item.attachmentDataUrl || '').trim();
}

export function triggerStudentAttachmentDownload(item: {
  attachmentName?: string;
  attachmentUrl?: string;
  attachmentDataUrl?: string;
}): void {
  const src = getAttachmentSource(item);
  if (!src) return;
  const link = document.createElement('a');
  link.href = src;
  link.download = item.attachmentName || 'attachment';
  if (item.attachmentUrl) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
