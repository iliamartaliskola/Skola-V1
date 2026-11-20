const STORAGE_KEY = 'school_device_voter_id';
const COOKIE_KEY = 'school_device_voter_id';
const IDB_NAME = 'school_voter_db';
const IDB_STORE = 'device';
const IDB_KEY = 'voter_id';
const VALID_DEVICE_ID_RE = /^[a-zA-Z0-9_-]{16,120}$/;

function isValidDeviceId(value: string | null | undefined): value is string {
  return typeof value === 'string' && VALID_DEVICE_ID_RE.test(value);
}

function readLocalStorageId(): string | null {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return isValidDeviceId(val) ? val : null;
  } catch {
    return null;
  }
}

function writeLocalStorageId(id: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Ignore storage quota / privacy mode blocks
  }
}

function readCookieId(): string | null {
  try {
    const prefix = `${COOKIE_KEY}=`;
    const parts = document.cookie.split(';');
    for (const rawPart of parts) {
      const part = rawPart.trim();
      if (part.startsWith(prefix)) {
        const val = decodeURIComponent(part.slice(prefix.length));
        if (isValidDeviceId(val)) return val;
      }
    }
  } catch {
    // Ignore cookie read error
  }
  return null;
}

function writeCookieId(id: string): void {
  try {
    document.cookie = `${COOKIE_KEY}=${encodeURIComponent(id)}; Max-Age=31536000; Path=/; SameSite=Lax`;
  } catch {
    // Ignore cookie write error
  }
}

function readIndexedDbId(): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      resolve(null);
      return;
    }
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readonly');
          const store = tx.objectStore(IDB_STORE);
          const getReq = store.get(IDB_KEY);
          getReq.onsuccess = () => {
            const val = getReq.result;
            db.close();
            resolve(isValidDeviceId(val) ? val : null);
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function writeIndexedDbId(id: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      resolve();
      return;
    }
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(id, IDB_KEY);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        } catch {
          resolve();
        }
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function getCanvasSignature(): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 220;
    canvas.height = 44;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'no-canvas';
    ctx.textBaseline = 'top';
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#8B1E24';
    ctx.fillRect(10, 8, 90, 18);
    ctx.fillStyle = '#1C1917';
    ctx.fillText('IliaMartaliVG2026', 14, 12);
    return canvas.toDataURL().slice(-64);
  } catch {
    return 'canvas-blocked';
  }
}

function fnv1aFallbackHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}${part1}${part2}`;
}

async function computeHardwareDeviceId(): Promise<string> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const scr = typeof window !== 'undefined' ? window.screen : undefined;
  const tz = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
      return '';
    }
  })();

  const signals = [
    nav?.platform || '',
    String(nav?.hardwareConcurrency || ''),
    String((nav as Navigator & { deviceMemory?: number })?.deviceMemory || ''),
    String(nav?.maxTouchPoints || ''),
    nav?.language || '',
    tz,
    `${scr?.width || 0}x${scr?.height || 0}x${scr?.colorDepth || 0}`,
    String(typeof window !== 'undefined' ? Math.round((window.devicePixelRatio || 1) * 100) : 100),
    getCanvasSignature(),
  ].join('|');

  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const encoded = new TextEncoder().encode(signals);
      const digest = await window.crypto.subtle.digest('SHA-256', encoded);
      const bytes = Array.from(new Uint8Array(digest));
      const hex = bytes
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .slice(0, 32);
      return `dev_${hex}`;
    } catch {
      // Fallback below
    }
  }

  return `dev_${fnv1aFallbackHex(signals)}`;
}

let inMemoryDeviceId: string | null = null;
let inflightPromise: Promise<string> | null = null;

export function getCachedDeviceVoterId(): string | null {
  if (isValidDeviceId(inMemoryDeviceId)) return inMemoryDeviceId;
  if (typeof window === 'undefined') return null;
  const fromStorage = readLocalStorageId() || readCookieId();
  if (fromStorage) {
    inMemoryDeviceId = fromStorage;
    return fromStorage;
  }
  return null;
}

export async function getDeviceVoterId(): Promise<string> {
  const cached = getCachedDeviceVoterId();
  if (cached) {
    void writeIndexedDbId(cached);
    return cached;
  }
  if (inflightPromise) return inflightPromise;

  inflightPromise = (async () => {
    const idbId = await readIndexedDbId();
    if (idbId) {
      inMemoryDeviceId = idbId;
      writeLocalStorageId(idbId);
      writeCookieId(idbId);
      return idbId;
    }

    const hwId = await computeHardwareDeviceId();
    inMemoryDeviceId = hwId;
    writeLocalStorageId(hwId);
    writeCookieId(hwId);
    await writeIndexedDbId(hwId);
    return hwId;
  })();

  try {
    return await inflightPromise;
  } finally {
    inflightPromise = null;
  }
}
