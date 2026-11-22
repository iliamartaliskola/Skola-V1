import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { driveAuth, driveProvider } from '../firebase';
import {
  ChancelleryAttachment,
  ChancelleryEntry,
  ChancelleryFolderMap,
  ChancelleryModule,
  ChancelleryRegistryFile,
  DriveWorkspaceFile,
} from '../types';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

const ROOT_FOLDER_NAME = 'ილია მართლის სკოლა — კანცელარია';
const REGISTRY_FILE_NAME = 'chancellery-registry.json';

const SUBFOLDER_DEFS: Array<{
  key: ChancelleryModule;
  name: string;
}> = [
  { key: 'documents', name: '01. შიდა სამუშაო დოკუმენტები' },
  { key: 'correspondence', name: '02. წერილები (შემოსული და გასული)' },
  { key: 'inventory', name: '03. ინვენტარიზაცია' },
  { key: 'notes', name: '04. ჩანაწერები და ოქმები' },
];

// In-memory token cache ONLY (strictly never stored in localStorage/sessionStorage)
let cachedDriveAccessToken: string | null = null;
let isDriveSigningIn = false;

export class DriveAuthExpiredError extends Error {
  constructor(message = 'Google Drive session expired. Please reconnect.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
}

export class DriveApiDisabledError extends Error {
  activationUrl: string;
  projectId: string;

  constructor(
    message: string,
    activationUrl = 'https://console.developers.google.com/apis/api/drive.googleapis.com/overview?project=657222086149',
    projectId = '657222086149',
  ) {
    super(message);
    this.name = 'DriveApiDisabledError';
    this.activationUrl = activationUrl;
    this.projectId = projectId;
  }
}

export interface DriveStorageQuota {
  limitBytes: number | null;
  usageBytes: number | null;
  userEmail?: string;
  userName?: string;
}

export interface ChancelleryWorkspaceSnapshot {
  folders: ChancelleryFolderMap;
  registryFileId: string;
  registry: ChancelleryRegistryFile;
  files: DriveWorkspaceFile[];
  quota: DriveStorageQuota | null;
}

export function initDriveAuth(
  onAuthSuccess?: (user: User, accessToken: string) => void,
  onAuthRequired?: () => void,
) {
  return onAuthStateChanged(driveAuth, (user) => {
    if (user && cachedDriveAccessToken) {
      if (onAuthSuccess) onAuthSuccess(user, cachedDriveAccessToken);
    } else if (!isDriveSigningIn) {
      cachedDriveAccessToken = null;
      if (onAuthRequired) onAuthRequired();
    }
  });
}

export async function connectGoogleDrive(): Promise<{ user: User; accessToken: string }> {
  isDriveSigningIn = true;
  try {
    const result = await signInWithPopup(driveAuth, driveProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Drive-ის წვდომის ტოკენი ვერ მოიპოვება. გთხოვთ სცადოთ ხელახლა.');
    }
    cachedDriveAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedDriveAccessToken };
  } finally {
    isDriveSigningIn = false;
  }
}

export async function disconnectGoogleDrive(): Promise<void> {
  cachedDriveAccessToken = null;
  await signOut(driveAuth);
}

export function getDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export function getCurrentDriveUser(): User | null {
  return driveAuth.currentUser;
}

