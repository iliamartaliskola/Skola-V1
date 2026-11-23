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
  if (isFirestorePermissionError(err)) {
    return 'Firestore-ში წვდომა შეზღუდულია — გთხოვთ გადაამოწმოთ ადმინისტრატორის ანგარიში ან გამოაქვეყნოთ განახლებული firestore.rules Firebase Console-ში.';
  }

  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (!raw) return fallback;

  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed.error) {
        if (parsed.error.includes('Missing or insufficient permissions')) {
          return 'Firestore-ში წვდომა შეზღუდულია — გთხოვთ გადაამოწმოთ ადმინისტრატორის ანგარიში ან გამოაქვეყნოთ განახლებული firestore.rules Firebase Console-ში.';
        }
        return parsed.error;
      }
    } catch {
      // Ignore JSON parse fallback
    }
  }

  return raw;
}

export async function copyFirestoreRulesToClipboard(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return false;
  }
  await navigator.clipboard.writeText(firestoreRulesSource);
  return true;
}
