import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Eye,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  HardDrive,
  Loader2,
  LogOut,
  Mail,
  MessageSquarePlus,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  StickyNote,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  ChancelleryAttachment,
  ChancelleryEntry,
  ChancelleryFolderMap,
  ChancelleryModule,
  ChancelleryStudentRecord,
  ChancelleryStudentStatus,
  ChancelleryTemplateType,
  CorrespondenceDirection,
  CorrespondenceStatus,
  DriveWorkspaceFile,
  FinanceCurrency,
  FinanceEntryType,
  FinancePaymentMethod,
  InventoryCondition,
  Language,
  NoteStatus,
  StudentPortalAccount,
  StudentRegistration,
  TeacherStudentNote,
} from '../types';
import {
  connectGoogleDrive,
  createGoogleWorkspaceDoc,
  createPrefilledTemplateDoc,
  deleteChancelleryFile,
  disconnectGoogleDrive,
  downloadChancelleryFile,
  DriveApiDisabledError,
  DriveAuthExpiredError,
  DriveFilePreview,
  DriveStorageQuota,
  fetchChancelleryFilePreview,
  formatBytes,
  getCurrentDriveUser,
  getDriveAccessToken,
  getFolderIdForModule,
  initDriveAuth,
  listChancelleryFiles,
  loadChancelleryWorkspace,
  saveChancelleryRegistry,
  syncFinanceMasterSheet,
  syncInventoryMasterSheet,
  syncStudentsMasterSheet,
  uploadChancelleryFile,
} from '../services/driveChancelleryService';
import {
  deletePublicStudentProfile,
  subscribeAllStudentPortalAccounts,
  syncAllPublicStudents,
  updateStudentPortalAccountMeta,
  upsertPublicStudentProfile,
} from '../services/studentPortalService';
import { STUDENT_GROUPS_PRESET } from '../utils/studentCrypto';
import { StudentPortalAccessModal } from './ChancelleryStudentPortalPanel';
import { ImageUploadField } from './ImageUploadField';

export type ChancelleryTab = ChancelleryModule | 'students' | 'templates' | 'files';