async function driveFetch(
  url: string,
  token: string,
  options: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, { ...options, headers });

  if (res.status === 401) {
    cachedDriveAccessToken = null;
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) {
    interface DriveErrorDetail {
      reason?: string;
      metadata?: { activationUrl?: string; consumer?: string };
      links?: Array<{ url?: string }>;
    }
    interface DriveErrorPayload {
      error?: {
        message?: string;
        status?: string;
        details?: DriveErrorDetail[];
      };
    }

    let errDetail = `${res.status} ${res.statusText}`;
    let parsedJson: DriveErrorPayload | undefined;
    try {
      parsedJson = (await res.json()) as DriveErrorPayload;
      if (parsedJson?.error?.message) errDetail = parsedJson.error.message;
    } catch {
      // Ignore parse error
    }

    const details = parsedJson?.error?.details;
    const isServiceDisabled =
      res.status === 403 &&
      (errDetail.includes('has not been used in project') ||
        errDetail.includes('is disabled') ||
        details?.some((d) => d.reason === 'SERVICE_DISABLED'));

    if (isServiceDisabled) {
      const urlMatch = errDetail.match(
        /https:\/\/console\.developers\.google\.com\/apis\/api\/drive\.googleapis\.com\/overview\?project=[0-9a-zA-Z_-]+/,
      );
      const helpLink = details
        ?.flatMap((d) => d.links || [])
        .find((l) => l.url?.includes('drive.googleapis.com'))?.url;
      const metadataUrl = details?.find((d) => d.metadata?.activationUrl)?.metadata?.activationUrl;
      const activationUrl =
        urlMatch?.[0] ||
        metadataUrl ||
        helpLink ||
        'https://console.developers.google.com/apis/api/drive.googleapis.com/overview?project=657222086149';
      const projectMatch =
        activationUrl.match(/[?&]project=([0-9a-zA-Z_-]+)/) ||
        errDetail.match(/project\s+([0-9a-zA-Z_-]+)/i);
      throw new DriveApiDisabledError(errDetail, activationUrl, projectMatch?.[1] || '657222086149');
    }

    throw new Error(`Google Drive API: ${errDetail}`);
  }
  return res;
}

