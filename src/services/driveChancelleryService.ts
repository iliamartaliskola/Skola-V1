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
  ChancelleryStudentRecord,
  ChancelleryTemplateType,
  DriveWorkspaceFile,
} from '../types';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

const ROOT_FOLDER_NAME = 'ილია მართლის სკოლა — კანცელარია';
const REGISTRY_FILE_NAME = 'chancellery-registry.json';

const SUBFOLDER_DEFS: Array<{
  key: ChancelleryModule | 'students' | 'portal';
  name: string;
}> = [
  { key: 'documents', name: '01. შიდა სამუშაო დოკუმენტები' },
  { key: 'correspondence', name: '02. წერილები (შემოსული და გასული)' },
  { key: 'inventory', name: '03. ინვენტარიზაცია' },
  { key: 'notes', name: '04. ჩანაწერები და ოქმები' },
  { key: 'finance', name: '05. ფინანსური ჟურნალი' },
  { key: 'students', name: '06. მოსწავლეები და ჩანაწერები' },
  { key: 'portal', name: '07. მოსწავლის პორტალი — ჯგუფები' },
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

export async function connectGoogleDrive(
  loginHintEmail?: string,
): Promise<{ user: User; accessToken: string }> {
  isDriveSigningIn = true;
  try {
    driveProvider.setCustomParameters(
      loginHintEmail ? { login_hint: loginHintEmail } : { prompt: 'select_account' },
    );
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

  const [documents, correspondence, inventory, notes, finance, students, portal] =
    await Promise.all(
      SUBFOLDER_DEFS.map((def) => findOrCreateFolder(token, def.key, def.name, root.id)),
    );

  return {
    rootId: root.id,
    rootWebViewLink: root.webViewLink,
    documentsId: documents.id,
    correspondenceId: correspondence.id,
    inventoryId: inventory.id,
    notesId: notes.id,
    financeId: finance.id,
    studentsId: students.id,
    portalId: portal.id,
  };
}

export function getFolderIdForModule(
  folders: ChancelleryFolderMap,
  module: ChancelleryModule | 'students' | 'portal',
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
    case 'finance':
      return folders.financeId;
    case 'students':
      return folders.studentsId;
    case 'portal':
      return folders.portalId;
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
          students: Array.isArray(parsed.students) ? parsed.students : [],
        },
      };
    } catch {
      return {
        fileId: existing.id,
        registry: { version: 1, updatedAt: new Date().toISOString(), entries: [], students: [] },
      };
    }
  }

  // Create empty initial registry JSON in the Chancellery root folder
  const initialRegistry: ChancelleryRegistryFile = {
    version: 1,
    updatedAt: new Date().toISOString(),
    entries: [],
    students: [],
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
  students: ChancelleryStudentRecord[] = [],
): Promise<ChancelleryRegistryFile> {
  const payload: ChancelleryRegistryFile = {
    version: 1,
    updatedAt: new Date().toISOString(),
    entries,
    students,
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
    folders.financeId,
    folders.studentsId,
    folders.portalId,
  ].filter(Boolean);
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
  kind: 'doc' | 'sheet' | 'slides',
): Promise<ChancelleryAttachment> {
  const mimeType =
    kind === 'sheet'
      ? 'application/vnd.google-apps.spreadsheet'
      : kind === 'slides'
        ? 'application/vnd.google-apps.presentation'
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

export async function ensurePortalGroupFolder(
  token: string,
  portalFolderId: string,
  groupLabel: string,
): Promise<{ id: string; webViewLink?: string }> {
  const cleanLabel = groupLabel.trim() || 'საერთო (ყველა ჯგუფი)';
  const safeRole = `portal_group_${cleanLabel.toLowerCase().replace(/\s+/g, '_')}`;
  return findOrCreateFolder(token, safeRole, cleanLabel, portalFolderId);
}

export async function shareDriveFileForStudents(
  token: string,
  fileId: string,
): Promise<void> {
  await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}/permissions?fields=id`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone',
      }),
    },
  );
}

export function buildDrivePreviewEmbedUrl(fileId: string, mimeType?: string): string {
  const encoded = encodeURIComponent(fileId);
  const mime = (mimeType || '').toLowerCase();
  if (mime === 'application/vnd.google-apps.presentation') {
    return `https://docs.google.com/presentation/d/${encoded}/preview`;
  }
  if (mime === 'application/vnd.google-apps.document') {
    return `https://docs.google.com/document/d/${encoded}/preview`;
  }
  if (mime === 'application/vnd.google-apps.spreadsheet') {
    return `https://docs.google.com/spreadsheets/d/${encoded}/preview`;
  }
  return `https://drive.google.com/file/d/${encoded}/preview`;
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