interface ChancelleryWorkspaceProps {
  lang: Language;
  activeTab?: ChancelleryTab;
  onTabChange?: (tab: ChancelleryTab) => void;
  hideInlineTabs?: boolean;
  adminEmail?: string;
  studentRegistrations?: StudentRegistration[];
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
    tabFinance: string;
    tabStudents: string;
    tabNotes: string;
    tabTemplates: string;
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
      'შიდა სამუშაო დოკუმენტები, შემოსული და გასული წერილები, ინვენტარიზაცია, ფინანსური ჟურნალი, მოსწავლეთა სიები და საორგანიზაციო ჩანაწერები — ინახება უშუალოდ თქვენს Google Drive-ში, საჯარო საიტისგან სრულიად გამიჯნულად.',
    connectTitle: 'დააკავშირეთ Google Drive კანცელარიისთვის',
    connectDesc:
      'ავტორიზაციის შემდეგ თქვენს Google Drive-ში ავტომატურად შეიქმნება დაცული საქაღალდე „ილია მართლის სკოლა — კანცელარია“ ქვესაქაღალდეებით დოკუმენტების, წერილების, ინვენტარიზაციის, ფინანსების, მოსწავლეებისა და ჩანაწერებისთვის.',
    connectBtn: 'Sign in with Google',
    connectingBtn: 'მიმდინარეობს დაკავშირება...',
    openInDrive: 'გახსნა Drive-ში',
    disconnectBtn: 'Drive-ის გათიშვა',
    refreshBtn: 'განახლება',
    exportCsvBtn: 'CSV ექსპორტი',
    tabDocuments: 'შიდა დოკუმენტები',
    tabCorrespondence: 'წერილები (შემოსული / გასული)',
    tabInventory: 'ინვენტარიზაცია',
    tabFinance: 'ფინანსური ჟურნალი',
    tabStudents: 'მოსწავლეები',
    tabNotes: 'ჩანაწერები და ოქმები',
    tabTemplates: 'შაბლონები',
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
      'Documentos internos, correspondencia, inventario, libro financiero, alumnado y actas — almacenados directamente en su Google Drive, separados de la web pública.',
    connectTitle: 'Conectar Google Drive para la Cancillería',
    connectDesc:
      'Al conectar su cuenta, se creará automáticamente la carpeta «ილია მართლის სკოლა — კანცელარია» en su Google Drive para gestionar documentos, cartas, inventario, finanzas, alumnado y notas.',
    connectBtn: 'Sign in with Google',
    connectingBtn: 'Conectando...',
    openInDrive: 'Abrir en Drive',
    disconnectBtn: 'Desconectar Drive',
    refreshBtn: 'Actualizar',
    exportCsvBtn: 'Exportar CSV',
    tabDocuments: 'Documentos internos',
    tabCorrespondence: 'Correspondencia',
    tabInventory: 'Inventario',
    tabFinance: 'Libro financiero',
    tabStudents: 'Alumnado',
    tabNotes: 'Notas y actas',
    tabTemplates: 'Plantillas',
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
      'Barne dokumentuak, gutunak, inbentarioa, finantza erregistroa, ikasleak eta oharrak — zuzenean zure Google Drive-n gordeta, webgune publikotik bereizita.',
    connectTitle: 'Konektatu Google Drive Idazkaritzarako',
    connectDesc:
      'Konektatu ondoren, karpeta dedikatua sortuko da zure Google Drive-n dokumentuak, gutunak, inbentarioa, finantzak, ikasleak eta oharrak antolatzeko.',
    connectBtn: 'Sign in with Google',
    connectingBtn: 'Konektatzen...',
    openInDrive: 'Ireki Drive-n',
    disconnectBtn: 'Deskonektatu Drive',
    refreshBtn: 'Eguneratu',
    exportCsvBtn: 'CSV esportatu',
    tabDocuments: 'Barne dokumentuak',
    tabCorrespondence: 'Gutunak (Sarrera / Irteera)',
    tabInventory: 'Inbentarioa',
    tabFinance: 'Finantza erregistroa',
    tabStudents: 'Ikasleak',
    tabNotes: 'Oharrak eta aktak',
    tabTemplates: 'Txantiloiak',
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
const FINANCE_INCOME_PRESETS = [
  'შემოწირულობა',
  'საწევრო შენატანი',
  'ღონისძიების შემოსავალი',
  'გრანტი / დაფინანსება',
  'სხვა შემოსავალი',
];
const FINANCE_EXPENSE_PRESETS = [
  'იჯარა / კომუნალური',
  'საკანცელარიო',
  'სასწავლო მასალა',
  'ღონისძიების ხარჯი',
  'ტექნიკა / ინვენტარი',
  'სხვა ხარჯი',
];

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

const FINANCE_METHOD_LABELS: Record<FinancePaymentMethod, string> = {
  cash: 'ნაღდი',
  bank: 'გადარიცხვა',
  card: 'ბარათი',
};

const STUDENT_STATUS_LABELS: Record<ChancelleryStudentStatus, { label: string; cls: string }> = {
  active: { label: 'აქტიური', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  paused: { label: 'დროებით შეჩერებული', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  graduated: { label: 'კურსდამთავრებული', cls: 'bg-[#F3EDE2] text-[#57534E] border-[#E5DDD0]' },
};

const GEORGIAN_LEVEL_LABELS: Record<'beginner' | 'intermediate' | 'fluent', string> = {
  beginner: 'დამწყები',
  intermediate: 'საშუალო',
  fluent: 'თავისუფალი',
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
  adminEmail,
  studentRegistrations = [],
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
  const [students, setStudents] = useState<ChancelleryStudentRecord[]>([]);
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
  const [financeFilter, setFinanceFilter] = useState<'all' | FinanceEntryType>('all');
  const [studentStatusFilter, setStudentStatusFilter] = useState<'all' | ChancelleryStudentStatus>(
    'all',
  );
  const [filesFolderFilter, setFilesFolderFilter] = useState<
    'all' | ChancelleryModule | 'students' | 'portal'
  >('all');

  // Student Portal credential lookup & modal state (access provisioning only)
  const [portalAccounts, setPortalAccounts] = useState<StudentPortalAccount[]>([]);
  const [portalModalStudent, setPortalModalStudent] = useState<ChancelleryStudentRecord | null>(
    null,
  );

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

  // Finance form fields
  const [formFinanceType, setFormFinanceType] = useState<FinanceEntryType>('income');
  const [formAmount, setFormAmount] = useState('');
  const [formCurrency, setFormCurrency] = useState<FinanceCurrency>('EUR');
  const [formPaymentMethod, setFormPaymentMethod] = useState<FinancePaymentMethod>('cash');

  // Student form & dated teacher notes states
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [studentFormName, setStudentFormName] = useState('');
  const [studentFormAge, setStudentFormAge] = useState('8');
  const [studentFormLevel, setStudentFormLevel] = useState<'beginner' | 'intermediate' | 'fluent'>(
    'beginner',
  );
  const [studentFormGroup, setStudentFormGroup] = useState('');
  const [studentFormParent, setStudentFormParent] = useState('');
  const [studentFormPhone, setStudentFormPhone] = useState('');
  const [studentFormEmail, setStudentFormEmail] = useState('');
  const [studentFormDate, setStudentFormDate] = useState(todayIso());
  const [studentFormStatus, setStudentFormStatus] = useState<ChancelleryStudentStatus>('active');
  const [studentFormPhotoUrl, setStudentFormPhotoUrl] = useState('');
  const [studentFormShowInShowcase, setStudentFormShowInShowcase] = useState(true);
  const [studentFormNotes, setStudentFormNotes] = useState('');
  const [studentFileToUpload, setStudentFileToUpload] = useState<File | null>(null);
  const [studentExistingAttachment, setStudentExistingAttachment] = useState<
    ChancelleryAttachment | undefined
  >(undefined);
  const [submittingStudent, setSubmittingStudent] = useState(false);
  const [syncingStudentsSheet, setSyncingStudentsSheet] = useState(false);
  const [syncingPublicShowcase, setSyncingPublicShowcase] = useState(false);
  const [importingRegistrations, setImportingRegistrations] = useState(false);
  const [expandedNotesStudentId, setExpandedNotesStudentId] = useState<string | null>(null);
  const [noteDateByStudent, setNoteDateByStudent] = useState<Record<string, string>>({});
  const [noteAuthorByStudent, setNoteAuthorByStudent] = useState<Record<string, string>>({});
  const [noteTextByStudent, setNoteTextByStudent] = useState<Record<string, string>>({});
  const [savingTeacherNoteId, setSavingTeacherNoteId] = useState<string | null>(null);

  // One-click Template Generator state
  const [tplSelectedStudentId, setTplSelectedStudentId] = useState('');
  const [tplStudentName, setTplStudentName] = useState('');
  const [tplParentName, setTplParentName] = useState('');
  const [tplGroupName, setTplGroupName] = useState('');
  const [tplEventTitle, setTplEventTitle] = useState('სასკოლო ექსკურსია / ღონისძიება');
  const [tplLocation, setTplLocation] = useState('Vitoria-Gasteiz');
  const [tplDate, setTplDate] = useState(todayIso());
  const [tplEmergencyPhone, setTplEmergencyPhone] = useState('+34 ');
  const [tplAttendees, setTplAttendees] = useState('სკოლის ხელმძღვანელობა, პედაგოგები');
  const [tplAgenda, setTplAgenda] = useState(
    '1. სასწავლო პროცესის მიმდინარეობა\n2. მომავალი ღონისძიებების დაგეგმვა\n3. მიმდინარე საკითხები',
  );
  const [creatingTemplate, setCreatingTemplate] = useState<ChancelleryTemplateType | null>(null);
  const [lastCreatedTemplateDoc, setLastCreatedTemplateDoc] =
    useState<ChancelleryAttachment | null>(null);

  // Attachment & saving states
  const [selectedFileToUpload, setSelectedFileToUpload] = useState<File | null>(null);
  const [existingAttachment, setExistingAttachment] = useState<ChancelleryAttachment | undefined>(
    undefined,
  );
  const [submitting, setSubmitting] = useState(false);
  const [uploadingStandalone, setUploadingStandalone] = useState(false);
  const [standaloneTargetModule, setStandaloneTargetModule] = useState<
    ChancelleryModule | 'students' | 'portal'
  >('documents');
  const [newDocTitle, setNewDocTitle] = useState('');
  const [creatingWorkspaceDoc, setCreatingWorkspaceDoc] = useState<'doc' | 'sheet' | null>(null);
  const [syncingInventorySheet, setSyncingInventorySheet] = useState(false);
  const [syncingFinanceSheet, setSyncingFinanceSheet] = useState(false);

  // Compact collapsible info strip (collapsed by default)
  const [infoBannerExpanded, setInfoBannerExpanded] = useState(false);

  // In-app Drive File Reader state
  const [previewTarget, setPreviewTarget] = useState<{
    id: string;
    name: string;
    mimeType: string;
    webViewLink?: string;
    size?: number | string | null;
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<DriveFilePreview | null>(null);
  const [docPreviewMode, setDocPreviewMode] = useState<'text' | 'pdf'>('text');

  // Explicit Confirmation Modal state (MANDATORY for updates/deletes via Workspace API)
  const [confirmAction, setConfirmAction] = useState<ConfirmActionState | null>(null);
  const [executingConfirm, setExecutingConfirm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const studentFileInputRef = useRef<HTMLInputElement>(null);
  const standaloneFileInputRef = useRef<HTMLInputElement>(null);

  const revokePreviewUrls = useCallback((preview: DriveFilePreview | null) => {
    if (!preview) return;
    if (preview.kind === 'doc_pdf_and_text') {
      URL.revokeObjectURL(preview.pdfBlobUrl);
    } else if (preview.kind === 'pdf' || preview.kind === 'image') {
      URL.revokeObjectURL(preview.blobUrl);
    }
  }, []);

  useEffect(() => {
    return () => {
      revokePreviewUrls(previewData);
    };
  }, [previewData, revokePreviewUrls]);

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
        setStudents(snapshot.registry.students || []);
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

  // Subscribe to Student Portal accounts so Students tab shows existing @username & updates
  useEffect(() => {
    const unsubAccounts = subscribeAllStudentPortalAccounts(setPortalAccounts, () => {
      // Non-fatal in Chancellery if Firestore rules are pending update
    });
    return () => {
      unsubAccounts();
    };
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
      } else if (targetTab === 'finance') {
        setFormFinanceType('income');
        setFormCategory('შემოწირულობა');
        setFormAmount('');
        setFormCurrency('EUR');
        setFormPaymentMethod('cash');
        setFormCounterparty('');
      }
    },
    [activeTab, suggestNextInventoryCode, suggestNextRegistryNumber],
  );

  const resetStudentForm = useCallback(() => {
    setEditingStudentId(null);
    setStudentFormName('');
    setStudentFormAge('8');
    setStudentFormLevel('beginner');
    setStudentFormGroup('');
    setStudentFormParent('');
    setStudentFormPhone('');
    setStudentFormEmail('');
    setStudentFormDate(todayIso());
    setStudentFormStatus('active');
    setStudentFormPhotoUrl('');
    setStudentFormShowInShowcase(true);
    setStudentFormNotes('');
    setStudentFileToUpload(null);
    setStudentExistingAttachment(undefined);
    if (studentFileInputRef.current) studentFileInputRef.current.value = '';
  }, []);

  const handleTabSwitch = (nextTab: ChancelleryTab) => {
    setActiveTab(nextTab);
    if (nextTab === 'students') {
      resetStudentForm();
    } else if (nextTab !== 'files' && nextTab !== 'templates') {
      resetEntryForm(nextTab);
    }
  };

  const handleConnectDrive = async () => {
    setIsConnecting(true);
    setApiDisabledInfo(null);
    try {
      const { user, accessToken } = await connectGoogleDrive(adminEmail);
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
    setStudents([]);
    setDriveFiles([]);
    setQuota(null);
    onSuccessRef.current('Google Drive გათიშულია');
  };

  const persistWorkspaceRegistry = async (
    nextEntries: ChancelleryEntry[],
    nextStudents: ChancelleryStudentRecord[],
    foldersOverride?: ChancelleryFolderMap,
  ) => {
    const token = getDriveAccessToken();
    const activeFolders = foldersOverride || folders;
    if (!token || !registryFileId || !activeFolders) {
      setNeedsDriveAuth(true);
      throw new DriveAuthExpiredError();
    }
    await saveChancelleryRegistry(token, registryFileId, nextEntries, nextStudents);
    setEntries(nextEntries);
    setStudents(nextStudents);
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
    } else if (module === 'finance') {
      entry.financeType = formFinanceType;
      entry.amount = Math.max(0, Number(formAmount.replace(',', '.')) || 0);
      entry.currency = formCurrency;
      entry.paymentMethod = formPaymentMethod;
      entry.counterparty = formCounterparty.trim() || undefined;
    }

    return entry;
  };

  const handleSubmitEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === 'files' || activeTab === 'students' || activeTab === 'templates') return;
    if (!formTitle.trim()) {
      onError('გთხოვთ შეავსოთ სათაური / დასახელება');
      return;
    }
    if (activeTab === 'finance') {
      const parsedAmount = Number(formAmount.replace(',', '.'));
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        onError('გთხოვთ მიუთითოთ სწორი თანხა (0-ზე მეტი)');
        return;
      }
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
            await persistWorkspaceRegistry(nextEntries, students);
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
      await persistWorkspaceRegistry(nextEntries, students);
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
    } else if (entry.module === 'finance') {
      setFormFinanceType(entry.financeType || 'income');
      setFormAmount(String(entry.amount ?? ''));
      setFormCurrency(entry.currency || 'EUR');
      setFormPaymentMethod(entry.paymentMethod || 'cash');
      setFormCounterparty(entry.counterparty || '');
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
        entry.module === 'finance' && entry.amount !== undefined
          ? `თანხა: ${entry.amount.toFixed(2)} ${entry.currency || 'EUR'}`
          : '',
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
        await persistWorkspaceRegistry(nextEntries, students);
        if (editingEntryId === entry.id) {
          resetEntryForm(activeTab);
        }
        onSuccess('ჩანაწერი წაიშალა Google Drive-იდან');
      },
    });
  };

  // --- Student Registry & Teacher Notes Handlers ---
  // Strictly import ONLY confirmed ('enrolled') student applications
  const unimportedRegistrations = useMemo(() => {
    return (studentRegistrations || []).filter(
      (reg) =>
        reg.status === 'enrolled' &&
        !students.some(
          (st) =>
            st.sourceRegistrationId === reg.id ||
            (st.studentName.trim().toLowerCase() === reg.studentName.trim().toLowerCase() &&
              st.email.trim().toLowerCase() === reg.email.trim().toLowerCase()),
        ),
    );
  }, [studentRegistrations, students]);

  const pendingUnconfirmedCount = useMemo(() => {
    return (studentRegistrations || []).filter((reg) => reg.status !== 'enrolled').length;
  }, [studentRegistrations]);

  const handleImportRegistrations = async () => {
    if (unimportedRegistrations.length === 0) {
      onSuccess('დადასტურებული (ჩარიცხული) გადმოსატანი განაცხადები არ არის');
      return;
    }
    setImportingRegistrations(true);
    try {
      const nowIso = new Date().toISOString();
      const imported: ChancelleryStudentRecord[] = unimportedRegistrations.map((reg) => ({
        id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sourceRegistrationId: reg.id,
        studentName: reg.studentName,
        age: reg.age,
        georgianLevel: reg.georgianLevel,
        groupName: '',
        showInPublicShowcase: true,
        parentName: reg.parentName,
        phone: reg.phone,
        email: reg.email,
        enrolledDate: todayIso(),
        status: 'active',
        generalNotes: reg.notes || '',
        teacherNotes: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      }));
      const nextStudents = [...imported, ...students];
      await persistWorkspaceRegistry(entries, nextStudents);
      try {
        await syncAllPublicStudents(
          imported.map((st) => ({
            id: st.id,
            displayName: st.studentName,
            photoUrl: st.photoUrl,
            isPublished: st.status === 'active' && (st.showInPublicShowcase ?? true),
          })),
        );
      } catch {
        // Non-fatal if publicStudents rules pending
      }
      onSuccess(`${imported.length} დადასტურებული მოსწავლე გადმოტანილია Google Drive რეესტრში`);
    } catch (err) {
      if (!handleAuthError(err)) {
        onError(err instanceof Error ? err.message : 'მოსწავლეთა გადმოტანა ვერ მოხერხდა');
      }
    } finally {
      setImportingRegistrations(false);
    }
  };

  const handlePortalProvisioned = async (params: {
    studentId: string;
    accountId: string;
    username: string;
    groupName?: string;
    photoUrl?: string;
    showInPublicShowcase?: boolean;
  }) => {
    const nowIso = new Date().toISOString();
    let targetStudent: ChancelleryStudentRecord | undefined;
    const nextStudents = students.map((st) => {
      if (st.id !== params.studentId) return st;
      targetStudent = {
        ...st,
        portalAccountId: params.accountId,
        portalUsername: params.username,
        groupName: params.groupName !== undefined ? params.groupName : st.groupName,
        photoUrl: params.photoUrl !== undefined ? params.photoUrl : st.photoUrl,
        showInPublicShowcase:
          params.showInPublicShowcase !== undefined
            ? params.showInPublicShowcase
            : st.showInPublicShowcase,
        updatedAt: nowIso,
      };
      return targetStudent;
    });
    await persistWorkspaceRegistry(entries, nextStudents);
    if (targetStudent) {
      try {
        await upsertPublicStudentProfile({
          id: targetStudent.id,
          displayName: targetStudent.studentName,
          photoUrl: targetStudent.photoUrl,
          isPublished:
            targetStudent.status === 'active' && (targetStudent.showInPublicShowcase ?? true),
        });
      } catch {
        // Non-fatal if publicStudents rules pending
      }
    }
  };

  const handleSubmitStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentFormName.trim() || !studentFormParent.trim()) {
      onError('გთხოვთ მიუთითოთ მოსწავლისა და მშობლის სახელი');
      return;
    }

    const existing = editingStudentId
      ? students.find((item) => item.id === editingStudentId)
      : undefined;

    const buildStudentPayload = async (
      prev?: ChancelleryStudentRecord,
    ): Promise<ChancelleryStudentRecord> => {
      const token = getDriveAccessToken();
      if (!token || !folders) {
        setNeedsDriveAuth(true);
        throw new DriveAuthExpiredError();
      }
      let attachment = studentExistingAttachment;
      if (studentFileToUpload) {
        attachment = await uploadChancelleryFile(token, folders.studentsId, studentFileToUpload);
      }
      const nowIso = new Date().toISOString();
      const cleanPhotoUrl = studentFormPhotoUrl.trim();
      return {
        id: prev ? prev.id : `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sourceRegistrationId: prev?.sourceRegistrationId,
        portalAccountId: prev?.portalAccountId,
        portalUsername: prev?.portalUsername,
        studentName: studentFormName.trim(),
        age: Math.max(3, Math.min(25, Number(studentFormAge) || 7)),
        georgianLevel: studentFormLevel,
        groupName: studentFormGroup.trim() || undefined,
        photoUrl: cleanPhotoUrl || undefined,
        showInPublicShowcase: studentFormShowInShowcase,
        parentName: studentFormParent.trim(),
        phone: studentFormPhone.trim(),
        email: studentFormEmail.trim(),
        enrolledDate: studentFormDate || todayIso(),
        status: studentFormStatus,
        generalNotes: studentFormNotes.trim() || undefined,
        teacherNotes: prev?.teacherNotes || [],
        attachment,
        createdAt: prev ? prev.createdAt : nowIso,
        updatedAt: nowIso,
      };
    };

    if (existing) {
      setConfirmAction({
        title: 'მოსწავლის მონაცემების განახლება?',
        description: 'ცვლილებები შეინახება Google Drive-ში არსებულ კანცელარიის რეესტრში.',
        detailItems: [
          `მოსწავლე: ${studentFormName.trim()}`,
          `მშობელი: ${studentFormParent.trim()}`,
        ],
        confirmLabel: 'განახლება',
        onConfirm: async () => {
          setSubmittingStudent(true);
          try {
            const updated = await buildStudentPayload(existing);
            const nextStudents = students.map((s) => (s.id === existing.id ? updated : s));
            await persistWorkspaceRegistry(entries, nextStudents);
            if (existing.portalAccountId) {
              try {
                await updateStudentPortalAccountMeta(existing.portalAccountId, {
                  displayName: updated.studentName,
                  groupName: updated.groupName || '',
                  photoUrl: updated.photoUrl || '',
                  isActive: updated.status === 'active',
                });
              } catch {
                // Non-fatal if portal account was removed
              }
            }
            try {
              await upsertPublicStudentProfile({
                id: updated.id,
                displayName: updated.studentName,
                photoUrl: updated.photoUrl,
                isPublished:
                  updated.status === 'active' && (updated.showInPublicShowcase ?? true),
              });
            } catch {
              // Non-fatal if publicStudents rules pending
            }
            resetStudentForm();
            onSuccess('მოსწავლის პროფილი განახლდა Google Drive-ში');
          } finally {
            setSubmittingStudent(false);
          }
        },
      });
      return;
    }

    setSubmittingStudent(true);
    try {
      const created = await buildStudentPayload();
      const nextStudents = [created, ...students];
      await persistWorkspaceRegistry(entries, nextStudents);
      try {
        await upsertPublicStudentProfile({
          id: created.id,
          displayName: created.studentName,
          photoUrl: created.photoUrl,
          isPublished: created.status === 'active' && (created.showInPublicShowcase ?? true),
        });
      } catch {
        // Non-fatal if publicStudents rules pending
      }
      resetStudentForm();
      onSuccess('მოსწავლე დაემატა Google Drive რეესტრში');
    } catch (err) {
      if (!handleAuthError(err)) {
        onError(err instanceof Error ? err.message : 'მოსწავლის შენახვა ვერ მოხერხდა');
      }
    } finally {
      setSubmittingStudent(false);
    }
  };

  const handleEditStudent = (st: ChancelleryStudentRecord) => {
    setActiveTab('students');
    setEditingStudentId(st.id);
    setStudentFormName(st.studentName);
    setStudentFormAge(String(st.age));
    setStudentFormLevel(st.georgianLevel);
    setStudentFormGroup(st.groupName || '');
    setStudentFormParent(st.parentName);
    setStudentFormPhone(st.phone);
    setStudentFormEmail(st.email);
    setStudentFormDate(st.enrolledDate || todayIso());
    setStudentFormStatus(st.status);
    setStudentFormPhotoUrl(st.photoUrl || '');
    setStudentFormShowInShowcase(st.showInPublicShowcase ?? true);
    setStudentFormNotes(st.generalNotes || '');
    setStudentExistingAttachment(st.attachment);
    setStudentFileToUpload(null);
    if (studentFileInputRef.current) studentFileInputRef.current.value = '';
  };

  const handleRequestDeleteStudent = (st: ChancelleryStudentRecord) => {
    setConfirmAction({
      title: 'მოსწავლის წაშლა კანცელარიის სიიდან?',
      description:
        'წაიშლება მოსწავლის ბარათი, მასწავლებლის ჩანაწერები და მიბმული დოკუმენტი Google Drive-იდან.',
      detailItems: [`მოსწავლე: ${st.studentName}`, `მშობელი: ${st.parentName}`],
      confirmLabel: 'წაშლის დადასტურება',
      isDanger: true,
      onConfirm: async () => {
        const token = getDriveAccessToken();
        if (!token) throw new DriveAuthExpiredError();
        if (st.attachment?.fileId) {
          try {
            await deleteChancelleryFile(token, st.attachment.fileId);
          } catch {
            // Ignore missing file
          }
        }
        const nextStudents = students.filter((s) => s.id !== st.id);
        await persistWorkspaceRegistry(entries, nextStudents);
        try {
          await deletePublicStudentProfile(st.id);
        } catch {
          // Non-fatal if missing
        }
        if (editingStudentId === st.id) resetStudentForm();
        onSuccess('მოსწავლე წაიშალა Google Drive რეესტრიდან');
      },
    });
  };

  const handleAddTeacherNote = async (studentId: string) => {
    const text = (noteTextByStudent[studentId] || '').trim();
    if (!text) {
      onError('გთხოვთ ჩაწეროთ შენიშვნის ტექსტი');
      return;
    }
    const date = noteDateByStudent[studentId] || todayIso();
    const author = (noteAuthorByStudent[studentId] || 'მასწავლებელი').trim();

    setSavingTeacherNoteId(studentId);
    try {
      const nowIso = new Date().toISOString();
      const newNote: TeacherStudentNote = {
        id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date,
        author,
        text,
        createdAt: nowIso,
      };
      const nextStudents = students.map((st) =>
        st.id === studentId
          ? {
              ...st,
              teacherNotes: [newNote, ...(st.teacherNotes || [])],
              updatedAt: nowIso,
            }
          : st,
      );
      await persistWorkspaceRegistry(entries, nextStudents);
      setNoteTextByStudent((prev) => ({ ...prev, [studentId]: '' }));
      onSuccess('მასწავლებლის ჩანაწერი დაემატა Google Drive-ში');
    } catch (err) {
      if (!handleAuthError(err)) {
        onError(err instanceof Error ? err.message : 'ჩანაწერის შენახვა ვერ მოხერხდა');
      }
    } finally {
      setSavingTeacherNoteId(null);
    }
  };

  const handleDeleteTeacherNote = (student: ChancelleryStudentRecord, noteId: string) => {
    setConfirmAction({
      title: 'მასწავლებლის ჩანაწერის წაშლა?',
      description: `ჩანაწერი წაიშლება მოსწავლის („${student.studentName}“) პროფილიდან.`,
      confirmLabel: 'წაშლა',
      isDanger: true,
      onConfirm: async () => {
        const nowIso = new Date().toISOString();
        const nextStudents = students.map((st) =>
          st.id === student.id
            ? {
                ...st,
                teacherNotes: (st.teacherNotes || []).filter((n) => n.id !== noteId),
                updatedAt: nowIso,
              }
            : st,
        );
        await persistWorkspaceRegistry(entries, nextStudents);
        onSuccess('ჩანაწერი წაიშალა');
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
        const touchedEntries = entries.some((e) => e.attachment?.fileId === file.id);
        const touchedStudents = students.some((s) => s.attachment?.fileId === file.id);
        if (touchedEntries || touchedStudents) {
          const nextEntries = entries.map((e) =>
            e.attachment?.fileId === file.id ? { ...e, attachment: undefined } : e,
          );
          const nextStudents = students.map((s) =>
            s.attachment?.fileId === file.id ? { ...s, attachment: undefined } : s,
          );
          await persistWorkspaceRegistry(nextEntries, nextStudents);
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
    const targetMod: ChancelleryModule | 'students' | 'portal' =
      activeTab === 'files'
        ? standaloneTargetModule
        : activeTab === 'templates'
          ? 'documents'
          : activeTab;
    const defaultTitle =
      newDocTitle.trim() ||
      formTitle.trim() ||
      (kind === 'sheet'
        ? `კანცელარიის ცხრილი (${todayIso()})`
        : `კანცელარიის დოკუმენტი (${todayIso()})`);

    setCreatingWorkspaceDoc(kind);
    try {
      const folderId = getFolderIdForModule(folders, targetMod);
      const attachment = await createGoogleWorkspaceDoc(token, folderId, defaultTitle, kind);
      if (activeTab === 'students') {
        setStudentExistingAttachment(attachment);
      } else if (activeTab !== 'files' && activeTab !== 'templates') {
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

  const handleGenerateTemplate = async (templateType: ChancelleryTemplateType) => {
    if (!folders) return;
    const token = getDriveAccessToken();
    if (!token) {
      setNeedsDriveAuth(true);
      return;
    }
    setCreatingTemplate(templateType);
    try {
      const created = await createPrefilledTemplateDoc(token, folders.documentsId, templateType, {
        date: tplDate || todayIso(),
        studentName: tplStudentName,
        parentName: tplParentName,
        groupName: tplGroupName,
        eventTitle: tplEventTitle,
        location: tplLocation,
        emergencyPhone: tplEmergencyPhone,
        attendees: tplAttendees,
        agenda: tplAgenda,
      });
      setLastCreatedTemplateDoc(created);
      const updatedFiles = await listChancelleryFiles(token, folders);
      setDriveFiles(updatedFiles);
      onSuccess(`შაბლონი „${created.name}“ შეიქმნა Google Docs-ში`);
    } catch (err) {
      if (!handleAuthError(err)) {
        onError(err instanceof Error ? err.message : 'შაბლონის შექმნა ვერ მოხერხდა');
      }
    } finally {
      setCreatingTemplate(null);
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

  const handleOpenFilePreview = useCallback(
    async (file: {
      id: string;
      name: string;
      mimeType: string;
      webViewLink?: string;
      size?: number | string | null;
    }) => {
      const token = getDriveAccessToken();
      if (!token) {
        setNeedsDriveAuth(true);
        return;
      }
      setPreviewTarget(file);
      setPreviewLoading(true);
      setPreviewError(null);
      setDocPreviewMode('text');
      setPreviewData((prev) => {
        revokePreviewUrls(prev);
        return null;
      });

      try {
        const result = await fetchChancelleryFilePreview(token, file);
        setPreviewData(result);
      } catch (err) {
        if (!handleAuthError(err)) {
          setPreviewError(
            err instanceof Error ? err.message : 'ფაილის წაკითხვა ვერ მოხერხდა',
          );
        }
      } finally {
        setPreviewLoading(false);
      }
    },
    [handleAuthError, revokePreviewUrls],
  );

  const handleCloseFilePreview = useCallback(() => {
    setPreviewTarget(null);
    setPreviewError(null);
    setPreviewLoading(false);
    setPreviewData((prev) => {
      revokePreviewUrls(prev);
      return null;
    });
  }, [revokePreviewUrls]);

  // Close full-screen file reader on Escape key
  useEffect(() => {
    if (!previewTarget) return;
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') handleCloseFilePreview();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [previewTarget, handleCloseFilePreview]);

  const handleSyncInventorySheet = async () => {
    if (!folders) return;
    const token = getDriveAccessToken();
    if (!token) {
      setNeedsDriveAuth(true);
      return;
    }
    setSyncingInventorySheet(true);
    try {
      const invEntries = entries.filter((e) => e.module === 'inventory');
      const res = await syncInventoryMasterSheet(token, folders.inventoryId, invEntries);
      const updatedFiles = await listChancelleryFiles(token, folders);
      setDriveFiles(updatedFiles);
      onSuccessRef.current(
        res.created
          ? 'ინვენტარიზაციის ერთიანი Google Sheet შეიქმნა Drive-ში'
          : 'ინვენტარიზაციის Google Sheet განახლდა',
      );
    } catch (err) {
      if (!handleAuthError(err)) {
        onErrorRef.current(
          err instanceof Error ? err.message : 'Google Sheet-ის სინქრონიზაცია ვერ მოხერხდა',
        );
      }
    } finally {
      setSyncingInventorySheet(false);
    }
  };

  const handleSyncFinanceSheet = async () => {
    if (!folders) return;
    const token = getDriveAccessToken();
    if (!token) {
      setNeedsDriveAuth(true);
      return;
    }
    setSyncingFinanceSheet(true);
    try {
      const finEntries = entries.filter((e) => e.module === 'finance');
      const res = await syncFinanceMasterSheet(token, folders.financeId, finEntries);
      const updatedFiles = await listChancelleryFiles(token, folders);
      setDriveFiles(updatedFiles);
      onSuccessRef.current(
        res.created
          ? 'ფინანსური ჟურნალის Google Sheet შეიქმნა Drive-ში'
          : 'ფინანსური ჟურნალის Google Sheet განახლდა',
      );
    } catch (err) {
      if (!handleAuthError(err)) {
        onErrorRef.current(
          err instanceof Error ? err.message : 'ფინანსური ცხრილის სინქრონიზაცია ვერ მოხერხდა',
        );
      }
    } finally {
      setSyncingFinanceSheet(false);
    }
  };

  const handleSyncPublicStudentsShowcase = async () => {
    if (students.length === 0) {
      onError('სინქრონიზაციისთვის მოსწავლეები ჯერ არ არის დამატებული.');
      return;
    }
    setSyncingPublicShowcase(true);
    try {
      const count = await syncAllPublicStudents(
        students.map((st) => ({
          id: st.id,
          displayName: st.studentName,
          photoUrl: st.photoUrl,
          isPublished: st.status === 'active' && (st.showInPublicShowcase ?? true),
        })),
      );
      onSuccess(`„ჩვენი მოსწავლეები“ (/about) განახლდა — სინქრონიზებულია ${count} ჩანაწერი`);
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'საჯარო გვერდზე სინქრონიზაცია ვერ მოხერხდა',
      );
    } finally {
      setSyncingPublicShowcase(false);
    }
  };

  const handleSyncStudentsSheet = async () => {
    if (!folders) return;
    const token = getDriveAccessToken();
    if (!token) {
      setNeedsDriveAuth(true);
      return;
    }
    setSyncingStudentsSheet(true);
    try {
      const res = await syncStudentsMasterSheet(token, folders.studentsId, students);
      const updatedFiles = await listChancelleryFiles(token, folders);
      setDriveFiles(updatedFiles);
      onSuccessRef.current(
        res.created
          ? 'მოსწავლეთა სიის Google Sheet შეიქმნა Drive-ში'
          : 'მოსწავლეთა სიის Google Sheet განახლდა',
      );
    } catch (err) {
      if (!handleAuthError(err)) {
        onErrorRef.current(
          err instanceof Error ? err.message : 'მოსწავლეთა ცხრილის სინქრონიზაცია ვერ მოხერხდა',
        );
      }
    } finally {
      setSyncingStudentsSheet(false);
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
        onErrorRef.current(err instanceof Error ? err.message : 'ჩამოტვირთვა ვერ მოხერხდა');
      }
    }
  };

  const handleExportCsv = () => {
    if (activeTab === 'files' || activeTab === 'templates') return;
    if (activeTab === 'students') {
      if (students.length === 0) {
        onError('ექსპორტისთვის მოსწავლეები არ მოიძებნა');
        return;
      }
      const esc = (v?: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const headers = [
        'მოსწავლე',
        'ასაკი',
        'დონე',
        'ჯგუფი',
        'სტატუსი',
        'მშობელი',
        'ტელეფონი',
        'ელფოსტა',
        'ჩარიცხვის თარიღი',
        'ზოგადი შენიშვნა',
        'მასწავლებლის ჩანაწერები',
      ];
      const lines = [
        headers.map(esc).join(','),
        ...students.map((st) =>
          [
            st.studentName,
            st.age,
            GEORGIAN_LEVEL_LABELS[st.georgianLevel] || st.georgianLevel,
            st.groupName || '',
            STUDENT_STATUS_LABELS[st.status].label,
            st.parentName,
            st.phone,
            st.email,
            st.enrolledDate,
            st.generalNotes || '',
            (st.teacherNotes || []).map((n) => `[${n.date}] ${n.text}`).join(' | '),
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
      a.download = `chancellery-students-${todayIso()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }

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
      'ფინანსური ტიპი',
      'თანხა',
      'ვალუტა',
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
          r.financeType || '',
          r.amount ?? '',
          r.currency || '',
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

  const moduleCounts = useMemo<Record<ChancelleryTab, number>>(
    () => ({
      documents: entries.filter((e) => e.module === 'documents').length,
      correspondence: entries.filter((e) => e.module === 'correspondence').length,
      inventory: entries.filter((e) => e.module === 'inventory').length,
      finance: entries.filter((e) => e.module === 'finance').length,
      students: students.length,
      notes: entries.filter((e) => e.module === 'notes').length,
      templates: 3,
      files: driveFiles.length,
    }),
    [entries, students, driveFiles],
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

  const financeMetrics = useMemo(() => {
    const items = entries.filter((e) => e.module === 'finance');
    let incomeEur = 0;
    let expenseEur = 0;
    let nonEurCount = 0;
    for (const item of items) {
      const amt = Math.max(0, Number(item.amount || 0));
      if (item.currency && item.currency !== 'EUR') {
        nonEurCount++;
        continue;
      }
      if (item.financeType === 'expense') expenseEur += amt;
      else incomeEur += amt;
    }
    return {
      incomeEur,
      expenseEur,
      balanceEur: incomeEur - expenseEur,
      totalRecords: items.length,
      nonEurCount,
    };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    if (activeTab === 'files' || activeTab === 'students' || activeTab === 'templates') return [];
    const q = searchQuery.trim().toLowerCase();
    return entries
      .filter((entry) => entry.module === activeTab)
      .filter((entry) => {
        if (activeTab === 'correspondence' && correspondenceFilter !== 'all') {
          return entry.direction === correspondenceFilter;
        }
        if (activeTab === 'finance' && financeFilter !== 'all') {
          return (entry.financeType || 'income') === financeFilter;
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
  }, [activeTab, entries, correspondenceFilter, financeFilter, searchQuery]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((st) => (studentStatusFilter === 'all' ? true : st.status === studentStatusFilter))
      .filter((st) => {
        if (!q) return true;
        return [st.studentName, st.parentName, st.groupName, st.phone, st.email, st.generalNotes]
          .filter(Boolean)
          .some((f) => String(f).toLowerCase().includes(q));
      })
      .sort((a, b) => a.studentName.localeCompare(b.studentName, 'ka'));
  }, [students, studentStatusFilter, searchQuery]);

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
    if (file.parents.includes(folders.financeId)) return 'ფინანსები';
    if (file.parents.includes(folders.studentsId)) return 'მოსწავლეები';
    if (file.parents.includes(folders.portalId)) return 'მოსწავლის პორტალი';
    return 'მთავარი საქაღალდე';
  };

  const quotaPercent = useMemo(() => {
    if (!quota?.limitBytes || !quota?.usageBytes || quota.limitBytes <= 0) return null;
    return Math.min(100, Math.round((quota.usageBytes / quota.limitBytes) * 100));
  }, [quota]);

  const masterInventorySheet = useMemo(() => {
    if (!folders) return null;
    return (
      driveFiles.find(
        (f) =>
          f.mimeType === 'application/vnd.google-apps.spreadsheet' &&
          f.parents?.includes(folders.inventoryId) &&
          f.name.includes('ინვენტარიზაცია'),
      ) || null
    );
  }, [driveFiles, folders]);

  const masterFinanceSheet = useMemo(() => {
    if (!folders) return null;
    return (
      driveFiles.find(
        (f) =>
          f.mimeType === 'application/vnd.google-apps.spreadsheet' &&
          f.parents?.includes(folders.financeId) &&
          f.name.includes('ფინანსური ჟურნალი'),
      ) || null
    );
  }, [driveFiles, folders]);

  const masterStudentsSheet = useMemo(() => {
    if (!folders) return null;
    return (
      driveFiles.find(
        (f) =>
          f.mimeType === 'application/vnd.google-apps.spreadsheet' &&
          f.parents?.includes(folders.studentsId) &&
          f.name.includes('მოსწავლეთა სია'),
      ) || null
    );
  }, [driveFiles, folders]);

  return (
    <div className="space-y-4">
      {/* Compact Narrow Collapsible Info Strip */}
      <div className="bg-white border border-[#E5DDD0] rounded-xl shadow-xs overflow-hidden">
        <div className="px-3.5 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setInfoBannerExpanded((prev) => !prev)}
            aria-expanded={infoBannerExpanded}
            className="flex-1 min-w-0 flex items-center gap-2.5 text-left group cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-[#8B1E24]/10 text-[#8B1E24] flex items-center justify-center shrink-0">
              <HardDrive className="w-3.5 h-3.5" />
            </span>

            <div className="min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span className="font-display text-sm sm:text-base font-semibold text-[#1C1917] truncate">
                {c.title}
              </span>
              {!needsDriveAuth && (quota?.userEmail || driveUser?.email) && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#57534E] truncate">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="truncate max-w-[180px] sm:max-w-none">
                    {quota?.userEmail || driveUser?.email}
                  </span>
                </span>
              )}
              {!needsDriveAuth && quota && (
                <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] text-[#57534E] bg-[#FBF9F5] border border-[#E5DDD0] px-2 py-0.5 rounded-md tabular-nums">
                  <span>
                    {formatBytes(quota.usageBytes)} / {formatBytes(quota.limitBytes)}
                  </span>
                </span>
              )}
              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#8B1E24] group-hover:underline">
                <span>{infoBannerExpanded ? 'დამალვა' : 'ინფო'}</span>
                {infoBannerExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </span>
            </div>
          </button>

          {!needsDriveAuth && (
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {folders?.rootWebViewLink && (
                <a
                  href={folders.rootWebViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917] transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#8B1E24]" />
                  <span className="hidden sm:inline">{c.openInDrive}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => void refreshWorkspace()}
                disabled={loadingWorkspace}
                title={c.refreshBtn}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917] transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingWorkspace ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{c.refreshBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDisconnectDrive()}
                title={c.disconnectBtn}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-white hover:bg-red-50 border border-[#E5DDD0] hover:border-red-200 text-xs font-medium text-[#57534E] hover:text-[#8B1E24] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{c.disconnectBtn}</span>
              </button>
            </div>
          )}
        </div>

        {/* Expanded Details Panel (on strip click) */}
        {infoBannerExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[#E5DDD0] bg-[#FBF9F5]/60 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#8B1E24]/10 text-[#8B1E24] text-[11px] font-semibold">
                <HardDrive className="w-3 h-3" />
                {c.badge}
              </span>
              {!needsDriveAuth && quota && (
                <div className="flex items-center gap-2.5 text-xs text-[#57534E] tabular-nums">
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

            <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">{c.subtitle}</p>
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
              <span>04. ჩანაწერები და ოქმები</span>
            </div>
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#8B1E24] shrink-0" />
              <span>05. ფინანსური ჟურნალი და ქვითრები</span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#8B1E24] shrink-0" />
              <span>06. მოსწავლეები და მასწავლებლის ჩანაწერები</span>
            </div>
          </div>

          {adminEmail && (
            <div className="text-left bg-[#FBF9F5] border border-[#E5DDD0] rounded-xl px-4 py-3 text-[11px] sm:text-xs text-[#57534E] leading-relaxed">
              <span className="font-semibold text-[#1C1917]">
                ავტორიზებული ადმინისტრატორი ({adminEmail}):
              </span>{' '}
              მმართველი პანელის შესვლა იყენებს Firebase-ს, ხოლო Google Drive-ზე ფაილებთან წვდომის დროებითი ტოკენი უსაფრთხოების მიზნით ბრაუზერში არ ინახება. გვერდის განახლებისას ერთი დაჭერით ხდება Drive სესიის განახლება იმავე ანგარიშით.
            </div>
          )}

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
                  key: 'finance' as ChancelleryTab,
                  label: c.tabFinance,
                  icon: Wallet,
                  count: moduleCounts.finance,
                },
                {
                  key: 'students' as ChancelleryTab,
                  label: c.tabStudents,
                  icon: Users,
                  count: moduleCounts.students,
                },
                {
                  key: 'notes' as ChancelleryTab,
                  label: c.tabNotes,
                  icon: StickyNote,
                  count: moduleCounts.notes,
                },
                {
                  key: 'templates' as ChancelleryTab,
                  label: c.tabTemplates,
                  icon: FilePlus2,
                  count: moduleCounts.templates,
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

          {/* Inventory Summary KPIs & Unified Google Sheet Bar */}
          {activeTab === 'inventory' && (
            <div className="space-y-3">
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

              <div className="bg-white border border-[#E5DDD0] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1C1917]">
                      ერთიანი ინვენტარიზაციის Google Sheet
                    </p>
                    <p className="text-[11px] text-[#57534E] truncate">
                      {masterInventorySheet
                        ? `შენახულია საქაღალდეში „03. ინვენტარიზაცია“ · წაიკითხეთ აქვე ან გახსენით Drive-ში`
                        : `გადაიტანეთ მთელი ინვენტარი ერთ Google Sheet ცხრილში თქვენს Drive-ში (Firestore-ს არ ტვირთავს)`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {masterInventorySheet && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleOpenFilePreview(masterInventorySheet)}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#8B1E24]" />
                        <span>ცხრილის წაკითხვა</span>
                      </button>
                      {masterInventorySheet.webViewLink && (
                        <a
                          href={masterInventorySheet.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917]"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-emerald-700" />
                          <span>რედაქტირება Drive-ში</span>
                        </a>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    disabled={syncingInventorySheet}
                    onClick={() => void handleSyncInventorySheet()}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {syncingInventorySheet ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {masterInventorySheet ? 'განახლება Google Sheet-ში' : 'Google Sheet-ის შექმნა'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Finance Summary KPIs & Unified Google Sheet Bar */}
          {activeTab === 'finance' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
                  <p className="text-[11px] font-medium text-[#57534E]">სულ შემოსავალი (EUR)</p>
                  <p className="font-display text-2xl font-semibold text-emerald-700 tabular-nums mt-1">
                    +€{financeMetrics.incomeEur.toFixed(2)}
                  </p>
                </div>
                <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
                  <p className="text-[11px] font-medium text-[#57534E]">სულ ხარჯი (EUR)</p>
                  <p className="font-display text-2xl font-semibold text-[#8B1E24] tabular-nums mt-1">
                    -€{financeMetrics.expenseEur.toFixed(2)}
                  </p>
                </div>
                <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
                  <p className="text-[11px] font-medium text-[#57534E]">
                    მიმდინარე ბალანსი {financeMetrics.nonEurCount > 0 ? '(EUR)' : ''}
                  </p>
                  <p
                    className={`font-display text-2xl font-semibold tabular-nums mt-1 ${
                      financeMetrics.balanceEur >= 0 ? 'text-[#1C1917]' : 'text-[#8B1E24]'
                    }`}
                  >
                    €{financeMetrics.balanceEur.toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E5DDD0] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1C1917]">
                      ფინანსური ჟურნალის ერთიანი Google Sheet (ქვითრების ბმულებით)
                    </p>
                    <p className="text-[11px] text-[#57534E] truncate">
                      {masterFinanceSheet
                        ? 'შენახულია საქაღალდეში „05. ფინანსური ჟურნალი“ · თითოეული ქვითარი ატვირთულია Drive-ში'
                        : 'გადაიტანეთ შემოსავლები, ხარჯები და ქვითრების ბმულები ერთ Google Sheet ცხრილში'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {masterFinanceSheet && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleOpenFilePreview(masterFinanceSheet)}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#8B1E24]" />
                        <span>ცხრილის წაკითხვა</span>
                      </button>
                      {masterFinanceSheet.webViewLink && (
                        <a
                          href={masterFinanceSheet.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917]"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-emerald-700" />
                          <span>რედაქტირება Drive-ში</span>
                        </a>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    disabled={syncingFinanceSheet}
                    onClick={() => void handleSyncFinanceSheet()}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {syncingFinanceSheet ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {masterFinanceSheet ? 'განახლება Google Sheet-ში' : 'Google Sheet-ის შექმნა'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'files' ? (
            /* TAB: Google Drive Files Explorer */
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
                        setStandaloneTargetModule(
                          e.target.value as ChancelleryModule | 'students' | 'portal',
                        )
                      }
                      className="min-h-[40px] px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    >
                      <option value="documents">01. შიდა დოკუმენტები</option>
                      <option value="correspondence">02. წერილები</option>
                      <option value="inventory">03. ინვენტარიზაცია</option>
                      <option value="notes">04. ჩანაწერები</option>
                      <option value="finance">05. ფინანსური ჟურნალი</option>
                      <option value="students">06. მოსწავლეები</option>
                      <option value="portal">07. მოსწავლის პორტალი</option>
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
                      { key: 'finance', label: 'ფინანსები' },
                      { key: 'students', label: 'მოსწავლეები' },
                      { key: 'portal', label: 'პორტალი' },
                      { key: 'notes', label: 'ჩანაწერები' },
                    ] as Array<{
                      key: 'all' | ChancelleryModule | 'students' | 'portal';
                      label: string;
                    }>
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
                      className="bg-white border border-[#E5DDD0] rounded-xl p-4 flex items-center justify-between gap-3 hover:border-[#D6CCB9] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => void handleOpenFilePreview(file)}
                        className="min-w-0 space-y-1 text-left flex-1 cursor-pointer group"
                      >
                        <p className="text-sm font-semibold text-[#1C1917] group-hover:text-[#8B1E24] truncate transition-colors">
                          {file.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#57534E] tabular-nums">
                          <span className="px-2 py-0.5 rounded bg-[#F3EDE2] text-[#1C1917] font-medium">
                            {getFolderLabelForFile(file)}
                          </span>
                          <span>{formatBytes(file.size)}</span>
                          {file.modifiedTime && (
                            <span>{file.modifiedTime.slice(0, 10)}</span>
                          )}
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          title="აქვე წაკითხვა"
                          onClick={() => void handleOpenFilePreview(file)}
                          className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#8B1E24] text-xs font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">წაკითხვა</span>
                        </button>
                        {file.webViewLink && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="რედაქტირება / გახსნა Google Drive-ში"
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
          ) : activeTab === 'students' ? (
            /* TAB: Students Registry & Dated Teacher Notes */
            <div className="space-y-4">
              {/* Top Bar: Import from Registrations + Master Google Sheet */}
              <div className="bg-white border border-[#E5DDD0] rounded-xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#8B1E24]/10 text-[#8B1E24] flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-[#1C1917]">
                      მოსწავლეთა კანცელარიის რეესტრი და მასწავლებლის ჩანაწერები
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      დადასტურებული (ჩარიცხული) გადმოსატანი განაცხადი: {unimportedRegistrations.length}{' '}
                      {pendingUnconfirmedCount > 0
                        ? `· დასადასტურებელი განაცხადები (/mmartveli): ${pendingUnconfirmedCount}`
                        : ''}{' '}
                      · სულ კანცელარიაში: {students.length}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={importingRegistrations || unimportedRegistrations.length === 0}
                    onClick={() => void handleImportRegistrations()}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917] cursor-pointer disabled:opacity-55"
                  >
                    {importingRegistrations ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5 text-[#8B1E24]" />
                    )}
                    <span>
                      ჩარიცხული მოსწავლეების გადმოტანა
                      {unimportedRegistrations.length > 0
                        ? ` (+${unimportedRegistrations.length})`
                        : ''}
                    </span>
                  </button>

                  {masterStudentsSheet && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleOpenFilePreview(masterStudentsSheet)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#FBF9F5] hover:bg-[#F3EDE2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#8B1E24]" />
                        <span>ცხრილის წაკითხვა</span>
                      </button>
                      {masterStudentsSheet.webViewLink && (
                        <a
                          href={masterStudentsSheet.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917]"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Drive-ში</span>
                        </a>
                      )}
                    </>
                  )}

                  <button
                    type="button"
                    disabled={syncingPublicShowcase || students.length === 0}
                    onClick={() => void handleSyncPublicStudentsShowcase()}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917] cursor-pointer disabled:opacity-55"
                    title="მოსწავლეების ფოტოებისა და სახელების გამოქვეყნება /about გვერდზე"
                  >
                    {syncingPublicShowcase ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8B1E24]" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5 text-[#8B1E24]" />
                    )}
                    <span>საჯარო სიის სინქრონიზაცია</span>
                  </button>

                  <button
                    type="button"
                    disabled={syncingStudentsSheet}
                    onClick={() => void handleSyncStudentsSheet()}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {syncingStudentsSheet ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {masterStudentsSheet ? 'განახლება Google Sheet-ში' : 'Google Sheet-ის შექმნა'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Student Form */}
                <form
                  onSubmit={(e) => void handleSubmitStudent(e)}
                  className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-xl p-5 space-y-4 h-fit"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-base font-semibold text-[#1C1917] flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-[#8B1E24]" />
                      <span>
                        {editingStudentId
                          ? 'მოსწავლის პროფილის რედაქტირება'
                          : 'ახალი მოსწავლის დამატება'}
                      </span>
                    </h4>
                    {editingStudentId && (
                      <button
                        type="button"
                        onClick={resetStudentForm}
                        className="text-xs text-[#8B1E24] hover:underline cursor-pointer"
                      >
                        {c.cancelBtn}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-[#57534E] mb-1">
                        მოსწავლის სახელი და გვარი *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        placeholder="მაგ: გიორგი ბერიძე"
                        value={studentFormName}
                        onChange={(e) => setStudentFormName(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#57534E] mb-1">ასაკი</label>
                      <input
                        type="number"
                        min={3}
                        max={25}
                        value={studentFormAge}
                        onChange={(e) => setStudentFormAge(e.target.value)}
                        className="w-full px-3 py-2 text-xs tabular-nums bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-[#57534E] mb-1">ქართულის დონე</label>
                      <select
                        value={studentFormLevel}
                        onChange={(e) =>
                          setStudentFormLevel(
                            e.target.value as 'beginner' | 'intermediate' | 'fluent',
                          )
                        }
                        className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      >
                        <option value="beginner">დამწყები</option>
                        <option value="intermediate">საშუალო</option>
                        <option value="fluent">თავისუფალი</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#57534E] mb-1">
                        ჯგუფი / კლასი
                      </label>
                      <div className="flex flex-wrap gap-1 mb-1">
                        {STUDENT_GROUPS_PRESET.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setStudentFormGroup(preset)}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                              studentFormGroup === preset
                                ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                                : 'bg-[#FBF9F5] text-[#57534E] border-[#E5DDD0]'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        maxLength={60}
                        placeholder="მაგ: ჯგუფი 1 ან ჯგუფი 2"
                        value={studentFormGroup}
                        onChange={(e) => setStudentFormGroup(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-[#57534E] mb-1">
                        მშობელი / მეურვე *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        placeholder="სახელი და გვარი"
                        value={studentFormParent}
                        onChange={(e) => setStudentFormParent(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#57534E] mb-1">ტელეფონი</label>
                      <input
                        type="text"
                        maxLength={40}
                        placeholder="+34 ..."
                        value={studentFormPhone}
                        onChange={(e) => setStudentFormPhone(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-1">
                      <label className="block text-[11px] text-[#57534E] mb-1">სტატუსი</label>
                      <select
                        value={studentFormStatus}
                        onChange={(e) =>
                          setStudentFormStatus(e.target.value as ChancelleryStudentStatus)
                        }
                        className="w-full px-2.5 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      >
                        <option value="active">აქტიური</option>
                        <option value="paused">შეჩერებული</option>
                        <option value="graduated">კურსდამთავრებული</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#57534E] mb-1">ჩარიცხვა</label>
                      <input
                        type="date"
                        value={studentFormDate}
                        onChange={(e) => setStudentFormDate(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#57534E] mb-1">ელფოსტა</label>
                      <input
                        type="email"
                        maxLength={120}
                        value={studentFormEmail}
                        onChange={(e) => setStudentFormEmail(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />
                    </div>
                  </div>

                  <ImageUploadField
                    lang={lang}
                    label="მოსწავლის ფოტო (ImgBB · აისახება პორტალზე და /about გვერდზე)"
                    value={studentFormPhotoUrl}
                    onChange={setStudentFormPhotoUrl}
                    onUploadSuccess={onSuccess}
                    onUploadError={onError}
                  />

                  <label className="flex items-center gap-2 min-h-[36px] text-xs text-[#1C1917] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={studentFormShowInShowcase}
                      onChange={(e) => setStudentFormShowInShowcase(e.target.checked)}
                      className="w-4 h-4 rounded border-[#D6CCB9] text-[#8B1E24]"
                    />
                    <span>გამოჩნდეს „ჩვენი მოსწავლეები“ (/about) საჯარო სიაში</span>
                  </label>

                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">
                      ზოგადი ინფორმაცია (სამედიცინო / საკონტაქტო შენიშვნა)
                    </label>
                    <textarea
                      rows={2}
                      maxLength={800}
                      placeholder="მაგ: ალერგია, დროის შეზღუდვა ან დამატებითი ინფო..."
                      value={studentFormNotes}
                      onChange={(e) => setStudentFormNotes(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />
                  </div>

                  <div className="bg-[#FBF9F5] border border-[#E5DDD0] rounded-xl p-3 space-y-2">
                    <span className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-[#8B1E24]" />
                      <span>მოსწავლის დოკუმენტი / თანხმობა (Drive)</span>
                    </span>
                    <input
                      ref={studentFileInputRef}
                      type="file"
                      className="block w-full text-xs text-[#57534E] file:mr-3 file:py-1 file:px-2.5 file:rounded-md file:border file:border-[#E5DDD0] file:text-xs file:font-semibold file:bg-white file:text-[#1C1917] cursor-pointer"
                      onChange={(e) => setStudentFileToUpload(e.target.files?.[0] || null)}
                    />
                    {!studentFileToUpload && studentExistingAttachment && (
                      <div className="flex items-center justify-between text-[11px] text-[#1C1917] bg-white border border-[#E5DDD0] rounded-lg px-2.5 py-1.5">
                        <span className="truncate">მიბმულია: {studentExistingAttachment.name}</span>
                        <button
                          type="button"
                          onClick={() => setStudentExistingAttachment(undefined)}
                          className="text-[#8B1E24] hover:underline ml-2 shrink-0 cursor-pointer"
                        >
                          მოხსნა
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submittingStudent}
                    className="w-full min-h-[44px] py-2.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {submittingStudent && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{editingStudentId ? c.updateBtn : 'მოსწავლის შენახვა Drive-ში'}</span>
                  </button>
                </form>

                {/* Right Student List + Detailed Teacher Notes */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="ძებნა მოსწავლის, მშობლის, ჯგუფის ან ტელეფონის მიხედვით..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="inline-flex bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg p-0.5">
                        {(
                          [
                            { key: 'all', label: 'ყველა' },
                            { key: 'active', label: 'აქტიური' },
                            { key: 'paused', label: 'შეჩერ.' },
                            { key: 'graduated', label: 'დამთ.' },
                          ] as const
                        ).map((stFilter) => (
                          <button
                            key={stFilter.key}
                            type="button"
                            onClick={() => setStudentStatusFilter(stFilter.key)}
                            className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                              studentStatusFilter === stFilter.key
                                ? 'bg-white text-[#8B1E24] shadow-xs'
                                : 'text-[#57534E]'
                            }`}
                          >
                            {stFilter.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={handleExportCsv}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] text-[11px] font-semibold text-[#1C1917] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#8B1E24]" />
                        <span>CSV</span>
                      </button>
                    </div>
                  </div>

                  {filteredStudents.length === 0 ? (
                    <div className="bg-white border border-[#E5DDD0] rounded-xl p-8 text-center text-xs text-[#57534E]">
                      მოსწავლეები ჯერ არ არის დამატებული. დაამატეთ ხელით ან გადმოიტანეთ საიტის რეგისტრაციებიდან.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredStudents.map((st) => {
                        const statusInfo = STUDENT_STATUS_LABELS[st.status];
                        const notesList = (st.teacherNotes || [])
                          .slice()
                          .sort((a, b) => b.date.localeCompare(a.date));
                        const isNotesOpen = expandedNotesStudentId === st.id;

                        return (
                          <div
                            key={st.id}
                            className="bg-white border border-[#E5DDD0] rounded-xl p-4 space-y-3 hover:border-[#D6CCB9] transition-colors"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                              <div className="flex items-start gap-3 min-w-0">
                                {st.photoUrl && (
                                  <img
                                    src={st.photoUrl}
                                    alt={st.studentName}
                                    referrerPolicy="no-referrer"
                                    className="w-12 h-12 rounded-xl object-cover border border-[#E5DDD0] shrink-0 mt-0.5"
                                  />
                                )}
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className={`px-2 py-0.5 rounded border font-medium ${statusInfo.cls}`}>
                                      {statusInfo.label}
                                    </span>
                                    <span className="px-2 py-0.5 rounded bg-[#F3EDE2] text-[#1C1917] font-medium">
                                      {st.age} წ. · {GEORGIAN_LEVEL_LABELS[st.georgianLevel]}
                                    </span>
                                    {st.groupName && (
                                      <span className="px-2 py-0.5 rounded bg-[#FBF3E0] text-[#8B1E24] font-semibold">
                                        {st.groupName}
                                      </span>
                                    )}
                                    {st.portalUsername && (
                                      <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono">
                                        @{st.portalUsername}
                                      </span>
                                    )}
                                  </div>

                                  <h5 className="text-sm sm:text-base font-semibold text-[#1C1917]">
                                    {st.studentName}
                                  </h5>

                                  <p className="text-xs text-[#57534E] flex flex-wrap gap-x-3 gap-y-0.5">
                                    <span>
                                      მშობელი:{' '}
                                      <strong className="font-medium text-[#1C1917]">{st.parentName}</strong>
                                    </span>
                                    {st.phone && <span>ტელ: {st.phone}</span>}
                                    {st.email && <span>{st.email}</span>}
                                    {st.enrolledDate && <span>ჩარიცხვა: {st.enrolledDate}</span>}
                                  </p>

                                  {st.generalNotes && (
                                    <p className="text-xs text-[#57534E] bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg px-2.5 py-1.5">
                                      {st.generalNotes}
                                    </p>
                                  )}

                                  {st.attachment && (
                                    <div className="pt-1 flex flex-wrap items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleOpenFilePreview({
                                            id: st.attachment!.fileId,
                                            name: st.attachment!.name,
                                            mimeType: st.attachment!.mimeType,
                                            webViewLink: st.attachment!.webViewLink,
                                            size: st.attachment!.sizeBytes,
                                          })
                                        }
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#F3EDE2] border border-[#E5DDD0] hover:border-[#8B1E24] text-[11px] font-semibold text-[#8B1E24] cursor-pointer"
                                      >
                                        <Eye className="w-3 h-3" />
                                        <span>{st.attachment.name} · წაკითხვა</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setPortalModalStudent(st)}
                                  className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-[#D6CCB9] bg-white hover:border-[#8B1E24] text-xs font-semibold text-[#8B1E24] cursor-pointer"
                                  title="მოსწავლის პორტალის შესაყვანი სახელი და პაროლი"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>{st.portalAccountId ? 'პაროლი' : 'პორტალის წვდომა'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedNotesStudentId(isNotesOpen ? null : st.id)
                                  }
                                  className={`inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                                    isNotesOpen
                                      ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                                      : 'bg-[#FBF9F5] text-[#1C1917] border-[#E5DDD0] hover:bg-[#F3EDE2]'
                                  }`}
                                >
                                  <MessageSquarePlus className="w-3.5 h-3.5" />
                                  <span>ჩანაწერები ({notesList.length})</span>
                                </button>
                                <button
                                  type="button"
                                  aria-label="რედაქტირება"
                                  onClick={() => handleEditStudent(st)}
                                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-[#F3EDE2] cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="წაშლა"
                                  onClick={() => handleRequestDeleteStudent(st)}
                                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {/* Latest note preview when collapsed */}
                            {!isNotesOpen && notesList.length > 0 && (
                              <div className="pt-2 border-t border-[#E5DDD0] text-xs text-[#57534E] flex items-center justify-between gap-2">
                                <span className="truncate">
                                  <strong className="font-mono text-[#1C1917]">
                                    [{notesList[0].date}]
                                  </strong>{' '}
                                  {notesList[0].text}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setExpandedNotesStudentId(st.id)}
                                  className="text-[11px] font-semibold text-[#8B1E24] hover:underline shrink-0 cursor-pointer"
                                >
                                  ყველა ({notesList.length})
                                </button>
                              </div>
                            )}

                            {/* Expanded Teacher Notes Timeline + Add Form */}
                            {isNotesOpen && (
                              <div className="pt-3 border-t border-[#E5DDD0] bg-[#FBF9F5] -mx-4 -mb-4 p-4 rounded-b-xl space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                  <div className="sm:col-span-4">
                                    <label className="block text-[10px] text-[#57534E] mb-0.5">
                                      ჩანაწერის თარიღი
                                    </label>
                                    <input
                                      type="date"
                                      value={noteDateByStudent[st.id] || todayIso()}
                                      onChange={(e) =>
                                        setNoteDateByStudent((prev) => ({
                                          ...prev,
                                          [st.id]: e.target.value,
                                        }))
                                      }
                                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5DDD0] rounded-lg"
                                    />
                                  </div>
                                  <div className="sm:col-span-4">
                                    <label className="block text-[10px] text-[#57534E] mb-0.5">
                                      მასწავლებელი / ავტორი
                                    </label>
                                    <input
                                      type="text"
                                      maxLength={80}
                                      placeholder="მაგ: ნინო მასწავლებელი"
                                      value={noteAuthorByStudent[st.id] ?? 'მასწავლებელი'}
                                      onChange={(e) =>
                                        setNoteAuthorByStudent((prev) => ({
                                          ...prev,
                                          [st.id]: e.target.value,
                                        }))
                                      }
                                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5DDD0] rounded-lg"
                                    />
                                  </div>
                                  <div className="sm:col-span-4 flex items-end">
                                    <button
                                      type="button"
                                      disabled={savingTeacherNoteId === st.id}
                                      onClick={() => void handleAddTeacherNote(st.id)}
                                      className="w-full min-h-[34px] px-3 py-1.5 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
                                    >
                                      {savingTeacherNoteId === st.id && (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      )}
                                      <span>ჩანაწერის დამატება</span>
                                    </button>
                                  </div>
                                  <div className="sm:col-span-12">
                                    <textarea
                                      rows={2}
                                      maxLength={1000}
                                      placeholder="დაწერეთ პროგრესი, დასწრება, შეფასება ან რეკომენდაცია კონკრეტულ თარიღზე..."
                                      value={noteTextByStudent[st.id] || ''}
                                      onChange={(e) =>
                                        setNoteTextByStudent((prev) => ({
                                          ...prev,
                                          [st.id]: e.target.value,
                                        }))
                                      }
                                      className="w-full px-3 py-2 text-xs bg-white border border-[#E5DDD0] rounded-lg"
                                    />
                                  </div>
                                </div>

                                {notesList.length === 0 ? (
                                  <p className="text-[11px] text-[#57534E]">
                                    ამ მოსწავლეზე მასწავლებლის ჩანაწერები ჯერ არ არის.
                                  </p>
                                ) : (
                                  <div className="space-y-2">
                                    {notesList.map((note) => (
                                      <div
                                        key={note.id}
                                        className="bg-white border border-[#E5DDD0] rounded-lg px-3 py-2 flex items-start justify-between gap-2"
                                      >
                                        <div className="min-w-0 space-y-0.5">
                                          <div className="flex items-center gap-2 text-[11px] text-[#57534E]">
                                            <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#8B1E24]">
                                              <Calendar className="w-3 h-3" />
                                              {note.date}
                                            </span>
                                            <span>·</span>
                                            <span className="font-medium text-[#1C1917]">
                                              {note.author}
                                            </span>
                                          </div>
                                          <p className="text-xs text-[#1C1917] leading-relaxed whitespace-pre-line">
                                            {note.text}
                                          </p>
                                        </div>
                                        <button
                                          type="button"
                                          aria-label="ჩანაწერის წაშლა"
                                          onClick={() => handleDeleteTeacherNote(st, note.id)}
                                          className="w-7 h-7 rounded flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-red-50 shrink-0 cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : activeTab === 'templates' ? (
            /* TAB: 1-Click Prefilled Google Doc Templates */
            <div className="space-y-5">
              {/* Optional Prefill Data Box */}
              <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-base font-semibold text-[#1C1917]">
                      დოკუმენტების შაბლონების ავტომატური შექმნა Google Docs-ში
                    </h4>
                    <p className="text-xs text-[#57534E]">
                      შეავსეთ სასურველი ველები (ან აირჩიეთ მოსწავლე სიიდან) და ერთი დაჭერით შექმენით სკოლის ბლანკით გამზადებული Google Doc ფაილი საქაღალდეში „01. შიდა სამუშაო დოკუმენტები“.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">
                      მოსწავლის არჩევა სიიდან (არასავალდებულო)
                    </label>
                    <select
                      value={tplSelectedStudentId}
                      onChange={(e) => {
                        const sid = e.target.value;
                        setTplSelectedStudentId(sid);
                        const found = students.find((s) => s.id === sid);
                        if (found) {
                          setTplStudentName(found.studentName);
                          setTplParentName(found.parentName);
                          setTplGroupName(found.groupName || '');
                          if (found.phone) setTplEmergencyPhone(found.phone);
                        }
                      }}
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    >
                      <option value="">— ხელით შევსება —</option>
                      {students.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.studentName} ({st.parentName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">მოსწავლის სახელი</label>
                    <input
                      type="text"
                      placeholder="სახელი და გვარი"
                      value={tplStudentName}
                      onChange={(e) => setTplStudentName(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">მშობლის სახელი</label>
                    <input
                      type="text"
                      placeholder="სახელი და გვარი"
                      value={tplParentName}
                      onChange={(e) => setTplParentName(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">თარიღი</label>
                    <input
                      type="date"
                      value={tplDate}
                      onChange={(e) => setTplDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">ჯგუფი / მიმართულება</label>
                    <input
                      type="text"
                      placeholder="ქართული ენის ჯგუფი"
                      value={tplGroupName}
                      onChange={(e) => setTplGroupName(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">
                      ექსკურსია / ღონისძიება
                    </label>
                    <input
                      type="text"
                      value={tplEventTitle}
                      onChange={(e) => setTplEventTitle(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">ადგილი</label>
                    <input
                      type="text"
                      value={tplLocation}
                      onChange={(e) => setTplLocation(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">
                      საგანგებო ტელეფონი
                    </label>
                    <input
                      type="text"
                      value={tplEmergencyPhone}
                      onChange={(e) => setTplEmergencyPhone(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">
                      საბჭოს დამსწრეები (ოქმისთვის)
                    </label>
                    <input
                      type="text"
                      value={tplAttendees}
                      onChange={(e) => setTplAttendees(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">
                      დღის წესრიგი (ოქმისთვის)
                    </label>
                    <input
                      type="text"
                      value={tplAgenda}
                      onChange={(e) => setTplAgenda(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {lastCreatedTemplateDoc && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#1C1917] truncate">
                        შეიქმნა: {lastCreatedTemplateDoc.name}
                      </p>
                      <p className="text-[11px] text-[#57534E]">
                        შენახულია Google Drive-ში (01. შიდა სამუშაო დოკუმენტები)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void handleOpenFilePreview({
                          id: lastCreatedTemplateDoc.fileId,
                          name: lastCreatedTemplateDoc.name,
                          mimeType: lastCreatedTemplateDoc.mimeType,
                          webViewLink: lastCreatedTemplateDoc.webViewLink,
                        })
                      }
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs font-semibold text-[#1C1917] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#8B1E24]" />
                      <span>წაკითხვა სრულ გვერდზე</span>
                    </button>
                    {lastCreatedTemplateDoc.webViewLink && (
                      <a
                        href={lastCreatedTemplateDoc.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#8B1E24] text-white text-xs font-semibold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>რედაქტირება Google Docs-ში</span>
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* 3 Ready-Made Template Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(
                  [
                    {
                      type: 'enrollment_certificate' as ChancelleryTemplateType,
                      title: 'ცნობა სკოლაში სწავლის შესახებ',
                      desc: 'ოფიციალური ცნობა სკოლის ბლანკით მოსწავლის სწავლისა და ჯგუფის დადასტურებისთვის.',
                      icon: FileText,
                    },
                    {
                      type: 'excursion_consent' as ChancelleryTemplateType,
                      title: 'მშობლის თანხმობის ფორმა',
                      desc: 'ექსკურსიის ან ღონისძიების თანხმობის ბლანკი საგანგებო კონტაქტისა და სამედიცინო შენიშვნების ცხრილით.',
                      icon: CheckCircle2,
                    },
                    {
                      type: 'council_minutes' as ChancelleryTemplateType,
                      title: 'პედაგოგიური საბჭოს ოქმი',
                      desc: 'სხდომის ოქმის გამზადებული სტრუქტურა: დამსწრეები, დღის წესრიგი, მსჯელობა და ხელმოწერები.',
                      icon: StickyNote,
                    },
                  ] as const
                ).map((tpl) => {
                  const Icon = tpl.icon;
                  const isBusy = creatingTemplate === tpl.type;
                  return (
                    <div
                      key={tpl.type}
                      className="bg-white border border-[#E5DDD0] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#8B1E24]/50 transition-colors"
                    >
                      <div className="space-y-2.5">
                        <div className="w-10 h-10 rounded-xl bg-[#F3EDE2] text-[#8B1E24] flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <h5 className="font-display text-base font-semibold text-[#1C1917]">
                          {tpl.title}
                        </h5>
                        <p className="text-xs text-[#57534E] leading-relaxed">{tpl.desc}</p>
                      </div>

                      <button
                        type="button"
                        disabled={creatingTemplate !== null}
                        onClick={() => void handleGenerateTemplate(tpl.type)}
                        className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                      >
                        {isBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <FilePlus2 className="w-4 h-4" />
                        )}
                        <span>{isBusy ? 'იქმნება Google Doc...' : 'შექმნა Google Doc-ში (1 კლიკით)'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* TABS: Structured Chancellery Form + Registry List */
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
                              : activeTab === 'finance'
                                ? 'ფინანსური ოპერაცია'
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

                {/* Finance type, amount, currency & payment method */}
                {activeTab === 'finance' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFormFinanceType('income');
                          if (FINANCE_EXPENSE_PRESETS.includes(formCategory)) {
                            setFormCategory('შემოწირულობა');
                          }
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                          formFinanceType === 'income'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-[#FBF9F5] text-[#57534E] border-[#E5DDD0]'
                        }`}
                      >
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>შემოსავალი (+)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormFinanceType('expense');
                          if (FINANCE_INCOME_PRESETS.includes(formCategory)) {
                            setFormCategory('საკანცელარიო');
                          }
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                          formFinanceType === 'expense'
                            ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                            : 'bg-[#FBF9F5] text-[#57534E] border-[#E5DDD0]'
                        }`}
                      >
                        <TrendingDown className="w-3.5 h-3.5" />
                        <span>ხარჯი (-)</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] text-[#57534E] mb-1">თანხა *</label>
                        <input
                          type="number"
                          required
                          min={0.01}
                          step="0.01"
                          placeholder="0.00"
                          value={formAmount}
                          onChange={(e) => setFormAmount(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-semibold tabular-nums bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#57534E] mb-1">ვალუტა</label>
                        <select
                          value={formCurrency}
                          onChange={(e) => setFormCurrency(e.target.value as FinanceCurrency)}
                          className="w-full px-2.5 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        >
                          <option value="EUR">EUR (€)</option>
                          <option value="GEL">GEL (₾)</option>
                          <option value="USD">USD ($)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#57534E] mb-1">გადახდა</label>
                        <select
                          value={formPaymentMethod}
                          onChange={(e) =>
                            setFormPaymentMethod(e.target.value as FinancePaymentMethod)
                          }
                          className="w-full px-2.5 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        >
                          <option value="cash">ნაღდი</option>
                          <option value="bank">გადარიცხვა</option>
                          <option value="card">ბარათი</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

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
                        : activeTab === 'finance'
                          ? 'ოპერაციის დასახელება / დანიშნულება *'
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
                          : activeTab === 'finance'
                            ? 'მაგ: საკანცელარიო ნივთების შეძენა / შემოწირულობა'
                            : 'მაგ: პედაგოგიური საბჭოს ოქმი №3'
                    }
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                  />
                </div>

                {/* Counterparty (Correspondence & Finance) */}
                {(activeTab === 'correspondence' || activeTab === 'finance') && (
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] mb-1">
                      {activeTab === 'finance'
                        ? formFinanceType === 'income'
                          ? 'შემომწირველი / გადამხდელი'
                          : 'მიმღები / მაღაზია / ორგანიზაცია'
                        : formDirection === 'incoming'
                          ? 'გამომგზავნი ორგანიზაცია / პირი'
                          : 'ადრესატი (ვის ეგზავნება)'}
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      placeholder={
                        activeTab === 'finance'
                          ? 'მაგ: მშობელთა კომიტეტი / Papelería / Eroski'
                          : 'მაგ: Ayuntamiento de Vitoria-Gasteiz / საქართველოს საელჩო'
                      }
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
                          : activeTab === 'finance'
                            ? formFinanceType === 'income'
                              ? FINANCE_INCOME_PRESETS
                              : FINANCE_EXPENSE_PRESETS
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

                    {activeTab === 'finance' && (
                      <div className="inline-flex bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg p-0.5">
                        {(
                          [
                            { key: 'all', label: 'ყველა' },
                            { key: 'income', label: 'შემოსავალი' },
                            { key: 'expense', label: 'ხარჯი' },
                          ] as const
                        ).map((ft) => (
                          <button
                            key={ft.key}
                            type="button"
                            onClick={() => setFinanceFilter(ft.key)}
                            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                              financeFilter === ft.key
                                ? 'bg-white text-[#8B1E24] shadow-xs'
                                : 'text-[#57534E]'
                            }`}
                          >
                            {ft.label}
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

                              {entry.module === 'finance' && (
                                <>
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-semibold tabular-nums ${
                                      entry.financeType === 'expense'
                                        ? 'bg-red-50 text-[#8B1E24] border-red-200'
                                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    }`}
                                  >
                                    {entry.financeType === 'expense' ? '-' : '+'}
                                    {Number(entry.amount || 0).toFixed(2)} {entry.currency || 'EUR'}
                                  </span>
                                  {entry.paymentMethod && (
                                    <span className="px-2 py-0.5 rounded bg-[#FBF9F5] border border-[#E5DDD0] text-[#57534E]">
                                      {FINANCE_METHOD_LABELS[entry.paymentMethod]}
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
                                    {entry.module === 'finance'
                                      ? entry.financeType === 'expense'
                                        ? 'მიმღები:'
                                        : 'გადამხდელი:'
                                      : entry.direction === 'incoming'
                                        ? 'გამომგზავნი:'
                                        : 'ადრესატი:'}{' '}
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
                              <div className="pt-1 flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleOpenFilePreview({
                                      id: entry.attachment!.fileId,
                                      name: entry.attachment!.name,
                                      mimeType: entry.attachment!.mimeType,
                                      webViewLink: entry.attachment!.webViewLink,
                                      size: entry.attachment!.sizeBytes,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F3EDE2] border border-[#E5DDD0] hover:border-[#8B1E24] text-[11px] font-semibold text-[#8B1E24] cursor-pointer"
                                >
                                  <Eye className="w-3 h-3 shrink-0" />
                                  <span className="truncate max-w-[200px]">
                                    {entry.attachment.name}
                                  </span>
                                  <span>· წაკითხვა</span>
                                </button>

                                {entry.attachment.webViewLink && (
                                  <a
                                    href={entry.attachment.webViewLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#FBF9F5] border border-[#E5DDD0] hover:border-[#8B1E24] text-[11px] font-medium text-[#1C1917]"
                                  >
                                    <ExternalLink className="w-3 h-3 text-[#8B1E24]" />
                                    <span>Drive-ში</span>
                                  </a>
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

      {/* Full-Screen Drive File Reader (with direct Edit in Google Drive link) */}
      {previewTarget && (
        <div
          className="fixed inset-0 z-[75] bg-white w-full h-[100dvh] flex flex-col overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drive-preview-title"
        >
          {/* Reader Top Bar */}
          <div className="px-4 sm:px-6 py-3 border-b border-[#E5DDD0] bg-[#FBF9F5] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="min-w-0 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-lg bg-[#8B1E24]/10 text-[#8B1E24] flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h5
                  id="drive-preview-title"
                  className="font-display text-sm sm:text-base font-semibold text-[#1C1917] truncate max-w-[240px] sm:max-w-xl"
                >
                  {previewTarget.name}
                </h5>
                <p className="text-[11px] text-[#57534E]">
                  სრულგვერდიანი წაკითხვის რეჟიმი · რედაქტირებისთვის გადადით Google Drive-ში (ESC დასახურად)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {previewData?.kind === 'doc_pdf_and_text' && (
                <div className="inline-flex bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => setDocPreviewMode('text')}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                      docPreviewMode === 'text'
                        ? 'bg-white text-[#8B1E24] shadow-xs'
                        : 'text-[#57534E]'
                    }`}
                  >
                    ტექსტური ხედი
                  </button>
                  <button
                    type="button"
                    onClick={() => setDocPreviewMode('pdf')}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                      docPreviewMode === 'pdf'
                        ? 'bg-white text-[#8B1E24] shadow-xs'
                        : 'text-[#57534E]'
                    }`}
                  >
                    PDF ხედი
                  </button>
                </div>
              )}

              {previewTarget.webViewLink && (
                <a
                  href={previewTarget.webViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>რედაქტირება Drive-ში</span>
                </a>
              )}

              <button
                type="button"
                onClick={() =>
                  void handleDownloadFile(
                    previewTarget.id,
                    previewTarget.name,
                    previewTarget.mimeType,
                  )
                }
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ჩამოტვირთვა</span>
              </button>

              <button
                type="button"
                aria-label="დახურვა"
                onClick={handleCloseFilePreview}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1C1917] hover:bg-[#8B1E24] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
                <span>დახურვა</span>
              </button>
            </div>
          </div>

          {/* Full-Screen Reader Content Body */}
          <div className="flex-1 min-h-0 overflow-auto bg-[#FBF9F5]/40">
            {previewLoading ? (
              <div className="py-24 text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-[#8B1E24] mx-auto" />
                <p className="text-xs sm:text-sm text-[#57534E]">
                  იტვირთება ფაილის შიგთავსი Google Drive-იდან...
                </p>
              </div>
            ) : previewError ? (
              <div className="max-w-lg mx-auto my-12 bg-red-50 border border-red-200 rounded-xl p-6 text-center space-y-3">
                <p className="text-xs sm:text-sm text-[#8B1E24]">{previewError}</p>
                {previewTarget.webViewLink && (
                  <a
                    href={previewTarget.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#8B1E24] text-white text-xs font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>გახსნა Google Drive-ში</span>
                  </a>
                )}
              </div>
            ) : previewData?.kind === 'table' ? (
              <div className="p-4 sm:p-6">
                {previewData.headers.length === 0 && previewData.rows.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[#57534E] text-center py-12">
                    ცხრილი ამ ეტაპზე ცარიელია. შესავსებად ან რედაქტირებისთვის დააჭირეთ „რედაქტირება Drive-ში“.
                  </p>
                ) : (
                  <div className="bg-white border border-[#E5DDD0] rounded-xl overflow-x-auto shadow-xs">
                    <table className="min-w-full text-left text-xs">
                      <thead className="bg-[#F3EDE2] text-[#1C1917] font-semibold sticky top-0">
                        <tr>
                          {previewData.headers.map((col, idx) => (
                            <th
                              key={idx}
                              className="px-4 py-3 border-b border-[#E5DDD0] whitespace-nowrap"
                            >
                              {col || `სვეტი ${idx + 1}`}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5DDD0]">
                        {previewData.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-[#FBF9F5]">
                            {previewData.headers.map((_, cIdx) => {
                              const cellVal = row[cIdx] || '';
                              const isUrl = /^https?:\/\/\S+$/i.test(cellVal.trim());
                              return (
                                <td
                                  key={cIdx}
                                  className="px-4 py-2.5 text-[#1C1917] align-top whitespace-pre-wrap"
                                >
                                  {isUrl ? (
                                    <a
                                      href={cellVal.trim()}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[#8B1E24] font-semibold underline hover:opacity-80 whitespace-nowrap"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                      <span>ფაილის გახსნა</span>
                                    </a>
                                  ) : (
                                    cellVal
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : previewData?.kind === 'doc_pdf_and_text' ? (
              docPreviewMode === 'text' ? (
                <div className="max-w-4xl mx-auto my-6 px-4">
                  <div className="bg-white border border-[#E5DDD0] rounded-xl p-6 sm:p-10 text-sm sm:text-base text-[#1C1917] leading-relaxed whitespace-pre-wrap font-sans shadow-xs">
                    {previewData.plainText.trim() ||
                      'დოკუმენტი ჯერ ცარიელია. ტექსტის დასამატებლად დააჭირეთ „რედაქტირება Drive-ში“.'}
                  </div>
                </div>
              ) : (
                <iframe
                  title={previewTarget.name}
                  src={previewData.pdfBlobUrl}
                  className="w-full h-full min-h-[calc(100dvh-76px)] border-0 bg-white"
                />
              )
            ) : previewData?.kind === 'pdf' ? (
              <iframe
                title={previewTarget.name}
                src={previewData.blobUrl}
                className="w-full h-full min-h-[calc(100dvh-76px)] border-0 bg-white"
              />
            ) : previewData?.kind === 'image' ? (
              <div className="min-h-[calc(100dvh-76px)] flex items-center justify-center p-4 sm:p-6">
                <img
                  src={previewData.blobUrl}
                  alt={previewTarget.name}
                  className="max-h-[calc(100dvh-110px)] max-w-full object-contain rounded-lg shadow-sm"
                />
              </div>
            ) : previewData?.kind === 'text' ? (
              <div className="max-w-5xl mx-auto my-6 px-4">
                <pre className="bg-white border border-[#E5DDD0] rounded-xl p-5 sm:p-8 text-xs sm:text-sm text-[#1C1917] whitespace-pre-wrap break-words font-mono overflow-x-auto shadow-xs">
                  {previewData.content || '(ცარიელი ფაილი)'}
                </pre>
              </div>
            ) : previewData?.kind === 'unsupported' ? (
              <div className="max-w-lg mx-auto my-12 bg-white border border-[#E5DDD0] rounded-xl p-6 text-center space-y-4">
                <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                  {previewData.reason}
                </p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  {previewTarget.webViewLink && (
                    <a
                      href={previewTarget.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>გახსნა და რედაქტირება Drive-ში</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      void handleDownloadFile(
                        previewTarget.id,
                        previewTarget.name,
                        previewTarget.mimeType,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F3EDE2] border border-[#E5DDD0] hover:bg-[#EAE1D2] text-xs font-semibold text-[#1C1917] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>ჩამოტვირთვა</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Student Portal Access / Temporary Password Issuance Modal */}
      {portalModalStudent && (
        <StudentPortalAccessModal
          student={portalModalStudent}
          existingAccount={portalAccounts.find(
            (a) =>
              a.id === portalModalStudent.portalAccountId ||
              a.username === portalModalStudent.portalUsername,
          )}
          onClose={() => setPortalModalStudent(null)}
          onProvisioned={handlePortalProvisioned}
          onSuccess={onSuccess}
          onError={onError}
        />
      )}
    </div>
  );
};