function escapeDriveQuery(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function findSingleFolder(
  token: string,
  role: string,
  name: string,
  parentId?: string,
): Promise<{ id: string; webViewLink?: string } | null> {
  const parentClause = parentId ? ` and '${escapeDriveQuery(parentId)}' in parents` : '';
  const roleQuery =
    `mimeType = 'application/vnd.google-apps.folder' and trashed = false` +
    ` and appProperties has { key='chancelleryRole' and value='${escapeDriveQuery(role)}' }${parentClause}`;

  const params = new URLSearchParams({
    q: roleQuery,
    fields: 'files(id, name, webViewLink)',
    pageSize: '5',
  });
  const res = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`, token);
  const data = (await res.json()) as { files?: Array<{ id: string; webViewLink?: string }> };
  if (data.files && data.files.length > 0) {
    return data.files[0];
  }

  // Fallback by exact folder name within parent
  const nameQuery =
    `mimeType = 'application/vnd.google-apps.folder' and trashed = false` +
    ` and name = '${escapeDriveQuery(name)}'${parentClause}`;
  const fallbackParams = new URLSearchParams({
    q: nameQuery,
    fields: 'files(id, name, webViewLink)',
    pageSize: '5',
  });
  const fallbackRes = await driveFetch(
    `${DRIVE_API_BASE}/files?${fallbackParams.toString()}`,
    token,
  );
  const fallbackData = (await fallbackRes.json()) as {
    files?: Array<{ id: string; webViewLink?: string }>;
  };
  return fallbackData.files?.[0] || null;
}

async function findOrCreateFolder(
  token: string,
  role: string,
  name: string,
  parentId?: string,
): Promise<{ id: string; webViewLink?: string }> {
  const existing = await findSingleFolder(token, role, name, parentId);
  if (existing) return existing;

  const body: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
    appProperties: {
      chancelleryApp: 'ilia-martali',
      chancelleryRole: role,
    },
  };
  if (parentId) {
    body.parents = [parentId];
  }

  const res = await driveFetch(`${DRIVE_API_BASE}/files?fields=id,name,webViewLink`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (await res.json()) as { id: string; webViewLink?: string };
}

async function ensureFolders(token: string): Promise<ChancelleryFolderMap> {
  const root = await findOrCreateFolder(token, 'root', ROOT_FOLDER_NAME);

  const [documents, correspondence, inventory, notes] = await Promise.all(
    SUBFOLDER_DEFS.map((def) => findOrCreateFolder(token, def.key, def.name, root.id)),
  );

  return {
    rootId: root.id,
    rootWebViewLink: root.webViewLink,
    documentsId: documents.id,
    correspondenceId: correspondence.id,
    inventoryId: inventory.id,
    notesId: notes.id,
  };
}

export function getFolderIdForModule(
  folders: ChancelleryFolderMap,
  module: ChancelleryModule,
): string {
  switch (module) {
    case 'documents':
      return folders.documentsId;
    case 'correspondence':
      return folders.correspondenceId;
    case 'inventory':
      return folders.inventoryId;
    case 'notes':
      return folders.notesId;
  }
}

async function ensureRegistryFile(
  token: string,
  rootFolderId: string,
): Promise<{ fileId: string; registry: ChancelleryRegistryFile }> {
  const q =
    `name = '${REGISTRY_FILE_NAME}' and '${escapeDriveQuery(rootFolderId)}' in parents` +
    ` and trashed = false`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id, name)',
    pageSize: '5',
  });

  const listRes = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`, token);
  const listData = (await listRes.json()) as { files?: Array<{ id: string; name: string }> };
  const existing = listData.files?.[0];

  if (existing) {
    const contentRes = await driveFetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(existing.id)}?alt=media`,
      token,
    );
    try {
      const parsed = (await contentRes.json()) as Partial<ChancelleryRegistryFile>;
      return {
        fileId: existing.id,
        registry: {
          version: Number(parsed.version || 1),
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          entries: Array.isArray(parsed.entries) ? parsed.entries : [],
        },
      };
    } catch {
      return {
        fileId: existing.id,
        registry: { version: 1, updatedAt: new Date().toISOString(), entries: [] },
      };
    }
  }

  // Create empty initial registry JSON in the Chancellery root folder
  const initialRegistry: ChancelleryRegistryFile = {
    version: 1,
    updatedAt: new Date().toISOString(),
    entries: [],
  };
  const created = await multipartCreateJsonFile(
    token,
    rootFolderId,
    REGISTRY_FILE_NAME,
    initialRegistry,
    {
      chancelleryApp: 'ilia-martali',
      chancelleryRole: 'registry',
    },
  );
  return { fileId: created.id, registry: initialRegistry };
}

async function multipartCreateJsonFile(
  token: string,
  parentId: string,
  fileName: string,
  jsonContent: unknown,
  appProperties?: Record<string, string>,
): Promise<{ id: string; webViewLink?: string }> {
  const boundary = `chancellery_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metadata = {
    name: fileName,
    parents: [parentId],
    mimeType: 'application/json',
    ...(appProperties ? { appProperties } : {}),
  };

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(jsonContent, null, 2)}\r\n` +
    `--${boundary}--`;

  const res = await driveFetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,webViewLink`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    },
  );
  return (await res.json()) as { id: string; webViewLink?: string };
}

export async function saveChancelleryRegistry(
  token: string,
  registryFileId: string,
  entries: ChancelleryEntry[],
): Promise<ChancelleryRegistryFile> {
  const payload: ChancelleryRegistryFile = {
    version: 1,
    updatedAt: new Date().toISOString(),
    entries,
  };

  await driveFetch(
    `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(registryFileId)}?uploadType=media`,
    token,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(payload, null, 2),
    },
  );
  return payload;
}

