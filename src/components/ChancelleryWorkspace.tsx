import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Download,
  ExternalLink,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  HardDrive,
  Loader2,
  LogOut,
  Mail,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  StickyNote,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ChancelleryAttachment,
  ChancelleryEntry,
  ChancelleryFolderMap,
  ChancelleryModule,
  CorrespondenceDirection,
  CorrespondenceStatus,
  DriveWorkspaceFile,
  InventoryCondition,
  Language,
  NoteStatus,
} from '../types';
import {
  connectGoogleDrive,
  createGoogleWorkspaceDoc,
  deleteChancelleryFile,
  disconnectGoogleDrive,
  downloadChancelleryFile,
  DriveApiDisabledError,
  DriveAuthExpiredError,
  DriveStorageQuota,
  formatBytes,
  getCurrentDriveUser,
  getDriveAccessToken,
  getFolderIdForModule,
  initDriveAuth,
  listChancelleryFiles,
  loadChancelleryWorkspace,
  saveChancelleryRegistry,
  uploadChancelleryFile,
} from '../services/driveChancelleryService';

export type ChancelleryTab = ChancelleryModule | 'files';

interface ChancelleryWorkspaceProps {
  lang: Language;
  activeTab?: ChancelleryTab;
  onTabChange?: (tab: ChancelleryTab) => void;
  hideInlineTabs?: boolean;
  onCountsChange?: (counts: Record<ChancelleryTab, number>) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

interface ConfirmActionState {
  title: string;
  description: string;
  detailItems?: string[];
  confirmLabel: string;
  isDanger?: boolean;
  onConfirm: () => Promise<void>;
}

const CHANCELLERY_COPY: Record<
  Language,
  {
    badge: string;
    title: string;
    subtitle: string;
    connectTitle: string;
    connectDesc: string;
    connectBtn: string;
    connectingBtn: string;
    openInDrive: string;
    disconnectBtn: string;
    refreshBtn: string;
    exportCsvBtn: string;
    tabDocuments: string;
    tabCorrespondence: string;
    tabInventory: string;
    tabNotes: string;
    tabFiles: string;
    searchPlaceholder: string;
    noRecords: string;
    cancelBtn: string;
    confirmBtn: string;
    saveBtn: string;
    updateBtn: string;
  }
> = {
  ka: {
    badge: 'შიდა ოფისი · Google Drive',
    title: 'სკოლის კანცელარია',
    subtitle:
      'შიდა სამუშაო დოკუმენტები, შემოსული და გასული წერილები, ინვენტარიზაცია და საორგანიზაციო ჩანაწერები — ინახება უშუალოდ თქვენს Google Drive-ში, საჯარო საიტისგან სრულიად გამიჯნულად.',
    connectTitle: 'დააკავშირეთ Google Drive კანცელარიისთვის',
    connectDesc:
      'ავტორიზაციის შემდეგ თქვენს Google Drive-ში ავტომატურად შეიქმნება დაცული საქაღალდე „ილია მართლის სკოლა — კანცელარია“ ქვესაქაღალდეებით დოკუმენტების, წერილების, ინვენტარიზაციისა და ჩანაწერებისთვის.',
    connectBtn: 'Sign in with Google',
    connectingBtn: 'მიმდინარეობს დაკავშირება...',
    openInDrive: 'გახსნა Drive-ში',
    disconnectBtn: 'Drive-ის გათიშვა',
    refreshBtn: 'განახლება',
    exportCsvBtn: 'CSV ექსპორტი',
    tabDocuments: 'შიდა დოკუმენტები',
    tabCorrespondence: 'წერილები (შემოსული / გასული)',
    tabInventory: 'ინვენტარიზაცია',
    tabNotes: 'ჩანაწერები და ოქმები',
    tabFiles: 'Drive ფაილების არქივი',
    searchPlaceholder: 'ძებნა სათაურით, ნომრით, კატეგორიით ან ადრესატით...',
    noRecords: 'ამ განყოფილებაში ჩანაწერები ჯერ არ არის.',
    cancelBtn: 'გაუქმება',
    confirmBtn: 'დადასტურება',
    saveBtn: 'შენახვა Drive-ში',
    updateBtn: 'ცვლილების შენახვა',
  },
  es: {
    badge: 'Oficina interna · Google Drive',
    title: 'Cancillería Escolar',
    subtitle:
      'Documentos internos, correspondencia entrante y saliente, inventario y actas — almacenados directamente en su Google Drive, separados de la web pública.',
    connectTitle: 'Conectar Google Drive para la Cancillería',
    connectDesc:
      'Al conectar su cuenta, se creará automáticamente la carpeta «ილია მართლის სკოლა — კანცელარია» en su Google Drive para gestionar documentos, cartas, inventario y notas internas.',
    connectBtn: 'Sign in with Google',
    connectingBtn: 'Conectando...',
    openInDrive: 'Abrir en Drive',
    disconnectBtn: 'Desconectar Drive',
    refreshBtn: 'Actualizar',
    exportCsvBtn: 'Exportar CSV',
    tabDocuments: 'Documentos internos',
    tabCorrespondence: 'Correspondencia',
    tabInventory: 'Inventario',
    tabNotes: 'Notas y actas',
    tabFiles: 'Archivos en Drive',
    searchPlaceholder: 'Buscar por título, registro, categoría o destinatario...',
    noRecords: 'Aún no hay registros en esta sección.',
    cancelBtn: 'Cancelar',
    confirmBtn: 'Confirmar',
    saveBtn: 'Guardar en Drive',
    updateBtn: 'Guardar cambios',
  },
  eu: {
    badge: 'Barne bulegoa · Google Drive',
    title: 'Eskolako Idazkaritza',
    subtitle:
      'Barne dokumentuak, sarrera/irteera gutunak, inbentarioa eta oharrak — zuzenean zure Google Drive-n gordeta, webgune publikotik bereizita.',
    connectTitle: 'Konektatu Google Drive Idazkaritzarako',
    connectDesc:
      'Konektatu ondoren, karpeta dedikatua sortuko da zure Google Drive-n dokumentuak, gutunak, inbentarioa eta oharrak antolatzeko.',
    connectBtn: 'Sign in with Google',
    connectingBtn: 'Konektatzen...',
    openInDrive: 'Ireki Drive-n',
    disconnectBtn: 'Deskonektatu Drive',
    refreshBtn: 'Eguneratu',
    exportCsvBtn: 'CSV esportatu',
    tabDocuments: 'Barne dokumentuak',
    tabCorrespondence: 'Gutunak (Sarrera / Irteera)',
    tabInventory: 'Inbentarioa',
    tabNotes: 'Oharrak eta aktak',
    tabFiles: 'Drive fitxategiak',
    searchPlaceholder: 'Bilatu izenburu, erregistro, kategoria edo hartzailearen arabera...',
    noRecords: 'Oraindik ez dago erregistrorik atal honetan.',
    cancelBtn: 'Utzi',
    confirmBtn: 'Berretsi',
    saveBtn: 'Gorde Drive-n',
    updateBtn: 'Aldaketak gorde',
  },
};

const DOC_CATEGORY_PRESETS = ['ბრძანება', 'ოქმი', 'ხელშეკრულება', 'განრიგი', 'ანგარიში', 'ცნობა'];
const CORR_CATEGORY_PRESETS = ['ოფიციალური წერილი', 'განცხადება', 'მოწვევა', 'საპასუხო წერილი', 'ცნობა'];
const INV_CATEGORY_PRESETS = ['ტექნიკა', 'ავეჯი', 'სასწავლო მასალა', 'წიგნადი ფონდი', 'საკანცელარიო'];
const NOTE_CATEGORY_PRESETS = ['თათბირის ჩანაწერი', 'საორგანიზაციო', 'დავალება', 'სხვა მონაცემი'];

const CORRESPONDENCE_STATUS_LABELS: Record<CorrespondenceStatus, { label: string; cls: string }> = {
  received: { label: 'მიღებული', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  sent: { label: 'გაგზავნილი', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  pending: { label: 'პასუხის მოლოდინში', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  archived: { label: 'დაარქივებული', cls: 'bg-[#F3EDE2] text-[#57534E] border-[#E5DDD0]' },
};

const INVENTORY_CONDITION_LABELS: Record<InventoryCondition, { label: string; cls: string }> = {
  new: { label: 'ახალი', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  good: { label: 'კარგი', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  repair: { label: 'შესაკეთებელი', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  writeoff: { label: 'ჩამოწერილი', cls: 'bg-red-50 text-[#8B1E24] border-red-200' },
};

const NOTE_STATUS_LABELS: Record<NoteStatus, { label: string; cls: string }> = {
  active: { label: 'სამუშაო', cls: 'bg-[#F3EDE2] text-[#57534E] border-[#E5DDD0]' },
  important: { label: 'მნიშვნელოვანი', cls: 'bg-red-50 text-[#8B1E24] border-red-200' },
  done: { label: 'შესრულებული', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
};

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const ChancelleryWorkspace: React.FC<ChancelleryWorkspaceProps> = ({
  lang,
  activeTab: controlledTab,
  onTabChange,
  hideInlineTabs = false,
  onCountsChange,
  onSuccess,
  onError,
}) => {
  const c = CHANCELLERY_COPY[lang];

  const [driveUser, setDriveUser] = useState<User | null>(() => getCurrentDriveUser());
  const [needsDriveAuth, setNeedsDriveAuth] = useState<boolean>(() => !getDriveAccessToken());
  const [isConnecting, setIsConnecting] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [apiDisabledInfo, setApiDisabledInfo] = useState<{
    message: string;
    activationUrl: string;
    projectId: string;
  } | null>(null);

  const [folders, setFolders] = useState<ChancelleryFolderMap | null>(null);
  const [registryFileId, setRegistryFileId] = useState<string>('');
  const [entries, setEntries] = useState<ChancelleryEntry[]>([]);
  const [driveFiles, setDriveFiles] = useState<DriveWorkspaceFile[]>([]);
  const [quota, setQuota] = useState<DriveStorageQuota | null>(null);

  const [internalTab, setInternalTab] = useState<ChancelleryTab>('documents');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = useCallback(
    (nextTab: ChancelleryTab) => {
      setInternalTab(nextTab);
      if (onTabChange) onTabChange(nextTab);
    },
    [onTabChange],
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [correspondenceFilter, setCorrespondenceFilter] = useState<'all' | CorrespondenceDirection>(
    'all',
  );
  const [filesFolderFilter, setFilesFolderFilter] = useState<'all' | ChancelleryModule>('all');

  // Form states
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formDate, setFormDate] = useState(todayIso());
  const [formSummary, setFormSummary] = useState('');
  const [formResponsible, setFormResponsible] = useState('');

  // Correspondence form fields
  const [formDirection, setFormDirection] = useState<CorrespondenceDirection>('incoming');
  const [formRegistryNumber, setFormRegistryNumber] = useState('');
  const [formCounterparty, setFormCounterparty] = useState('');
  const [formCorrStatus, setFormCorrStatus] = useState<CorrespondenceStatus>('received');

  // Inventory form fields
  const [formInventoryCode, setFormInventoryCode] = useState('');
  const [formQuantity, setFormQuantity] = useState('1');
  const [formCondition, setFormCondition] = useState<InventoryCondition>('good');
  const [formLocation, setFormLocation] = useState('');

  // Note form fields
  const [formNoteStatus, setFormNoteStatus] = useState<NoteStatus>('active');

  // Attachment & saving states
  const [selectedFileToUpload, setSelectedFileToUpload] = useState<File | null>(null);
  const [existingAttachment, setExistingAttachment] = useState<ChancelleryAttachment | undefined>(
    undefined,
  );
  const [submitting, setSubmitting] = useState(false);
  const [uploadingStandalone, setUploadingStandalone] = useState(false);
  const [standaloneTargetModule, setStandaloneTargetModule] =
    useState<ChancelleryModule>('documents');
  const [newDocTitle, setNewDocTitle] = useState('');
  const [creatingWorkspaceDoc, setCreatingWorkspaceDoc] = useState<'doc' | 'sheet' | null>(null);

  // Explicit Confirmation Modal state (MANDATORY for updates/deletes via Workspace API)
  const [confirmAction, setConfirmAction] = useState<ConfirmActionState | null>(null);
  const [executingConfirm, setExecutingConfirm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const standaloneFileInputRef = useRef<HTMLInputElement>(null);

  // Keep latest toast/parent callbacks in refs so auth listener & refreshWorkspace stay reference-stable
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const onCountsChangeRef = useRef(onCountsChange);
  const isRefreshingRef = useRef(false);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);
  useEffect(() => {
    onCountsChangeRef.current = onCountsChange;
  }, [onCountsChange]);

  const handleAuthError = useCallback((err: unknown) => {
    if (err instanceof DriveApiDisabledError) {
      setApiDisabledInfo({
        message: err.message,
        activationUrl: err.activationUrl,
        projectId: err.projectId,
      });
      return true;
    }
    if (err instanceof DriveAuthExpiredError) {
      setNeedsDriveAuth(true);
      onErrorRef.current('Google Drive სესიის ვადა ამოიწურა — გთხოვთ ხელახლა დაუკავშირდეთ.');
      return true;
    }
    return false;
  }, []);

  const refreshWorkspace = useCallback(
    async (explicitToken?: string) => {
      const token = explicitToken || getDriveAccessToken();
      if (!token) {
        setNeedsDriveAuth(true);
        return;
      }
      if (isRefreshingRef.current) return;
      isRefreshingRef.current = true;
      setLoadingWorkspace(true);
      try {
        const snapshot = await loadChancelleryWorkspace(token);
        setApiDisabledInfo(null);
        setFolders(snapshot.folders);
        setRegistryFileId(snapshot.registryFileId);
        setEntries(snapshot.registry.entries);
        setDriveFiles(snapshot.files);
        setQuota(snapshot.quota);
        setNeedsDriveAuth(false);
      } catch (err) {
        if (!handleAuthError(err)) {
          onErrorRef.current(
            err instanceof Error ? err.message : 'Google Drive ჩატვირთვის შეცდომა',
          );
        }
      } finally {
        isRefreshingRef.current = false;
        setLoadingWorkspace(false);
      }
    },
    [handleAuthError],
  );

  // Subscribe to Drive auth state ONCE on mount to prevent re-render/flicker loops
  useEffect(() => {
    const unsub = initDriveAuth(
      (u, token) => {
        setDriveUser(u);
        setNeedsDriveAuth(false);
        void refreshWorkspace(token);
      },
      () => {
        setDriveUser(null);
        setNeedsDriveAuth(true);
      },
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const suggestNextRegistryNumber = useCallback(
    (dir: CorrespondenceDirection) => {
      const year = new Date().getFullYear();
      const countSameYear =
        entries.filter((e) => e.module === 'correspondence' && e.date.startsWith(String(year)))
          .length + 1;
      const prefix = dir === 'incoming' ? 'IN' : 'OUT';
      return `${prefix}-${year}/${String(countSameYear).padStart(3, '0')}`;
    },
    [entries],
  );

  const suggestNextInventoryCode = useCallback(() => {
    const count = entries.filter((e) => e.module === 'inventory').length + 1;
    return `INV-${String(count).padStart(3, '0')}`;
  }, [entries]);

  const resetEntryForm = useCallback(
    (tabOverride?: ChancelleryTab) => {
      const targetTab = tabOverride || activeTab;
      setEditingEntryId(null);
      setFormTitle('');
      setFormDate(todayIso());
      setFormSummary('');
      setFormResponsible('');
      setSelectedFileToUpload(null);
      setExistingAttachment(undefined);
      if (fileInputRef.current) fileInputRef.current.value = '';

      if (targetTab === 'documents') {
        setFormCategory('ბრძანება');
      } else if (targetTab === 'correspondence') {
        setFormCategory('ოფიციალური წერილი');
        setFormDirection('incoming');
        setFormRegistryNumber(suggestNextRegistryNumber('incoming'));
        setFormCounterparty('');
        setFormCorrStatus('received');
      } else if (targetTab === 'inventory') {
        setFormCategory('ტექნიკა');
        setFormInventoryCode(suggestNextInventoryCode());
        setFormQuantity('1');
        setFormCondition('good');
        setFormLocation('');
      } else if (targetTab === 'notes') {
        setFormCategory('თათბირის ჩანაწერი');
        setFormNoteStatus('active');
      }
    },
    [activeTab, suggestNextInventoryCode, suggestNextRegistryNumber],
  );

  const handleTabSwitch = (nextTab: ChancelleryTab) => {
    setActiveTab(nextTab);
    if (nextTab !== 'files') {
      resetEntryForm(nextTab);
    }
  };

  const handleConnectDrive = async () => {
    setIsConnecting(true);
    setApiDisabledInfo(null);
    try {
      const { user, accessToken } = await connectGoogleDrive();
      setDriveUser(user);
      setNeedsDriveAuth(false);
      await refreshWorkspace(accessToken);
      onSuccessRef.current('Google Drive კანცელარია დაკავშირებულია');
    } catch (err) {
      if (!handleAuthError(err)) {
        onErrorRef.current(
          err instanceof Error ? err.message : 'Google Drive-თან დაკავშირება ვერ მოხერხდა',
        );
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnectDrive = async () => {
    await disconnectGoogleDrive();
    setDriveUser(null);
    setNeedsDriveAuth(true);
    setApiDisabledInfo(null);
    setFolders(null);
    setEntries([]);
    setDriveFiles([]);
    setQuota(null);
    onSuccessRef.current('Google Drive გათიშულია');
  };

  const persistEntriesToDrive = async (
    nextEntries: ChancelleryEntry[],
    foldersOverride?: ChancelleryFolderMap,
  ) => {
    const token = getDriveAccessToken();
    const activeFolders = foldersOverride || folders;
    if (!token || !registryFileId || !activeFolders) {
      setNeedsDriveAuth(true);
      throw new DriveAuthExpiredError();
    }
    await saveChancelleryRegistry(token, registryFileId, nextEntries);
    setEntries(nextEntries);
    const updatedFiles = await listChancelleryFiles(token, activeFolders);
    setDriveFiles(updatedFiles);
  };

  const buildEntryPayload = async (
    module: ChancelleryModule,
    existingEntry?: ChancelleryEntry,
  ): Promise<ChancelleryEntry> => {
    const token = getDriveAccessToken();
    if (!token || !folders) {
      setNeedsDriveAuth(true);
      throw new DriveAuthExpiredError();
    }

    let attachment = existingAttachment;
    if (selectedFileToUpload) {
      const targetFolderId = getFolderIdForModule(folders, module);
      attachment = await uploadChancelleryFile(token, targetFolderId, selectedFileToUpload);
    }

    const nowIso = new Date().toISOString();
    const entry: ChancelleryEntry = {
      id: existingEntry ? existingEntry.id : `ch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      module,
      title: formTitle.trim(),
      category: formCategory.trim() || 'სხვა',
      date: formDate || todayIso(),
      summary: formSummary.trim(),
      responsible: formResponsible.trim() || undefined,
      attachment,
      createdAt: existingEntry ? existingEntry.createdAt : nowIso,
      updatedAt: nowIso,
    };

    if (module === 'correspondence') {
      entry.direction = formDirection;
      entry.registryNumber =
        formRegistryNumber.trim() || suggestNextRegistryNumber(formDirection);
      entry.counterparty = formCounterparty.trim() || undefined;
      entry.correspondenceStatus = formCorrStatus;
    } else if (module === 'inventory') {
      entry.inventoryCode = formInventoryCode.trim() || suggestNextInventoryCode();
      entry.quantity = Math.max(0, Number(formQuantity) || 0);
      entry.condition = formCondition;
      entry.location = formLocation.trim() || undefined;
    } else if (module === 'notes') {
      entry.noteStatus = formNoteStatus;
    }

    return entry;
  };

  const handleSubmitEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === 'files') return;
    if (!formTitle.trim()) {
      onError('გთხოვთ შეავსოთ სათაური / დასახელება');
      return;
    }

    const currentModule = activeTab;
    const existing = editingEntryId ? entries.find((item) => item.id === editingEntryId) : undefined;

    if (existing) {
      // Editing an existing Drive-stored record -> require explicit user confirmation modal
      setConfirmAction({
        title: 'ჩანაწერის განახლება Google Drive-ში?',
        description:
          'თქვენ ცვლით არსებულ კანცელარიის ჩანაწერს და აახლებთ chancellery-registry.json ფაილს თქვენს Google Drive-ში.',
        detailItems: [
          `სათაური: ${formTitle.trim()}`,
          `თარიღი: ${formDate || todayIso()}`,
          selectedFileToUpload
            ? `ახალი მიბმული ფაილი: ${selectedFileToUpload.name}`
            : existingAttachment
              ? `მიბმული ფაილი: ${existingAttachment.name}`
              : 'ფაილის გარეშე',
        ],
        confirmLabel: 'დიახ, განახლება',
        isDanger: false,
        onConfirm: async () => {
          setSubmitting(true);
          try {
            const updatedEntry = await buildEntryPayload(currentModule, existing);
            const nextEntries = entries.map((item) =>
              item.id === existing.id ? updatedEntry : item,
            );
            await persistEntriesToDrive(nextEntries);
            resetEntryForm(currentModule);
            onSuccess('ჩანაწერი განახლდა Google Drive-ში');
          } finally {
            setSubmitting(false);
          }
        },
      });
      return;
    }

    // Creating a new entry
    setSubmitting(true);
    try {
      const created = await buildEntryPayload(currentModule);
      const nextEntries = [created, ...entries];
      await persistEntriesToDrive(nextEntries);
      resetEntryForm(currentModule);
      onSuccess('ჩანაწერი შეინახა Google Drive-ში');
    } catch (err) {
      if (!handleAuthError(err)) {
        onError(err instanceof Error ? err.message : 'შენახვა ვერ მოხერხდა');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditEntry = (entry: ChancelleryEntry) => {
    setActiveTab(entry.module);
    setEditingEntryId(entry.id);
    setFormTitle(entry.title);
    setFormCategory(entry.category);
    setFormDate(entry.date);
    setFormSummary(entry.summary || '');
    setFormResponsible(entry.responsible || '');
    setExistingAttachment(entry.attachment);
    setSelectedFileToUpload(null);
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (entry.module === 'correspondence') {
      setFormDirection(entry.direction || 'incoming');
      setFormRegistryNumber(entry.registryNumber || '');
      setFormCounterparty(entry.counterparty || '');
      setFormCorrStatus(entry.correspondenceStatus || 'received');
    } else if (entry.module === 'inventory') {
      setFormInventoryCode(entry.inventoryCode || '');
      setFormQuantity(String(entry.quantity ?? 1));
      setFormCondition(entry.condition || 'good');
      setFormLocation(entry.location || '');
    } else if (entry.module === 'notes') {
      setFormNoteStatus(entry.noteStatus || 'active');
    }
  };

  const handleRequestDeleteEntry = (entry: ChancelleryEntry) => {
    const attachedName = entry.attachment?.name;
    setConfirmAction({
      title: 'ჩანაწერის წაშლა Google Drive რეესტრიდან?',
      description: attachedName
        ? `ეს ქმედება წაშლის ჩანაწერს რეესტრიდან და ასევე წაშლის მიბმულ ფაილს („${attachedName}“) Google Drive-იდან.`
        : 'ეს ქმედება შეუქცევადად წაშლის ჩანაწერს კანცელარიის Google Drive რეესტრიდან.',
      detailItems: [
        `სათაური: ${entry.title}`,
        entry.registryNumber ? `რეგისტრაციის №: ${entry.registryNumber}` : '',
        entry.inventoryCode ? `ინვენტარის კოდი: ${entry.inventoryCode}` : '',
      ].filter(Boolean),
      confirmLabel: 'წაშლის დადასტურება',
      isDanger: true,
      onConfirm: async () => {
        const token = getDriveAccessToken();
        if (!token) throw new DriveAuthExpiredError();
        if (entry.attachment?.fileId) {
          try {
            await deleteChancelleryFile(token, entry.attachment.fileId);
          } catch {
            // File might already have been deleted in Drive UI
          }
        }
        const nextEntries = entries.filter((item) => item.id !== entry.id);
        await persistEntriesToDrive(nextEntries);
        if (editingEntryId === entry.id) {
          resetEntryForm(activeTab);
        }
        onSuccess('ჩანაწერი წაიშალა Google Drive-იდან');
      },
    });
  };

  const handleRequestDeleteDriveFile = (file: DriveWorkspaceFile) => {
    setConfirmAction({
      title: 'ფაილის წაშლა Google Drive-იდან?',
      description:
        'ფაილი წაიშლება თქვენი Google Drive საქაღალდიდან და ჩამოიშლება მასზე მიბმული ჩანაწერებიდან.',
      detailItems: [`ფაილი: ${file.name}`, `ზომა: ${formatBytes(file.size)}`],
      confirmLabel: 'ფაილის წაშლა',
      isDanger: true,
      onConfirm: async () => {
        const token = getDriveAccessToken();
        if (!token || !folders) throw new DriveAuthExpiredError();
        await deleteChancelleryFile(token, file.id);
        const touched = entries.some((e) => e.attachment?.fileId === file.id);
        if (touched) {
          const nextEntries = entries.map((e) =>
            e.attachment?.fileId === file.id ? { ...e, attachment: undefined } : e,
          );
          await persistEntriesToDrive(nextEntries);
        } else {
          const updatedFiles = await listChancelleryFiles(token, folders);
          setDriveFiles(updatedFiles);
        }
        onSuccess('ფაილი წაიშალა Google Drive-იდან');
      },
    });
  };

  const handleCreateGoogleDocInline = async (kind: 'doc' | 'sheet') => {
    if (!folders) return;
    const token = getDriveAccessToken();
    if (!token) {
      setNeedsDriveAuth(true);
      return;
    }
    const targetMod: ChancelleryModule =
      activeTab === 'files' ? standaloneTargetModule : activeTab;
    const defaultTitle =
      newDocTitle.trim() ||
      formTitle.trim() ||
      (kind === 'sheet'
        ? `ინვენტარიზაცია / ცხრილი (${todayIso()})`
        : `კანცელარიის დოკუმენტი (${todayIso()})`);

    setCreatingWorkspaceDoc(kind);
    try {
      const folderId = getFolderIdForModule(folders, targetMod);
      const attachment = await createGoogleWorkspaceDoc(token, folderId, defaultTitle, kind);
      if (activeTab !== 'files') {
        setExistingAttachment(attachment);
        if (!formTitle.trim()) setFormTitle(attachment.name);
      } else {
        setNewDocTitle('');
      }
      const updatedFiles = await listChancelleryFiles(token, folders);
      setDriveFiles(updatedFiles);
      onSuccess(
        kind === 'sheet'
          ? 'Google Sheet შეიქმნა კანცელარიის საქაღალდეში'
          : 'Google Doc შეიქმნა კანცელარიის საქაღალდეში',
      );
    } catch (err) {
      if (!handleAuthError(err)) {
        onError(err instanceof Error ? err.message : 'დოკუმენტის შექმნა ვერ მოხერხდა');
      }
    } finally {
      setCreatingWorkspaceDoc(null);
    }
  };

  const handleStandaloneUpload = async (file: File) => {
    const token = getDriveAccessToken();
    if (!token || !folders) {
      setNeedsDriveAuth(true);
      return;
    }
    setUploadingStandalone(true);
    try {
      const targetId = getFolderIdForModule(folders, standaloneTargetModule);
      await uploadChancelleryFile(token, targetId, file);
      const updatedFiles = await listChancelleryFiles(token, folders);
      setDriveFiles(updatedFiles);
      onSuccess(`ფაილი „${file.name}“ აიტვირთა Google Drive-ში`);
    } catch (err) {
      if (!handleAuthError(err)) {
        onError(err instanceof Error ? err.message : 'ატვირთვა ვერ მოხერხდა');
      }
    } finally {
      setUploadingStandalone(false);
      if (standaloneFileInputRef.current) standaloneFileInputRef.current.value = '';
    }
  };

  const handleDownloadFile = async (
    fileId: string,
    fileName: string,
    mimeType: string,
  ) => {
    const token = getDriveAccessToken();
    if (!token) {
      setNeedsDriveAuth(true);
      return;
    }
    try {
      await downloadChancelleryFile(token, fileId, fileName, mimeType);
    } catch (err) {
      if (!handleAuthError(err)) {
        onError(err instanceof Error ? err.message : 'ჩამოტვირთვა ვერ მოხერხდა');
      }
    }
  };

  const handleExportCsv = () => {
    if (activeTab === 'files') return;
    const rows = filteredEntries;
    if (rows.length === 0) {
      onError('ექსპორტისთვის ჩანაწერები არ მოიძებნა');
      return;
    }
    const esc = (v?: string | number) => {
      const str = String(v ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };
    const headers = [
      'ID',
      'მოდული',
      'სათაური',
      'კატეგორია',
      'თარიღი',
      'მიმართულება',
      'რეგისტრაციის №',
      'კონტრაჰენტი',
      'ინვენტარის კოდი',
      'რაოდენობა',
      'მდგომარეობა',
      'ადგილმდებარეობა',
      'პასუხისმგებელი',
      'აღწერა',
      'Drive ბმული',
    ];
    const lines = [
      headers.map(esc).join(','),
      ...rows.map((r) =>
        [
          r.id,
          r.module,
          r.title,
          r.category,
          r.date,
          r.direction || '',
          r.registryNumber || '',
          r.counterparty || '',
          r.inventoryCode || '',
          r.quantity ?? '',
          r.condition || '',
          r.location || '',
          r.responsible || '',
          r.summary || '',
          r.attachment?.webViewLink || '',
        ]
          .map(esc)
          .join(','),
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chancellery-${activeTab}-${todayIso()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const moduleCounts = useMemo(
    () => ({
      documents: entries.filter((e) => e.module === 'documents').length,
      correspondence: entries.filter((e) => e.module === 'correspondence').length,
      inventory: entries.filter((e) => e.module === 'inventory').length,
      notes: entries.filter((e) => e.module === 'notes').length,
      files: driveFiles.length,
    }),
    [entries, driveFiles],
  );

  useEffect(() => {
    if (onCountsChangeRef.current) {
      onCountsChangeRef.current(moduleCounts);
    }
  }, [moduleCounts]);

  const inventoryMetrics = useMemo(() => {
    const items = entries.filter((e) => e.module === 'inventory');
    const totalUnits = items.reduce((acc, item) => acc + Math.max(0, Number(item.quantity || 0)), 0);
    const attentionCount = items.filter(
      (item) => item.condition === 'repair' || item.condition === 'writeoff',
    ).length;
    return {
      uniqueCount: items.length,
      totalUnits,
      attentionCount,
    };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    if (activeTab === 'files') return [];
    const q = searchQuery.trim().toLowerCase();
    return entries
      .filter((entry) => entry.module === activeTab)
      .filter((entry) => {
        if (activeTab === 'correspondence' && correspondenceFilter !== 'all') {
          return entry.direction === correspondenceFilter;
        }
        return true;
      })
      .filter((entry) => {
        if (!q) return true;
        return [
          entry.title,
          entry.category,
          entry.summary,
          entry.responsible,
          entry.registryNumber,
          entry.counterparty,
          entry.inventoryCode,
          entry.location,
          entry.attachment?.name,
        ]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(q));
      })
      .sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt));
  }, [activeTab, entries, correspondenceFilter, searchQuery]);

  const filteredDriveFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return driveFiles.filter((file) => {
      if (filesFolderFilter !== 'all' && folders) {
        const targetId = getFolderIdForModule(folders, filesFolderFilter);
        if (!file.parents?.includes(targetId)) return false;
      }
      if (!q) return true;
      return file.name.toLowerCase().includes(q);
    });
  }, [driveFiles, filesFolderFilter, folders, searchQuery]);

  const getFolderLabelForFile = (file: DriveWorkspaceFile): string => {
    if (!folders || !file.parents?.length) return 'კანცელარია';
    if (file.parents.includes(folders.documentsId)) return 'შიდა დოკუმენტები';
    if (file.parents.includes(folders.correspondenceId)) return 'წერილები';
    if (file.parents.includes(folders.inventoryId)) return 'ინვენტარიზაცია';
    if (file.parents.includes(folders.notesId)) return 'ჩანაწერები';
    return 'მთავარი საქაღალდე';
  };

  const quotaPercent = useMemo(() => {
    if (!quota?.limitBytes || !quota?.usageBytes || quota.limitBytes <= 0) return null;
    return Math.min(100, Math.round((quota.usageBytes / quota.limitBytes) * 100));
  }, [quota]);

  return (
    <div className="space-y-6">
      {/* Header Banner matching School Editorial Identity */}
      <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#8B1E24]/10 text-[#8B1E24] text-[11px] font-semibold">
              <HardDrive className="w-3.5 h-3.5" />
              {c.badge}
            </span>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1917]">
              {c.title}
            </h3>
            <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed max-w-3xl">
              {c.subtitle}
            </p>
          </div>

          {!needsDriveAuth && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {folders?.rootWebViewLink && (
                <a
                  href={folders.rootWebViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917] transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#8B1E24]" />
                  <span>{c.openInDrive}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => void refreshWorkspace()}
                disabled={loadingWorkspace}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917] transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingWorkspace ? 'animate-spin' : ''}`} />
                <span>{c.refreshBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDisconnectDrive()}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg bg-white hover:bg-red-50 border border-[#E5DDD0] hover:border-red-200 text-xs font-medium text-[#57534E] hover:text-[#8B1E24] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{c.disconnectBtn}</span>
              </button>
            </div>
          )}
        </div>

        {/* Connected Google Account & Storage Quota Bar */}
        {!needsDriveAuth && (quota || driveUser) && (
          <div className="mt-4 pt-4 border-t border-[#E5DDD0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[#57534E]">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                დაკავშირებულია:{' '}
                <strong className="text-[#1C1917]">
                  {quota?.userEmail || driveUser?.email || 'Google Drive'}
                </strong>
              </span>
            </div>

            {quota && (
              <div className="flex items-center gap-3 text-xs text-[#57534E] tabular-nums">
                <span>
                  Drive მეხსიერება:{' '}
                  <strong className="text-[#1C1917]">
                    {formatBytes(quota.usageBytes)} / {formatBytes(quota.limitBytes)}
                  </strong>
                </span>
                {quotaPercent !== null && (
                  <div className="w-24 h-2 rounded-full bg-[#F3EDE2] overflow-hidden border border-[#E5DDD0]">
                    <div
                      className="h-full bg-[#8B1E24] rounded-full transition-all"
                      style={{ width: `${Math.max(2, quotaPercent)}%` }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Authentication Gate for Google Drive */}
      {needsDriveAuth ? (
        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 sm:p-10 text-center max-w-2xl mx-auto shadow-xs space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[#F3EDE2] border border-[#E5DDD0] flex items-center justify-center mx-auto text-[#8B1E24]">
            <FolderOpen className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h4 className="font-display text-lg sm:text-xl font-semibold text-[#1C1917]">
              {c.connectTitle}
            </h4>
            <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">{c.connectDesc}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left bg-[#FBF9F5] border border-[#E5DDD0] rounded-xl p-4 text-xs text-[#57534E]">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#8B1E24] shrink-0" />
              <span>01. შიდა სამუშაო დოკუმენტები</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#8B1E24] shrink-0" />
              <span>02. შემოსული და გასული წერილები</span>
            </div>
            <div className="flex items-center gap-2">
              <Boxes className="w-4 h-4 text-[#8B1E24] shrink-0" />
              <span>03. სკოლის ინვენტარიზაცია</span>
            </div>
            <div className="flex items-center gap-2">
              <StickyNote className="w-4 h-4 text-[#8B1E24] shrink-0" />
              <span>04. ჩანაწერები, ოქმები და სხვა</span>
            </div>
          </div>

          <div className="flex justify-center pt-1">
            {/* Official Sign in with Google button style */}
            <button
              type="button"
              onClick={() => void handleConnectDrive()}
              disabled={isConnecting}
              className="gsi-material-button inline-flex items-center justify-center bg-white hover:bg-[#F8FAFD] active:bg-[#EFF3F9] border border-[#747775] rounded-full h-11 px-5 text-sm font-medium text-[#1F1F1F] shadow-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              <div className="gsi-material-button-content-wrapper flex items-center gap-3">
                <div className="gsi-material-button-icon w-5 h-5 shrink-0">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    className="block w-full h-full"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {isConnecting ? c.connectingBtn : c.connectBtn}
                </span>
              </div>
            </button>
          </div>
        </div>
      ) : apiDisabledInfo ? (
        <div className="bg-white border border-amber-300 rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto shadow-xs space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <h4 className="font-display text-lg font-semibold text-[#1C1917]">
                Google Drive API ჩასართავია Google Cloud კონსოლში
              </h4>
              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                თქვენს Google Cloud პროექტში (
                <code className="font-mono text-[#1C1917] bg-[#F3EDE2] px-1.5 py-0.5 rounded">
                  {apiDisabledInfo.projectId}
                </code>
                ) Google Drive API ჯერ არ არის გააქტიურებული. გააქტიურების შემდეგ კანცელარია ავტომატურად შექმნის საქაღალდეებს თქვენს Drive-ში.
              </p>
            </div>
          </div>

          <ol className="bg-[#FBF9F5] border border-[#E5DDD0] rounded-xl p-4 space-y-2 text-xs text-[#1C1917] list-decimal list-inside">
            <li>დააჭირეთ ქვემოთ მოცემულ ღილაკს „Google Drive API-ის ჩართვა“.</li>
            <li>გახსნილ გვერდზე დააჭირეთ ლურჯ ღილაკს <strong>Enable</strong> (ჩართვა).</li>
            <li>დაელოდეთ 1–2 წუთს და დააჭირეთ „ხელახლა შემოწმება“.</li>
          </ol>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={apiDisabledInfo.activationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Google Drive API-ის ჩართვა (Cloud Console)</span>
            </a>

            <button
              type="button"
              onClick={() => void refreshWorkspace()}
              disabled={loadingWorkspace}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-xs sm:text-sm font-semibold text-[#1C1917] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${loadingWorkspace ? 'animate-spin' : ''}`} />
              <span>ხელახლა შემოწმება</span>
            </button>

            <button
              type="button"
              onClick={() => void handleDisconnectDrive()}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-lg bg-white hover:bg-red-50 border border-[#E5DDD0] text-xs font-medium text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{c.disconnectBtn}</span>
            </button>
          </div>
        </div>
      ) : loadingWorkspace && !folders ? (
        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-10 text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#8B1E24] mx-auto" />
          <p className="text-sm text-[#57534E]">იტვირთება კანცელარიის Google Drive სივრცე...</p>
        </div>
      ) : (
        <>
          {/* Chancellery Internal Module Navigation */}
          {!hideInlineTabs && (
            <div className="flex flex-wrap items-center gap-1.5 bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl p-1.5">
            {(
              [
                {
                  key: 'documents' as ChancelleryTab,
                  label: c.tabDocuments,
                  icon: FileText,
                  count: moduleCounts.documents,
                },
                {
                  key: 'correspondence' as ChancelleryTab,
                  label: c.tabCorrespondence,
                  icon: Mail,
                  count: moduleCounts.correspondence,
                },
                {
                  key: 'inventory' as ChancelleryTab,
                  label: c.tabInventory,
                  icon: Boxes,
                  count: moduleCounts.inventory,
                },
                {
                  key: 'notes' as ChancelleryTab,
                  label: c.tabNotes,
                  icon: StickyNote,
                  count: moduleCounts.notes,
                },
                {
                  key: 'files' as ChancelleryTab,
                  label: c.tabFiles,
                  icon: Archive,
                  count: moduleCounts.files,
                },
              ]
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleTabSwitch(tab.key)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#8B1E24] text-white shadow-xs'
                      : 'text-[#57534E] hover:bg-white/80 hover:text-[#1C1917]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                      isActive ? 'bg-white/20 text-white' : 'bg-white text-[#57534E]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
            </div>
          )}

          {/* Inventory Summary KPIs */}
          {activeTab === 'inventory' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
                <p className="text-[11px] font-medium text-[#57534E]">აღრიცხული პოზიცია</p>
                <p className="font-display text-2xl font-semibold text-[#1C1917] tabular-nums mt-1">
                  {inventoryMetrics.uniqueCount}
                </p>
              </div>
              <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
                <p className="text-[11px] font-medium text-[#57534E]">საერთო რაოდენობა (ერთეული)</p>
                <p className="font-display text-2xl font-semibold text-[#8B1E24] tabular-nums mt-1">
                  {inventoryMetrics.totalUnits}
                </p>
              </div>
              <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
                <p className="text-[11px] font-medium text-[#57534E]">შესაკეთებელი / ჩამოწერილი</p>
                <p className="font-display text-2xl font-semibold text-[#C58B17] tabular-nums mt-1">
                  {inventoryMetrics.attentionCount}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'files' ? (
            /* TAB 5: Google Drive Files Explorer */
            <div className="space-y-5">
              <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                  <div className="space-y-1">
                    <h4 className="font-display text-base font-semibold text-[#1C1917]">
                      პირდაპირი ატვირთვა და Google Docs / Sheets შექმნა
                    </h4>
                    <p className="text-xs text-[#57534E]">
                      ატვირთეთ ნებისმიერი ფაილი (PDF, Word, Excel, ფოტო) ან შექმენით ცარიელი Google დოკუმენტი/ცხრილი პირდაპირ არჩეულ საქაღალდეში.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="სამიზნე საქაღალდე"
                      value={standaloneTargetModule}
                      onChange={(e) =>
                        setStandaloneTargetModule(e.target.value as ChancelleryModule)
                      }
                      className="min-h-[40px] px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    >
                      <option value="documents">01. შიდა დოკუმენტები</option>
                      <option value="correspondence">02. წერილები</option>
                      <option value="inventory">03. ინვენტარიზაცია</option>
                      <option value="notes">04. ჩანაწერები</option>
                    </select>

                    <input
                      ref={standaloneFileInputRef}
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const picked = e.target.files?.[0];
                        if (picked) void handleStandaloneUpload(picked);
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingStandalone}
                      onClick={() => standaloneFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      {uploadingStandalone ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>ფაილის ატვირთვა</span>
                    </button>
                  </div>
                </div>

                {/* Quick create Google Doc or Google Sheet */}
                <div className="pt-3 border-t border-[#E5DDD0] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <input
                    type="text"
                    maxLength={120}
                    placeholder="ახალი Google Doc / Sheet ფაილის სათაური..."
                    value={newDocTitle}
                    onChange={(e) => setNewDocTitle(e.target.value)}
                    className="flex-1 px-3.5 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                  />
                  <button
                    type="button"
                    disabled={creatingWorkspaceDoc !== null}
                    onClick={() => void handleCreateGoogleDocInline('doc')}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917] cursor-pointer disabled:opacity-60"
                  >
                    <FilePlus2 className="w-3.5 h-3.5 text-sky-700" />
                    <span>+ Google Doc</span>
                  </button>
                  <button
                    type="button"
                    disabled={creatingWorkspaceDoc !== null}
                    onClick={() => void handleCreateGoogleDocInline('sheet')}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917] cursor-pointer disabled:opacity-60"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                    <span>+ Google Sheet</span>
                  </button>
                </div>
              </div>

              {/* Filter & Search bar for Drive Archive */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { key: 'all', label: 'ყველა საქაღალდე' },
                      { key: 'documents', label: 'დოკუმენტები' },
                      { key: 'correspondence', label: 'წერილები' },
                      { key: 'inventory', label: 'ინვენტარიზაცია' },
                      { key: 'notes', label: 'ჩანაწერები' },
                    ] as Array<{ key: 'all' | ChancelleryModule; label: string }>
                  ).map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setFilesFolderFilter(f.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                        filesFolderFilter === f.key
                          ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                          : 'bg-white text-[#57534E] border-[#E5DDD0] hover:bg-[#F3EDE2]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-3.5 h-3.5 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="ფაილის ძებნა..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                  />
                </div>
              </div>

              {/* Files List */}
              {filteredDriveFiles.length === 0 ? (
                <div className="bg-white border border-[#E5DDD0] rounded-xl p-8 text-center text-xs text-[#57534E]">
                  კანცელარიის Google Drive საქაღალდეებში ფაილები ჯერ არ არის.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredDriveFiles.map((file) => (
                    <div
                      key={file.id}
                      className="bg-white border border-[#E5DDD0] rounded-xl p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-semibold text-[#1C1917] truncate">{file.name}</p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#57534E] tabular-nums">
                          <span className="px-2 py-0.5 rounded bg-[#F3EDE2] text-[#1C1917] font-medium">
                            {getFolderLabelForFile(file)}
                          </span>
                          <span>{formatBytes(file.size)}</span>
                          {file.modifiedTime && (
                            <span>{file.modifiedTime.slice(0, 10)}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {file.webViewLink && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="გახსნა Google Drive-ში"
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-[#F3EDE2]"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          title="ჩამოტვირთვა"
                          onClick={() =>
                            void handleDownloadFile(file.id, file.name, file.mimeType)
                          }
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-[#F3EDE2] cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="წაშლა Drive-იდან"
                          onClick={() => handleRequestDeleteDriveFile(file)}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* TABS 1–4: Structured Chancellery Form + Registry List */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Form */}
              <form
                onSubmit={(e) => void handleSubmitEntry(e)}
                className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-xl p-5 space-y-4 h-fit"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display text-base font-semibold text-[#1C1917] flex items-center gap-2">
                    <Plus className="w-4 h-4 text-[#8B1E24]" />
                    <span>
                      {editingEntryId
                        ? 'ჩანაწერის რედაქტირება'
                        : activeTab === 'documents'
                          ? 'ახალი შიდა დოკუმენტი'
                          : activeTab === 'correspondence'
                            ? 'წერილის რეგისტრაცია'
                            : activeTab === 'inventory'
                              ? 'ინვენტარის დამატება'
                              : 'ახალი ჩანაწერი / ოქმი'}
                    </span>
                  </h4>
                  {editingEntryId && (
                    <button
                      type="button"
                      onClick={() => resetEntryForm(activeTab)}
                      className="text-xs text-[#8B1E24] hover:underline cursor-pointer"
                    >
                      {c.cancelBtn}
                    </button>
                  )}
                </div>

                {/* Correspondence specific header: Direction & Registry # */}
                {activeTab === 'correspondence' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFormDirection('incoming');
                          setFormCorrStatus('received');
                          if (!editingEntryId) {
                            setFormRegistryNumber(suggestNextRegistryNumber('incoming'));
                          }
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                          formDirection === 'incoming'
                            ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                            : 'bg-[#FBF9F5] text-[#57534E] border-[#E5DDD0]'
                        }`}
                      >
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                        <span>შემოსული</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormDirection('outgoing');
                          setFormCorrStatus('sent');
                          if (!editingEntryId) {
                            setFormRegistryNumber(suggestNextRegistryNumber('outgoing'));
                          }
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                          formDirection === 'outgoing'
                            ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                            : 'bg-[#FBF9F5] text-[#57534E] border-[#E5DDD0]'
                        }`}
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        <span>გასული</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-[#57534E] mb-1">
                          რეგისტრაციის №
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          placeholder="IN-2026/001"
                          value={formRegistryNumber}
                          onChange={(e) => setFormRegistryNumber(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#57534E] mb-1">სტატუსი</label>
                        <select
                          value={formCorrStatus}
                          onChange={(e) =>
                            setFormCorrStatus(e.target.value as CorrespondenceStatus)
                          }
                          className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        >
                          <option value="received">მიღებული</option>
                          <option value="sent">გაგზავნილი</option>
                          <option value="pending">პასუხის მოლოდინში</option>
                          <option value="archived">დაარქივებული</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* Title */}
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">
                    {activeTab === 'inventory'
                      ? 'ნივთის / ქონების დასახელება *'
                      : activeTab === 'correspondence'
                        ? 'წერილის თემა / სათაური *'
                        : 'სათაური *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    placeholder={
                      activeTab === 'inventory'
                        ? 'მაგ: პროექტორი Epson / საკლასო დაფა'
                        : activeTab === 'correspondence'
                          ? 'მაგ: წერილი მერიის კულტურის დეპარტამენტს'
                          : 'მაგ: პედაგოგიური საბჭოს ოქმი №3'
                    }
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                  />
                </div>

                {/* Counterparty (Correspondence) */}
                {activeTab === 'correspondence' && (
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] mb-1">
                      {formDirection === 'incoming'
                        ? 'გამომგზავნი ორგანიზაცია / პირი'
                        : 'ადრესატი (ვის ეგზავნება)'}
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      placeholder="მაგ: Ayuntamiento de Vitoria-Gasteiz / საქართველოს საელჩო"
                      value={formCounterparty}
                      onChange={(e) => setFormCounterparty(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />
                  </div>
                )}

                {/* Inventory specific fields */}
                {activeTab === 'inventory' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-[#57534E] mb-1">ინვ. კოდი</label>
                      <input
                        type="text"
                        maxLength={32}
                        placeholder="INV-001"
                        value={formInventoryCode}
                        onChange={(e) => setFormInventoryCode(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#57534E] mb-1">რაოდენობა</label>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        value={formQuantity}
                        onChange={(e) => setFormQuantity(e.target.value)}
                        className="w-full px-3 py-2 text-xs tabular-nums bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-[11px] text-[#57534E] mb-1">მდგომარეობა</label>
                      <select
                        value={formCondition}
                        onChange={(e) => setFormCondition(e.target.value as InventoryCondition)}
                        className="w-full px-2.5 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      >
                        <option value="new">ახალი</option>
                        <option value="good">კარგი</option>
                        <option value="repair">შესაკეთებელი</option>
                        <option value="writeoff">ჩამოწერილი</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Open Category Input + Quick Chips */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#57534E]">
                    კატეგორია (ღია ველი)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    placeholder="ჩაწერეთ ან აირჩიეთ..."
                    className="w-full px-3.5 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                  />
                  <div className="flex flex-wrap gap-1">
                    {(activeTab === 'documents'
                      ? DOC_CATEGORY_PRESETS
                      : activeTab === 'correspondence'
                        ? CORR_CATEGORY_PRESETS
                        : activeTab === 'inventory'
                          ? INV_CATEGORY_PRESETS
                          : NOTE_CATEGORY_PRESETS
                    ).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setFormCategory(preset)}
                        className={`px-2 py-0.5 text-[11px] rounded border cursor-pointer ${
                          formCategory.trim() === preset
                            ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                            : 'bg-[#FBF9F5] text-[#57534E] border-[#E5DDD0] hover:bg-[#F3EDE2]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Date & Secondary Field */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">თარიღი</label>
                    <input
                      type="date"
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />
                  </div>
                  {activeTab === 'inventory' ? (
                    <div>
                      <label className="block text-[11px] text-[#57534E] mb-1">
                        ოთახი / მდებარეობა
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        placeholder="მაგ: საკლასო ოთახი 2"
                        value={formLocation}
                        onChange={(e) => setFormLocation(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />
                    </div>
                  ) : activeTab === 'notes' ? (
                    <div>
                      <label className="block text-[11px] text-[#57534E] mb-1">მნიშვნელობა</label>
                      <select
                        value={formNoteStatus}
                        onChange={(e) => setFormNoteStatus(e.target.value as NoteStatus)}
                        className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      >
                        <option value="active">სამუშაო</option>
                        <option value="important">მნიშვნელოვანი</option>
                        <option value="done">შესრულებული</option>
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] text-[#57534E] mb-1">
                        პასუხისმგებელი პირი
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        placeholder="სახელი / თანამდებობა"
                        value={formResponsible}
                        onChange={(e) => setFormResponsible(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />
                    </div>
                  )}
                </div>

                {activeTab === 'inventory' && (
                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">
                      პასუხისმგებელი პირი
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="სახელი / თანამდებობა"
                      value={formResponsible}
                      onChange={(e) => setFormResponsible(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />
                  </div>
                )}

                {/* Summary / Content */}
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">
                    შინაარსი / შენიშვნა
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    placeholder="მოკლე აღწერა, გადაწყვეტილება ან დამატებითი მონაცემები..."
                    value={formSummary}
                    onChange={(e) => setFormSummary(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                  />
                </div>

                {/* Drive File Attachment Box */}
                <div className="bg-[#FBF9F5] border border-[#E5DDD0] rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-[#8B1E24]" />
                      <span>ფაილის მიბმა Google Drive-ში</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={creatingWorkspaceDoc !== null}
                        onClick={() => void handleCreateGoogleDocInline('doc')}
                        className="px-2 py-1 text-[11px] font-medium rounded bg-white border border-[#E5DDD0] hover:bg-[#F3EDE2] text-[#1C1917] cursor-pointer"
                        title="შექმენი Google Doc"
                      >
                        + Doc
                      </button>
                      <button
                        type="button"
                        disabled={creatingWorkspaceDoc !== null}
                        onClick={() => void handleCreateGoogleDocInline('sheet')}
                        className="px-2 py-1 text-[11px] font-medium rounded bg-white border border-[#E5DDD0] hover:bg-[#F3EDE2] text-[#1C1917] cursor-pointer"
                        title="შექმენი Google Sheet"
                      >
                        + Sheet
                      </button>
                    </div>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    className="block w-full text-xs text-[#57534E] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[#E5DDD0] file:text-xs file:font-semibold file:bg-white file:text-[#1C1917] hover:file:bg-[#F3EDE2] cursor-pointer"
                    onChange={(e) => setSelectedFileToUpload(e.target.files?.[0] || null)}
                  />

                  {selectedFileToUpload && (
                    <div className="flex items-center justify-between text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                      <span className="truncate">
                        ასატვირთი: {selectedFileToUpload.name} (
                        {formatBytes(selectedFileToUpload.size)})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFileToUpload(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="text-[#57534E] hover:text-[#1C1917] ml-2 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {!selectedFileToUpload && existingAttachment && (
                    <div className="flex items-center justify-between text-[11px] text-[#1C1917] bg-white border border-[#E5DDD0] rounded-lg px-2.5 py-1.5">
                      <span className="truncate">მიბმულია: {existingAttachment.name}</span>
                      <button
                        type="button"
                        onClick={() => setExistingAttachment(undefined)}
                        className="text-[#8B1E24] hover:underline ml-2 shrink-0 cursor-pointer"
                      >
                        მოხსნა
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] py-2.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingEntryId ? c.updateBtn : c.saveBtn}</span>
                </button>
              </form>

              {/* Right Registry Table / Cards */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder={c.searchPlaceholder}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {activeTab === 'correspondence' && (
                      <div className="inline-flex bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg p-0.5">
                        {(
                          [
                            { key: 'all', label: 'ყველა' },
                            { key: 'incoming', label: 'შემოსული' },
                            { key: 'outgoing', label: 'გასული' },
                          ] as const
                        ).map((dir) => (
                          <button
                            key={dir.key}
                            type="button"
                            onClick={() => setCorrespondenceFilter(dir.key)}
                            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                              correspondenceFilter === dir.key
                                ? 'bg-white text-[#8B1E24] shadow-xs'
                                : 'text-[#57534E]'
                            }`}
                          >
                            {dir.label}
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] text-[11px] font-semibold text-[#1C1917] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#8B1E24]" />
                      <span>{c.exportCsvBtn}</span>
                    </button>
                  </div>
                </div>

                {filteredEntries.length === 0 ? (
                  <div className="bg-white border border-[#E5DDD0] rounded-xl p-8 text-center text-xs text-[#57534E]">
                    {c.noRecords}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredEntries.map((entry) => {
                      const corrStatusInfo =
                        entry.correspondenceStatus &&
                        CORRESPONDENCE_STATUS_LABELS[entry.correspondenceStatus];
                      const invCondInfo =
                        entry.condition && INVENTORY_CONDITION_LABELS[entry.condition];
                      const noteStatusInfo =
                        entry.noteStatus && NOTE_STATUS_LABELS[entry.noteStatus];

                      return (
                        <div
                          key={entry.id}
                          className="bg-white border border-[#E5DDD0] rounded-xl p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:border-[#D6CCB9] transition-colors"
                        >
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="font-mono text-[#57534E] tabular-nums">
                                {entry.date}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[#F3EDE2] text-[#1C1917] font-medium">
                                {entry.category}
                              </span>

                              {entry.module === 'correspondence' && (
                                <>
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-semibold ${
                                      entry.direction === 'incoming'
                                        ? 'bg-sky-50 text-sky-800 border-sky-200'
                                        : 'bg-[#8B1E24]/10 text-[#8B1E24] border-[#8B1E24]/25'
                                    }`}
                                  >
                                    {entry.direction === 'incoming' ? (
                                      <ArrowDownLeft className="w-3 h-3" />
                                    ) : (
                                      <ArrowUpRight className="w-3 h-3" />
                                    )}
                                    {entry.direction === 'incoming' ? 'შემოსული' : 'გასული'}
                                  </span>
                                  {entry.registryNumber && (
                                    <span className="font-mono font-semibold text-[#1C1917]">
                                      № {entry.registryNumber}
                                    </span>
                                  )}
                                  {corrStatusInfo && (
                                    <span
                                      className={`px-2 py-0.5 rounded border ${corrStatusInfo.cls}`}
                                    >
                                      {corrStatusInfo.label}
                                    </span>
                                  )}
                                </>
                              )}

                              {entry.module === 'inventory' && (
                                <>
                                  {entry.inventoryCode && (
                                    <span className="font-mono font-semibold text-[#1C1917]">
                                      {entry.inventoryCode}
                                    </span>
                                  )}
                                  <span className="px-2 py-0.5 rounded bg-[#FBF3E0] text-[#8B1E24] font-semibold tabular-nums">
                                    რაოდ: {entry.quantity ?? 0}
                                  </span>
                                  {invCondInfo && (
                                    <span className={`px-2 py-0.5 rounded border ${invCondInfo.cls}`}>
                                      {invCondInfo.label}
                                    </span>
                                  )}
                                </>
                              )}

                              {entry.module === 'notes' && noteStatusInfo && (
                                <span
                                  className={`px-2 py-0.5 rounded border ${noteStatusInfo.cls}`}
                                >
                                  {noteStatusInfo.label}
                                </span>
                              )}
                            </div>

                            <h5 className="text-sm font-semibold text-[#1C1917] leading-snug">
                              {entry.title}
                            </h5>

                            {(entry.counterparty || entry.location || entry.responsible) && (
                              <p className="text-xs text-[#57534E] flex flex-wrap gap-x-3 gap-y-0.5">
                                {entry.counterparty && (
                                  <span>
                                    {entry.direction === 'incoming' ? 'გამომგზავნი:' : 'ადრესატი:'}{' '}
                                    <strong className="font-medium text-[#1C1917]">
                                      {entry.counterparty}
                                    </strong>
                                  </span>
                                )}
                                {entry.location && (
                                  <span>
                                    მდებარეობა:{' '}
                                    <strong className="font-medium text-[#1C1917]">
                                      {entry.location}
                                    </strong>
                                  </span>
                                )}
                                {entry.responsible && (
                                  <span>
                                    პასუხისმგებელი:{' '}
                                    <strong className="font-medium text-[#1C1917]">
                                      {entry.responsible}
                                    </strong>
                                  </span>
                                )}
                              </p>
                            )}

                            {entry.summary && (
                              <p className="text-xs text-[#57534E] leading-relaxed whitespace-pre-line">
                                {entry.summary}
                              </p>
                            )}

                            {entry.attachment && (
                              <div className="pt-1 flex flex-wrap items-center gap-2">
                                {entry.attachment.webViewLink ? (
                                  <a
                                    href={entry.attachment.webViewLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FBF9F5] border border-[#E5DDD0] hover:border-[#8B1E24] text-[11px] font-medium text-[#8B1E24]"
                                  >
                                    <Paperclip className="w-3 h-3" />
                                    <span className="truncate max-w-[220px]">
                                      {entry.attachment.name}
                                    </span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FBF9F5] border border-[#E5DDD0] text-[11px] text-[#57534E]">
                                    <Paperclip className="w-3 h-3" />
                                    <span>{entry.attachment.name}</span>
                                  </span>
                                )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleDownloadFile(
                                      entry.attachment!.fileId,
                                      entry.attachment!.name,
                                      entry.attachment!.mimeType,
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EDE2] cursor-pointer"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>ჩამოტვირთვა</span>
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                            <button
                              type="button"
                              aria-label="რედაქტირება"
                              onClick={() => handleEditEntry(entry)}
                              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-[#F3EDE2] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="წაშლა"
                              onClick={() => handleRequestDeleteEntry(entry)}
                              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Mandatory Explicit Confirmation Dialog for Drive Mutations / Deletions */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="chancellery-confirm-title"
        >
          <div className="bg-white border border-[#E5DDD0] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  confirmAction.isDanger
                    ? 'bg-red-50 text-[#8B1E24]'
                    : 'bg-[#FBF3E0] text-[#C58B17]'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <h5
                  id="chancellery-confirm-title"
                  className="font-display text-base font-semibold text-[#1C1917]"
                >
                  {confirmAction.title}
                </h5>
                <p className="text-xs text-[#57534E] leading-relaxed">
                  {confirmAction.description}
                </p>
              </div>
            </div>

            {confirmAction.detailItems && confirmAction.detailItems.length > 0 && (
              <ul className="bg-[#FBF9F5] border border-[#E5DDD0] rounded-xl p-3 space-y-1 text-xs text-[#1C1917]">
                {confirmAction.detailItems.map((line, i) => (
                  <li key={i} className="truncate">
                    • {line}
                  </li>
                ))}
              </ul>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={executingConfirm}
                onClick={() => setConfirmAction(null)}
                className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#1C1917] cursor-pointer disabled:opacity-60"
              >
                {c.cancelBtn}
              </button>
              <button
                type="button"
                disabled={executingConfirm}
                onClick={async () => {
                  setExecutingConfirm(true);
                  try {
                    await confirmAction.onConfirm();
                    setConfirmAction(null);
                  } catch (err) {
                    if (!handleAuthError(err)) {
                      onError(err instanceof Error ? err.message : 'ოპერაცია ვერ შესრულდა');
                    }
                    setConfirmAction(null);
                  } finally {
                    setExecutingConfirm(false);
                  }
                }}
                className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5 ${
                  confirmAction.isDanger
                    ? 'bg-[#8B1E24] hover:bg-[#70161B]'
                    : 'bg-[#1C1917] hover:bg-[#8B1E24]'
                }`}
              >
                {executingConfirm && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{confirmAction.confirmLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