export type DriveFilePreview =
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'doc_pdf_and_text'; pdfBlobUrl: string; plainText: string }
  | { kind: 'pdf'; blobUrl: string }
  | { kind: 'image'; blobUrl: string }
  | { kind: 'text'; content: string }
  | { kind: 'unsupported'; reason: string };

function parseCsvRows(rawCsv: string): string[][] {
  const csv = rawCsv.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csv[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (csv[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

export async function fetchChancelleryFilePreview(
  token: string,
  file: { id: string; name: string; mimeType: string; size?: number | string | null },
): Promise<DriveFilePreview> {
  const mime = (file.mimeType || '').toLowerCase();
  const lowerName = (file.name || '').toLowerCase();
  const encodedId = encodeURIComponent(file.id);

  // Guard huge binary downloads inside inline reader (15 MB cap)
  const sizeNum = typeof file.size === 'string' ? Number(file.size) : Number(file.size || 0);
  if (Number.isFinite(sizeNum) && sizeNum > 15 * 1024 * 1024) {
    return {
      kind: 'unsupported',
      reason: 'ფაილი 15 MB-ზე დიდია — წასაკითხად ან რედაქტირებისთვის გახსენით Google Drive-ში ან ჩამოტვირთეთ.',
    };
  }

  // 1. Google Sheets or CSV -> clean table view
  if (
    mime === 'application/vnd.google-apps.spreadsheet' ||
    mime === 'text/csv' ||
    lowerName.endsWith('.csv')
  ) {
    const url =
      mime === 'application/vnd.google-apps.spreadsheet'
        ? `${DRIVE_API_BASE}/files/${encodedId}/export?mimeType=text/csv`
        : `${DRIVE_API_BASE}/files/${encodedId}?alt=media`;
    const res = await driveFetch(url, token);
    const csvText = await res.text();
    const parsed = parseCsvRows(csvText);
    const headers = parsed[0] || [];
    const rows = parsed.slice(1);
    return { kind: 'table', headers, rows };
  }

  // 2. Google Docs -> fetch plain text + PDF preview (user can toggle text / PDF)
  if (mime === 'application/vnd.google-apps.document') {
    const [textRes, pdfRes] = await Promise.all([
      driveFetch(`${DRIVE_API_BASE}/files/${encodedId}/export?mimeType=text/plain`, token),
      driveFetch(`${DRIVE_API_BASE}/files/${encodedId}/export?mimeType=application/pdf`, token),
    ]);
    const [plainText, pdfBlob] = await Promise.all([textRes.text(), pdfRes.blob()]);
    const pdfBlobUrl = URL.createObjectURL(pdfBlob);
    return { kind: 'doc_pdf_and_text', pdfBlobUrl, plainText };
  }

  // 3. PDF or Google Slides -> PDF blob viewer
  if (
    mime === 'application/pdf' ||
    mime === 'application/vnd.google-apps.presentation' ||
    lowerName.endsWith('.pdf')
  ) {
    const url = mime.startsWith('application/vnd.google-apps.')
      ? `${DRIVE_API_BASE}/files/${encodedId}/export?mimeType=application/pdf`
      : `${DRIVE_API_BASE}/files/${encodedId}?alt=media`;
    const res = await driveFetch(url, token);
    const blob = await res.blob();
    const pdfBlob =
      blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
    return { kind: 'pdf', blobUrl: URL.createObjectURL(pdfBlob) };
  }

  // 4. Images -> native image preview
  if (mime.startsWith('image/')) {
    const res = await driveFetch(`${DRIVE_API_BASE}/files/${encodedId}?alt=media`, token);
    const blob = await res.blob();
    return { kind: 'image', blobUrl: URL.createObjectURL(blob) };
  }

  // 5. Plain text, JSON, Markdown, logs
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.json') ||
    lowerName.endsWith('.md')
  ) {
    const res = await driveFetch(`${DRIVE_API_BASE}/files/${encodedId}?alt=media`, token);
    const content = await res.text();
    return { kind: 'text', content };
  }

  return {
    kind: 'unsupported',
    reason:
      'ამ ფორმატის ფაილის პირდაპირი წაკითხვა ბრაუზერში შეზღუდულია. სრული ნახვისა და რედაქტირებისთვის გახსენით Google Drive-ში ან ჩამოტვირთეთ.',
  };
}

const INVENTORY_MASTER_SHEET_NAME = 'სკოლის ინვენტარიზაცია — ერთიანი ცხრილი';
const FINANCE_MASTER_SHEET_NAME = 'სკოლის ფინანსური ჟურნალი — შემოსავალი და ხარჯი';
const STUDENTS_MASTER_SHEET_NAME = 'სკოლის მოსწავლეთა სია და ჩანაწერები';

const INVENTORY_CONDITION_KA: Record<string, string> = {
  new: 'ახალი',
  good: 'კარგი',
  repair: 'შესაკეთებელი',
  writeoff: 'ჩამოწერილი',
};

const FINANCE_METHOD_KA: Record<string, string> = {
  cash: 'ნაღდი',
  bank: 'საბანკო გადარიცხვა',
  card: 'ბარათი',
};

const GEORGIAN_LEVEL_KA: Record<string, string> = {
  beginner: 'დამწყები',
  intermediate: 'საშუალო',
  fluent: 'თავისუფალი',
};

const STUDENT_STATUS_KA: Record<string, string> = {
  active: 'აქტიური',
  paused: 'დროებით შეჩერებული',
  graduated: 'კურსდამთავრებული',
};

async function upsertCsvGoogleSheet(
  token: string,
  folderId: string,
  sheetName: string,
  chancelleryRole: string,
  headers: string[],
  rows: Array<Array<string | number>>,
): Promise<ChancelleryAttachment & { created: boolean }> {
  const esc = (v?: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csvContent = `\uFEFF${[headers, ...rows].map((r) => r.map(esc).join(',')).join('\n')}`;

  const q =
    `'${escapeDriveQuery(folderId)}' in parents and trashed = false` +
    ` and mimeType = 'application/vnd.google-apps.spreadsheet'` +
    ` and (appProperties has { key='chancelleryRole' and value='${escapeDriveQuery(chancelleryRole)}' }` +
    ` or name = '${escapeDriveQuery(sheetName)}')`;
  const findParams = new URLSearchParams({
    q,
    fields: 'files(id, name, mimeType, webViewLink)',
    pageSize: '5',
  });
  const listRes = await driveFetch(`${DRIVE_API_BASE}/files?${findParams.toString()}`, token);
  const listData = (await listRes.json()) as {
    files?: Array<{ id: string; name: string; mimeType: string; webViewLink?: string }>;
  };
  const existing = listData.files?.[0];

  if (existing) {
    const patchRes = await driveFetch(
      `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(existing.id)}?uploadType=media&fields=id,name,mimeType,webViewLink`,
      token,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'text/csv; charset=UTF-8' },
        body: csvContent,
      },
    );
    const updated = (await patchRes.json()) as {
      id: string;
      name: string;
      mimeType: string;
      webViewLink?: string;
    };
    return {
      fileId: updated.id,
      name: updated.name,
      mimeType: updated.mimeType,
      webViewLink: updated.webViewLink || existing.webViewLink,
      created: false,
    };
  }

  const boundary = `chancellery_sheet_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metadata = {
    name: sheetName,
    parents: [folderId],
    mimeType: 'application/vnd.google-apps.spreadsheet',
    appProperties: {
      chancelleryApp: 'ilia-martali',
      chancelleryRole,
    },
  };
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: text/csv; charset=UTF-8\r\n\r\n` +
    `${csvContent}\r\n` +
    `--${boundary}--`;

  const createRes = await driveFetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,webViewLink`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    },
  );
  const created = (await createRes.json()) as {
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
    created: true,
  };
}

export async function syncInventoryMasterSheet(
  token: string,
  inventoryFolderId: string,
  inventoryEntries: ChancelleryEntry[],
): Promise<ChancelleryAttachment & { created: boolean }> {
  const headers = [
    'ინვ. კოდი',
    'დასახელება',
    'კატეგორია',
    'რაოდენობა',
    'მდგომარეობა',
    'მდებარეობა',
    'პასუხისმგებელი',
    'თარიღი',
    'შენიშვნა',
    'მიბმული ფაილი',
    'მიბმული ფაილის ბმული (Drive)',
  ];
  const rows = inventoryEntries.map((item) => [
    item.inventoryCode || '',
    item.title,
    item.category,
    item.quantity ?? 0,
    (item.condition && INVENTORY_CONDITION_KA[item.condition]) || item.condition || '',
    item.location || '',
    item.responsible || '',
    item.date || '',
    item.summary || '',
    item.attachment?.name || '',
    item.attachment?.webViewLink || '',
  ]);

  return upsertCsvGoogleSheet(
    token,
    inventoryFolderId,
    INVENTORY_MASTER_SHEET_NAME,
    'inventory_master_sheet',
    headers,
    rows,
  );
}

export async function syncFinanceMasterSheet(
  token: string,
  financeFolderId: string,
  financeEntries: ChancelleryEntry[],
): Promise<ChancelleryAttachment & { created: boolean }> {
  const headers = [
    'თარიღი',
    'ტიპი',
    'კატეგორია',
    'დასახელება',
    'თანხა',
    'ვალუტა',
    'გადახდის ფორმა',
    'გადამხდელი / მიმღები',
    'პასუხისმგებელი',
    'შენიშვნა',
    'ქვითარი / ფაილი',
    'ქვითრის ბმული (Drive)',
  ];
  const rows = financeEntries.map((item) => {
    const sign = item.financeType === 'expense' ? '-' : '+';
    const numericAmount = Number(item.amount || 0);
    return [
      item.date || '',
      item.financeType === 'expense' ? 'ხარჯი' : 'შემოსავალი',
      item.category || '',
      item.title,
      `${sign}${numericAmount.toFixed(2)}`,
      item.currency || 'EUR',
      (item.paymentMethod && FINANCE_METHOD_KA[item.paymentMethod]) || item.paymentMethod || '',
      item.counterparty || '',
      item.responsible || '',
      item.summary || '',
      item.attachment?.name || '',
      item.attachment?.webViewLink || '',
    ];
  });

  return upsertCsvGoogleSheet(
    token,
    financeFolderId,
    FINANCE_MASTER_SHEET_NAME,
    'finance_master_sheet',
    headers,
    rows,
  );
}

export async function syncStudentsMasterSheet(
  token: string,
  studentsFolderId: string,
  students: ChancelleryStudentRecord[],
): Promise<ChancelleryAttachment & { created: boolean }> {
  const headers = [
    'მოსწავლის სახელი და გვარი',
    'ასაკი',
    'ქართულის დონე',
    'ჯგუფი / კლასი',
    'სტატუსი',
    'მშობელი / მეურვე',
    'ტელეფონი',
    'ელფოსტა',
    'ჩარიცხვის თარიღი',
    'ზოგადი ინფორმაცია',
    'მასწავლებლის ჩანაწერები',
    'მიბმული დოკუმენტი',
    'დოკუმენტის ბმული (Drive)',
  ];
  const rows = students.map((st) => {
    const notesDigest = (st.teacherNotes || [])
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((n) => `[${n.date}${n.author ? ` · ${n.author}` : ''}] ${n.text}`)
      .join(' | ');
    return [
      st.studentName,
      st.age,
      GEORGIAN_LEVEL_KA[st.georgianLevel] || st.georgianLevel,
      st.groupName || '',
      STUDENT_STATUS_KA[st.status] || st.status,
      st.parentName,
      st.phone,
      st.email,
      st.enrolledDate || '',
      st.generalNotes || '',
      notesDigest,
      st.attachment?.name || '',
      st.attachment?.webViewLink || '',
    ];
  });

  return upsertCsvGoogleSheet(
    token,
    studentsFolderId,
    STUDENTS_MASTER_SHEET_NAME,
    'students_master_sheet',
    headers,
    rows,
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface TemplateGenerationParams {
  date: string;
  studentName?: string;
  parentName?: string;
  groupName?: string;
  eventTitle?: string;
  location?: string;
  emergencyPhone?: string;
  attendees?: string;
  agenda?: string;
}

export async function createPrefilledTemplateDoc(
  token: string,
  documentsFolderId: string,
  templateType: ChancelleryTemplateType,
  params: TemplateGenerationParams,
): Promise<ChancelleryAttachment> {
  const safeDate = escapeHtml(params.date || new Date().toISOString().slice(0, 10));
  const studentName = escapeHtml(params.studentName?.trim() || '__________________________');
  const parentName = escapeHtml(params.parentName?.trim() || '__________________________');
  const groupName = escapeHtml(params.groupName?.trim() || 'ქართული ენისა და კულტურის ჯგუფი');
  const eventTitle = escapeHtml(params.eventTitle?.trim() || 'სასკოლო ექსკურსია / ღონისძიება');
  const location = escapeHtml(params.location?.trim() || 'Vitoria-Gasteiz');
  const emergencyPhone = escapeHtml(params.emergencyPhone?.trim() || '+34 ___ ___ ___');
  const attendees = escapeHtml(
    params.attendees?.trim() || 'დირექტორი, პედაგოგები, საორგანიზაციო ჯგუფი',
  );
  const agenda = escapeHtml(
    params.agenda?.trim() || '1. სასწავლო პროცესის მიმდინარეობა\n2. მომავალი ღონისძიებების დაგეგმვა\n3. მიმდინარე საკითხები',
  ).replace(/\n/g, '<br/>');

  let docTitle = '';
  let htmlBody = '';

  const schoolHeaderHtml = `
    <div style="border-bottom: 2px solid #8B1E24; padding-bottom: 10px; margin-bottom: 18px;">
      <h2 style="color: #8B1E24; margin: 0; font-size: 16pt;">წმ. ილია მართლის სახელობის სამრევლო სკოლა</h2>
      <p style="margin: 4px 0 0; color: #57534E; font-size: 10pt;">
        ასოციაცია „ქართული სახლი“ · Cl. Reyes Católicos, 20, Vitoria-Gasteiz · ilia.martali.skola@gmail.com
      </p>
    </div>
  `;

  if (templateType === 'enrollment_certificate') {
    docTitle = `ცნობა სწავლის შესახებ — ${params.studentName?.trim() || safeDate}`;
    htmlBody = `
      ${schoolHeaderHtml}
      <p style="text-align: right; font-size: 10.5pt;">თარიღი: <strong>${safeDate}</strong></p>
      <h1 style="text-align: center; font-size: 15pt; margin: 24px 0;">ც ნ ო ბ ა</h1>
      <p style="font-size: 11.5pt; line-height: 1.7;">
        ეძლევა მას, რომ <strong>${studentName}</strong> ნამდვილად ირიცხება და სწავლობს წმ. ილია მართლის სახელობის სამრევლო სკოლაში (ვიტორია-გასტეისი, ესპანეთი), მიმართულება / ჯგუფი: <strong>${groupName}</strong>.
      </p>
      <p style="font-size: 11.5pt; line-height: 1.7;">
        მშობელი / კანონიერი წარმომადგენელი: <strong>${parentName}</strong>.
      </p>
      <p style="font-size: 11.5pt; line-height: 1.7;">
        ცნობა გაიცემა მოთხოვნის ადგილზე წარსადგენად.
      </p>
      <div style="margin-top: 48px;">
        <p style="font-size: 11pt;">სკოლის ხელმძღვანელობა: ___________________________</p>
        <p style="font-size: 10pt; color: #57534E;">ხელმოწერა / ბეჭედი</p>
      </div>
    `;
  } else if (templateType === 'excursion_consent') {
    docTitle = `მშობლის თანხმობის ფორმა — ${params.studentName?.trim() || safeDate}`;
    htmlBody = `
      ${schoolHeaderHtml}
      <p style="text-align: right; font-size: 10.5pt;">თარიღი: <strong>${safeDate}</strong></p>
      <h1 style="text-align: center; font-size: 14pt; margin: 20px 0;">მშობლის / მეურვის წერილობითი თანხმობა</h1>
      <p style="font-size: 11pt; line-height: 1.6;">
        მე, <strong>${parentName}</strong>, როგორც მოსწავლის <strong>${studentName}</strong> მშობელი / კანონიერი წარმომადგენელი, თანახმა ვარ, ჩემმა შვილმა მონაწილეობა მიიღოს სკოლის მიერ ორგანიზებულ ღონისძიებაში / ექსკურსიაში:
      </p>
      <table style="width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 10.5pt;">
        <tr><td style="border: 1px solid #D6CCB9; padding: 8px; width: 35%;"><strong>ღონისძიება</strong></td><td style="border: 1px solid #D6CCB9; padding: 8px;">${eventTitle}</td></tr>
        <tr><td style="border: 1px solid #D6CCB9; padding: 8px;"><strong>ჩატარების ადგილი</strong></td><td style="border: 1px solid #D6CCB9; padding: 8px;">${location}</td></tr>
        <tr><td style="border: 1px solid #D6CCB9; padding: 8px;"><strong>თარიღი</strong></td><td style="border: 1px solid #D6CCB9; padding: 8px;">${safeDate}</td></tr>
        <tr><td style="border: 1px solid #D6CCB9; padding: 8px;"><strong>საგანგებო კონტაქტი</strong></td><td style="border: 1px solid #D6CCB9; padding: 8px;">${emergencyPhone}</td></tr>
        <tr><td style="border: 1px solid #D6CCB9; padding: 8px;"><strong>სამედიცინო / კვების შენიშვნა</strong></td><td style="border: 1px solid #D6CCB9; padding: 8px;"></td></tr>
      </table>
      <p style="font-size: 10.5pt; line-height: 1.6;">
        ვადასტურებ, რომ გაეცანი ღონისძიების პირობებს და ვაძლევ სკოლას უფლებას საგანგებო სიტუაციაში იმოქმედოს ბავშვის ინტერესების დაცვით.
      </p>
      <div style="margin-top: 40px;">
        <p style="font-size: 11pt;">მშობლის სახელი და ხელმოწერა: ___________________________ &nbsp;&nbsp; თარიღი: ${safeDate}</p>
      </div>
    `;
  } else {
    docTitle = `პედაგოგიური საბჭოს ოქმი — ${safeDate}`;
    htmlBody = `
      ${schoolHeaderHtml}
      <h1 style="text-align: center; font-size: 14.5pt; margin: 18px 0;">პედაგოგიური საბჭოს სხდომის ოქმი</h1>
      <p style="font-size: 11pt;"><strong>თარიღი:</strong> ${safeDate} &nbsp;&nbsp;|&nbsp;&nbsp; <strong>ადგილი:</strong> ${location}</p>
      <p style="font-size: 11pt;"><strong>ესწრებოდნენ:</strong> ${attendees}</p>
      <h3 style="color: #8B1E24; margin-top: 18px;">დღის წესრიგი:</h3>
      <p style="font-size: 11pt; line-height: 1.6;">${agenda}</p>
      <h3 style="color: #8B1E24; margin-top: 18px;">მოსმენილი საკითხები და მსჯელობა:</h3>
      <p style="font-size: 11pt; color: #57534E;">[შეავსეთ მოკლე შინაარსი]</p>
      <h3 style="color: #8B1E24; margin-top: 18px;">მიღებული გადაწყვეტილებები:</h3>
      <p style="font-size: 11pt; color: #57534E;">1. ____________________________________________________</p>
      <p style="font-size: 11pt; color: #57534E;">2. ____________________________________________________</p>
      <div style="margin-top: 42px;">
        <p style="font-size: 11pt;">სხდომის თავმჯდომარე: _______________________ &nbsp;&nbsp;&nbsp; მდივანი: _______________________</p>
      </div>
    `;
  }

  const fullHtml = `<!DOCTYPE html><html lang="ka"><head><meta charset="UTF-8"><title>${escapeHtml(docTitle)}</title></head><body style="font-family: Arial, sans-serif; color: #1C1917;">${htmlBody}</body></html>`;

  const boundary = `chancellery_tpl_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metadata = {
    name: docTitle,
    parents: [documentsFolderId],
    mimeType: 'application/vnd.google-apps.document',
    appProperties: {
      chancelleryApp: 'ilia-martali',
      chancelleryTemplate: templateType,
    },
  };
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: text/html; charset=UTF-8\r\n\r\n` +
    `${fullHtml}\r\n` +
    `--${boundary}--`;

  const res = await driveFetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,webViewLink`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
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
