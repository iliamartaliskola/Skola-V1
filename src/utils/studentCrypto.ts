const ACCOUNT_NAMESPACE = 'ilia-stu:';

const STUDENT_GROUPS_PRESET = ['ჯგუფი 1', 'ჯგუფი 2'] as const;
export { STUDENT_GROUPS_PRESET };

export function normalizeStudentUsername(username: string): string {
  return username.trim().toLowerCase().replace(/\s+/g, '');
}

function bytesToLowerHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.replace(/[^0-9a-f]/gi, '');
  const len = Math.floor(clean.length / 2);
  const buffer = new ArrayBuffer(len);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return bytesToLowerHex(new Uint8Array(digest));
}

export async function computeStudentAccountId(username: string): Promise<string> {
  const normalized = normalizeStudentUsername(username);
  if (!normalized) {
    throw new Error('შესაყვანი სახელი ცარიელია.');
  }
  const digest = await sha256Hex(`${ACCOUNT_NAMESPACE}${normalized}`);
  return digest.slice(0, 32);
}

export function generateRandomSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  window.crypto.getRandomValues(bytes);
  return bytesToLowerHex(bytes);
}

export function generateTemporaryPassword(length = 8): string {
  // Unambiguous uppercase/lowercase + digits (no O/0, I/1/l)
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const rand = new Uint8Array(length);
  window.crypto.getRandomValues(rand);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[rand[i] % chars.length];
  }
  return out;
}

export async function deriveStudentKeyHex(password: string, saltHex: string): Promise<string> {
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );
  const derivedBits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: hexToBytes(saltHex),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return bytesToLowerHex(new Uint8Array(derivedBits));
}

export function suggestStudentUsername(fullName: string): string {
  const geoToLatin: Record<string, string> = {
    ა: 'a',
    ბ: 'b',
    გ: 'g',
    დ: 'd',
    ე: 'e',
    ვ: 'v',
    ზ: 'z',
    თ: 't',
    ი: 'i',
    კ: 'k',
    ლ: 'l',
    მ: 'm',
    ნ: 'n',
    ო: 'o',
    პ: 'p',
    ჟ: 'zh',
    რ: 'r',
    ს: 's',
    ტ: 't',
    უ: 'u',
    ფ: 'f',
    ქ: 'q',
    ღ: 'gh',
    ყ: 'y',
    შ: 'sh',
    ჩ: 'ch',
    ც: 'ts',
    ძ: 'dz',
    წ: 'ts',
    ჭ: 'ch',
    ხ: 'kh',
    ჯ: 'j',
    ჰ: 'h',
  };

  const parts = fullName
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      Array.from(word)
        .map((ch) => geoToLatin[ch] ?? ch)
        .join('')
        .replace(/[^a-z0-9._-]/g, ''),
    )
    .filter(Boolean);

  if (parts.length === 0) return 'moswavle';
  const joined = parts.slice(0, 2).join('.');
  return joined.length >= 3 ? joined.slice(0, 32) : `${joined}1`.slice(0, 32);
}
