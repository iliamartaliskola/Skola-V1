import firestoreRulesSource from '../../firestore.rules?raw';
import firebaseAppletConfig from '../../firebase-applet-config.json';

const configWithDb = firebaseAppletConfig as typeof firebaseAppletConfig & {
  firestoreDatabaseId?: string;
};

const activeDbId = configWithDb.firestoreDatabaseId || '(default)';

export const PRISMATIC_RULES_CONSOLE_URL = `https://console.firebase.google.com/project/${configWithDb.projectId}/firestore/databases/${activeDbId}/rules`;

export function isFirestorePermissionError(err: unknown): boolean {
  if (!err) return false;
  const code = (err as { code?: string })?.code;
  if (code === 'permission-denied') return true;
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : String(err);
  return (
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('permission-denied') ||
    msg.includes('PERMISSION_DENIED')
  );
}

export function formatFirestoreUiError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  let parsedInfo: {
    error?: string;
    path?: string | null;
    authInfo?: { email?: string | null; emailVerified?: boolean | null };
  } | null = null;

  if (raw.trim().startsWith('{')) {
    try {
      parsedInfo = JSON.parse(raw) as {
        error?: string;
        path?: string | null;
        authInfo?: { email?: string | null; emailVerified?: boolean | null };
      };
    } catch {
      parsedInfo = null;
    }
  }

  if (isFirestorePermissionError(err)) {
    const email = parsedInfo?.authInfo?.email;
    const emailVerified = parsedInfo?.authInfo?.emailVerified;
    const path = parsedInfo?.path;

    if (email && emailVerified === false) {
      return `ანგარიშს (${email}) არ აქვს დადასტურებული ელფოსტა — გთხოვთ შეხვიდეთ დადასტურებული ადმინისტრატორის ანგარიშით (ilia.martali.skola@gmail.com).`;
    }

    const contextParts: string[] = [];
    if (email) contextParts.push(`ანგარიში: ${email}`);
    if (path) contextParts.push(`გზა: ${path}`);
    const contextSuffix = contextParts.length > 0 ? ` (${contextParts.join(' · ')})` : '';

    return `Firestore-ში წვდომა შეზღუდულია — გთხოვთ გადაამოწმოთ ადმინისტრატორის ანგარიში ან გამოაქვეყნოთ განახლებული firestore.rules Firebase Console-ში.${contextSuffix}`;
  }

  if (!raw) return fallback;
  if (parsedInfo?.error) return parsedInfo.error;

  return raw;
}

export async function copyFirestoreRulesToClipboard(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return false;
  }
  await navigator.clipboard.writeText(firestoreRulesSource);
  return true;
}
