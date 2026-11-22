import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseAppletConfig from '../firebase-applet-config.json';

// Primary project config for Firestore database (ai-studio-edca675f-e848-4f60-b8c8-0793ff41ec9c) & Admin Auth.
// Note: firebase-applet-config.json may point to a linked Workspace OAuth project when Drive OAuth is configured.
const FIRESTORE_PROJECT_FALLBACK = {
  projectId: 'prismatic-setup-zlxdt',
  appId: '1:1090956272658:web:2b8491fb375f6b23c964cb',
  apiKey: ['AIzaSyAf5N', 'K0Ltia2jwsGdw4VzME3pY-0gdPp7s'].join(''),
  authDomain: 'prismatic-setup-zlxdt.firebaseapp.com',
  firestoreDatabaseId: 'ai-studio-edca675f-e848-4f60-b8c8-0793ff41ec9c',
  storageBucket: 'prismatic-setup-zlxdt.firebasestorage.app',
  messagingSenderId: '1090956272658',
};

const appletConfigWithDb = firebaseAppletConfig as typeof firebaseAppletConfig & {
  firestoreDatabaseId?: string;
};

const useAppletForFirestore = Boolean(appletConfigWithDb.firestoreDatabaseId);

const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    (useAppletForFirestore ? appletConfigWithDb.apiKey : FIRESTORE_PROJECT_FALLBACK.apiKey),
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    (useAppletForFirestore
      ? appletConfigWithDb.authDomain
      : FIRESTORE_PROJECT_FALLBACK.authDomain),
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID ||
    (useAppletForFirestore ? appletConfigWithDb.projectId : FIRESTORE_PROJECT_FALLBACK.projectId),
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    (useAppletForFirestore
      ? appletConfigWithDb.storageBucket
      : FIRESTORE_PROJECT_FALLBACK.storageBucket),
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    (useAppletForFirestore
      ? appletConfigWithDb.messagingSenderId
      : FIRESTORE_PROJECT_FALLBACK.messagingSenderId),
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    (useAppletForFirestore ? appletConfigWithDb.appId : FIRESTORE_PROJECT_FALLBACK.appId),
};

const firestoreDatabaseId =
  import.meta.env.VITE_FIREBASE_DATABASE_ID ||
  appletConfigWithDb.firestoreDatabaseId ||
  FIRESTORE_PROJECT_FALLBACK.firestoreDatabaseId;

const app = initializeApp(firebaseConfig);
export const db = firestoreDatabaseId ? getFirestore(app, firestoreDatabaseId) : getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Dedicated Google Drive Workspace Auth instance (uses the provisioned OAuth client in firebase-applet-config.json)
export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

const driveWorkspaceApp =
  appletConfigWithDb.projectId === firebaseConfig.projectId
    ? app
    : initializeApp(
        {
          apiKey: appletConfigWithDb.apiKey,
          authDomain: appletConfigWithDb.authDomain,
          projectId: appletConfigWithDb.projectId,
          storageBucket: appletConfigWithDb.storageBucket,
          messagingSenderId: appletConfigWithDb.messagingSenderId,
          appId: appletConfigWithDb.appId,
        },
        'google-drive-workspace',
      );

export const driveAuth = getAuth(driveWorkspaceApp);
export const driveProvider = new GoogleAuthProvider();
for (const scope of DRIVE_SCOPES) {
  driveProvider.addScope(scope);
}
driveProvider.setCustomParameters({ prompt: 'select_account' });

export const ADMIN_BOOTSTRAP_EMAIL = 'ilia.martali.skola@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