export async function listChancelleryFiles(
  token: string,
  folders: ChancelleryFolderMap,
): Promise<DriveWorkspaceFile[]> {
  const folderIds = [
    folders.rootId,
    folders.documentsId,
    folders.correspondenceId,
    folders.inventoryId,
    folders.notesId,
  ];
  const parentsClause = folderIds.map((id) => `'${escapeDriveQuery(id)}' in parents`).join(' or ');
  const q = `(${parentsClause}) and mimeType != 'application/vnd.google-apps.folder' and trashed = false`;

  const params = new URLSearchParams({
    q,
    fields: 'files(id, name, mimeType, size, modifiedTime, webViewLink, parents)',
    orderBy: 'modifiedTime desc',
    pageSize: '200',
  });

  const res = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`, token);
  const data = (await res.json()) as { files?: DriveWorkspaceFile[] };
  return (data.files || []).filter((f) => f.name !== REGISTRY_FILE_NAME);
}

async function fetchDriveQuota(token: string): Promise<DriveStorageQuota | null> {
  try {
    const res = await driveFetch(
      `${DRIVE_API_BASE}/about?fields=user(displayName,emailAddress),storageQuota(limit,usage)`,
      token,
    );
    const data = (await res.json()) as {
      user?: { displayName?: string; emailAddress?: string };
      storageQuota?: { limit?: string; usage?: string };
    };
    return {
      limitBytes: data.storageQuota?.limit ? Number(data.storageQuota.limit) : null,
      usageBytes: data.storageQuota?.usage ? Number(data.storageQuota.usage) : null,
      userEmail: data.user?.emailAddress,
      userName: data.user?.displayName,
    };
  } catch {
    return null;
  }
}

export async function loadChancelleryWorkspace(
  token: string,
): Promise<ChancelleryWorkspaceSnapshot> {
  const folders = await ensureFolders(token);
  const [{ fileId: registryFileId, registry }, files, quota] = await Promise.all([
    ensureRegistryFile(token, folders.rootId),
    listChancelleryFiles(token, folders),
    fetchDriveQuota(token),
  ]);

  return {
    folders,
    registryFileId,
    registry,
    files,
    quota,
  };
}

export async function uploadChancelleryFile(
  token: string,
  folderId: string,
  file: File,
): Promise<ChancelleryAttachment> {
  const metadata = {
    name: file.name,
    parents: [folderId],
    appProperties: {
      chancelleryApp: 'ilia-martali',
    },
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' }),
  );
  form.append('file', file);

  const res = await driveFetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink`,
    token,
    {
      method: 'POST',
      body: form,
    },
  );
  const uploaded = (await res.json()) as {
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    webViewLink?: string;
  };
  return {
    fileId: uploaded.id,
    name: uploaded.name,
    mimeType: uploaded.mimeType,
    webViewLink: uploaded.webViewLink,
    sizeBytes: uploaded.size ? Number(uploaded.size) : file.size,
  };
}

export async function createGoogleWorkspaceDoc(
  token: string,
  folderId: string,
  title: string,
  kind: 'doc' | 'sheet',
): Promise<ChancelleryAttachment> {
  const mimeType =
    kind === 'sheet'
      ? 'application/vnd.google-apps.spreadsheet'
      : 'application/vnd.google-apps.document';

  const res = await driveFetch(
    `${DRIVE_API_BASE}/files?fields=id,name,mimeType,webViewLink`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: title.trim() || 'ახალი დოკუმენტი',
        mimeType,
        parents: [folderId],
        appProperties: {
          chancelleryApp: 'ilia-martali',
        },
      }),
    },
  );
  const created = (await res.json()) as {
    id: string;
    name: string;
    mimeType: string;
    webViewLink?: string;
  };
  return {
    fileId: created.id,
    name: created.name,
    mimeType: created.mimeType,
    webViewLink: created.webViewLink,
  };
}

export async function downloadChancelleryFile(
  token: string,
  fileId: string,
  fileName: string,
  mimeType: string,
): Promise<void> {
  const isGoogleWorkspaceDoc = mimeType.startsWith('application/vnd.google-apps.');
  const url = isGoogleWorkspaceDoc
    ? `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}/export?mimeType=application/pdf`
    : `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`;

  const res = await driveFetch(url, token);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = isGoogleWorkspaceDoc && !fileName.endsWith('.pdf') ? `${fileName}.pdf` : fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export async function deleteChancelleryFile(token: string, fileId: string): Promise<void> {
  await driveFetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`, token, {
    method: 'DELETE',
  });
}

export function formatBytes(bytes?: number | string | null): string {
  const n = typeof bytes === 'string' ? Number(bytes) : bytes;
  if (!n || !Number.isFinite(n) || n <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = n;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val >= 10 ? val.toFixed(1) : val.toFixed(2)} ${units[idx]}`;
}
