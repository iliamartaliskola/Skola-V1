import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FilePlus2,
  FileText,
  FolderOpen,
  GraduationCap,
  HardDrive,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Mail,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  Presentation,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  ChancelleryAttachment,
  ChancelleryFolderMap,
  ChancelleryStudentRecord,
  StudentAssignment,
  StudentAssignmentConfirmation,
  StudentAssignmentTargetScope,
  StudentAssignmentType,
  StudentMessage,
  StudentPortalAccount,
  StudentResetRequest,
} from '../types';
import {
  createGoogleWorkspaceDoc,
  deleteChancelleryFile,
  DriveAuthExpiredError,
  ensurePortalGroupFolder,
  getDriveAccessToken,
  shareDriveFileForStudents,
  uploadChancelleryFile,
} from '../services/driveChancelleryService';
import {
  createStudentAssignment,
  deleteStudentAssignment,
  deleteStudentMessage,
  deleteStudentResetRequest,
  doesAssignmentMatchStudent,
  provisionStudentPortalAccount,
  replyOrMarkStudentMessage,
  resolveStudentResetRequest,
  updateStudentAssignment,
  updateStudentPortalAccountMeta,
  upsertPublicStudentProfile,
} from '../services/studentPortalService';
import { ImageUploadField } from './ImageUploadField';
import {
  copyFirestoreRulesToClipboard,
  formatFirestoreUiError,
  isFirestorePermissionError,
  PRISMATIC_RULES_CONSOLE_URL,
} from '../utils/firestoreErrors';
import {
  generateTemporaryPassword,
  STUDENT_GROUPS_PRESET,
  suggestStudentUsername,
} from '../utils/studentCrypto';
import {
  formatFileSizeLabel,
  getAttachmentSource,
  isImageAttachment,
  isPdfAttachment,
  triggerStudentAttachmentDownload,
} from '../utils/studentAttachments';

export type StudentPortalAdminTab = 'assignments' | 'messages' | 'compose' | 'groups' | 'resets';

export interface ConfirmRequestPayload {
  title: string;
  description: string;
  detailItems?: string[];
  confirmLabel: string;
  isDanger?: boolean;
  onConfirm: () => Promise<void>;
}

interface IssuedCredentialsBanner {
  displayName: string;
  username: string;
  temporaryPassword: string;
  groupName?: string;
  parentEmail?: string;
}

interface StudentPortalAccessModalProps {
  student: ChancelleryStudentRecord | null;
  existingAccount?: StudentPortalAccount;
  onClose: () => void;
  onProvisioned: (params: {
    studentId: string;
    accountId: string;
    username: string;
    groupName?: string;
    photoUrl?: string;
    showInPublicShowcase?: boolean;
  }) => Promise<void>;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export const StudentPortalAccessModal: React.FC<StudentPortalAccessModalProps> = ({
  student,
  existingAccount,
  onClose,
  onProvisioned,
  onSuccess,
  onError,
}) => {
  const [displayName, setDisplayName] = useState(
    () => student?.studentName || existingAccount?.displayName || '',
  );
  const [username, setUsername] = useState(
    () =>
      existingAccount?.username ||
      student?.portalUsername ||
      suggestStudentUsername(student?.studentName || ''),
  );
  const [groupName, setGroupName] = useState(
    () => existingAccount?.groupName || student?.groupName || 'ჯგუფი 1',
  );
  const [photoUrl, setPhotoUrl] = useState(
    () => existingAccount?.photoUrl || student?.photoUrl || '',
  );
  const [showInShowcase, setShowInShowcase] = useState(
    () => student?.showInPublicShowcase ?? true,
  );
  const [tempPassword, setTempPassword] = useState(() => generateTemporaryPassword(8));
  const [isActive, setIsActive] = useState(() => existingAccount?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [issuedResult, setIssuedResult] = useState<IssuedCredentialsBanner | null>(null);
  const [permissionBlocked, setPermissionBlocked] = useState(false);

  if (!student) return null;

  const portalUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/moswavle` : '/moswavle';

  const isStandaloneNew = student.id === '__new__';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setPermissionBlocked(false);
    const cleanDisplayName = displayName.trim() || student.studentName;
    const cleanPhoto = photoUrl.trim();
    try {
      const { accountId, normalizedUsername } = await provisionStudentPortalAccount({
        username,
        displayName: cleanDisplayName,
        groupName,
        photoUrl: cleanPhoto,
        temporaryPassword: tempPassword,
        isActive,
      });
      await onProvisioned({
        studentId: student.id,
        accountId,
        username: normalizedUsername,
        groupName: groupName.trim() || undefined,
        photoUrl: cleanPhoto || undefined,
        showInPublicShowcase: showInShowcase,
      });
      if (isStandaloneNew) {
        try {
          await upsertPublicStudentProfile({
            id: accountId,
            displayName: cleanDisplayName,
            photoUrl: cleanPhoto,
            isPublished: isActive && showInShowcase,
          });
        } catch {
          // Non-fatal if publicStudents rules pending
        }
      }
      setIssuedResult({
        displayName: cleanDisplayName,
        username: normalizedUsername,
        temporaryPassword: tempPassword,
        groupName: groupName.trim() || undefined,
        parentEmail: student.email || undefined,
      });
      onSuccess(`პორტალის წვდომა გაიცა მოსწავლისთვის: ${cleanDisplayName}`);
    } catch (err) {
      if (isFirestorePermissionError(err)) {
        setPermissionBlocked(true);
      }
      onError(formatFirestoreUiError(err, 'პორტალის წვდომის შენახვა ვერ მოხერხდა'));
    } finally {
      setSaving(false);
    }
  };

  const credentialsText = issuedResult
    ? `ილია მართლის სკოლის მოსწავლის პორტალი\nბმული: ${portalUrl}\nმოსწავლე: ${issuedResult.displayName}\nშესაყვანი სახელი: ${issuedResult.username}\nდროებითი პაროლი: ${issuedResult.temporaryPassword}\n\nპირველი შესვლის შემდეგ გთხოვთ შეცვალოთ პაროლი.`
    : '';

  const handleCopy = async () => {
    if (!credentialsText) return;
    try {
      await navigator.clipboard.writeText(credentialsText);
      onSuccess('მოსწავლის შესვლის მონაცემები დაკოპირდა!');
    } catch {
      onError('კოპირება ვერ მოხერხდა');
    }
  };

  const handleCopyRules = async () => {
    try {
      const ok = await copyFirestoreRulesToClipboard();
      if (ok) {
        onSuccess('firestore.rules კოდი დაკოპირდა! ჩასვით Firebase Console → Rules-ში და დააჭირეთ Publish.');
      } else {
        onError('კოპირება ვერ მოხერხდა');
      }
    } catch {
      onError('კოპირება ვერ მოხერხდა');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[72] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-[#E5DDD0] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 max-h-[92dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8B1E24]">
              მოსწავლის პორტალი (/moswavle)
            </p>
            <h4 className="font-display text-lg font-bold text-[#1C1917]">
              {isStandaloneNew ? 'ახალი პორტალის ანგარიში' : student.studentName}
            </h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#57534E] hover:bg-[#F3EDE2] cursor-pointer"
            aria-label="დახურვა"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {permissionBlocked && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 space-y-2.5 text-xs text-amber-950">
            <p className="font-semibold flex items-center gap-1.5 text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>საჭიროა Firestore წესების განახლება</span>
            </p>
            <p className="text-[11px] leading-relaxed">
              ახალი კოლექციებისთვის (მოსწავლის პორტალი / საიტის ბანერი) აუცილებელია{' '}
              <code className="px-1 py-0.5 bg-amber-100 rounded">firestore.rules</code>-ის
              გამოქვეყნება Firebase Console-ში.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopyRules()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-[11px] font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>წესების კოპირება</span>
              </button>
              <a
                href={PRISMATIC_RULES_CONSOLE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-[11px] font-semibold"
              >
                <span>Firebase Rules გახსნა</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}

        {issuedResult ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs text-emerald-950">
              <p className="font-bold flex items-center gap-1.5 text-emerald-800">
                <CheckCircle2 className="w-4 h-4" />
                <span>პორტალის წვდომა მზად არის!</span>
              </p>
              <div className="bg-white rounded-lg border border-emerald-200 p-3 font-mono text-xs space-y-1">
                <p>
                  <span className="text-[#57534E]">ბმული:</span> {portalUrl}
                </p>
                <p>
                  <span className="text-[#57534E]">სახელი:</span>{' '}
                  <strong className="text-[#1C1917]">{issuedResult.username}</strong>
                </p>
                <p>
                  <span className="text-[#57534E]">დროებითი პაროლი:</span>{' '}
                  <strong className="text-[#8B1E24]">{issuedResult.temporaryPassword}</strong>
                </p>
              </div>
              <p className="text-[11px] text-emerald-800">
                მშობელს ან მოსწავლეს გადაეცით ეს მონაცემები. შესვლისთანავე პორტალი შესთავაზებს
                პაროლის შეცვლას.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>ტექსტის კოპირება</span>
              </button>
              {issuedResult.parentEmail && (
                <a
                  href={`mailto:${encodeURIComponent(issuedResult.parentEmail)}?subject=${encodeURIComponent(
                    'ილია მართლის სკოლა — მოსწავლის პორტალის წვდომა',
                  )}&body=${encodeURIComponent(credentialsText)}`}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-[#D6CCB9] bg-[#FBF9F5] hover:bg-[#F3EDE2] text-xs font-semibold text-[#1C1917]"
                >
                  <Mail className="w-3.5 h-3.5 text-[#8B1E24]" />
                  <span>ელფოსტით გაგზავნა</span>
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[#E5DDD0] text-xs font-semibold text-[#57534E] cursor-pointer"
              >
                დახურვა
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5">
            {isStandaloneNew && (
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                  მოსწავლის სახელი და გვარი *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={displayName}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDisplayName(v);
                    if (!existingAccount) {
                      setUsername(suggestStudentUsername(v));
                    }
                  }}
                  placeholder="მაგ: ნინო ბერიძე"
                  className="w-full min-h-[42px] px-3 py-2 text-base sm:text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                შესაყვანი სახელი (მოსწავლის ლოგინი) *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={Boolean(existingAccount)}
                placeholder="მაგ: nino.beridze"
                className="w-full min-h-[42px] px-3 py-2 text-base sm:text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg disabled:opacity-70"
              />
              {existingAccount && (
                <p className="text-[10px] text-[#57534E] mt-1">
                  არსებული ანგარიშისთვის განახლდება ჯგუფი და ახალი დროებითი პაროლი.
                </p>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                ჯგუფი / კლასი
              </label>
              <div className="flex flex-wrap gap-1.5 mb-1.5">
                {STUDENT_GROUPS_PRESET.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setGroupName(preset)}
                    className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold border cursor-pointer ${
                      groupName === preset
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
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="მაგ: ჯგუფი 1 ან უფროსი ჯგუფი"
                className="w-full min-h-[42px] px-3 py-2 text-base sm:text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-[#57534E]">
                  დროებითი პაროლი *
                </label>
                <button
                  type="button"
                  onClick={() => setTempPassword(generateTemporaryPassword(8))}
                  className="text-[11px] font-semibold text-[#8B1E24] hover:underline cursor-pointer"
                >
                  ახლის გენერაცია
                </button>
              </div>
              <input
                type="text"
                required
                minLength={4}
                maxLength={60}
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-base sm:text-xs font-mono bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              />
            </div>

            <ImageUploadField
              lang="ka"
              label="მოსწავლის ფოტო (ImgBB · აისახება პორტალზე)"
              value={photoUrl}
              onChange={setPhotoUrl}
              onUploadSuccess={onSuccess}
              onUploadError={onError}
            />

            <div className="space-y-1.5">
              <label className="flex items-center gap-2 min-h-[36px] text-xs text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 rounded border-[#D6CCB9] text-[#8B1E24]"
                />
                <span>ანგარიში აქტიურია</span>
              </label>

              {isStandaloneNew && (
                <label className="flex items-center gap-2 min-h-[36px] text-xs text-[#1C1917] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showInShowcase}
                    onChange={(e) => setShowInShowcase(e.target.checked)}
                    className="w-4 h-4 rounded border-[#D6CCB9] text-[#8B1E24]"
                  />
                  <span>გამოჩნდეს „ჩვენი მოსწავლეები“ (/about) გალერეაში</span>
                </label>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg bg-[#F3EDE2] text-xs font-semibold text-[#1C1917] cursor-pointer"
              >
                გაუქმება
              </button>
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{existingAccount ? 'დროებითი პაროლის გაცემა' : 'ანგარიშის შექმნა'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

interface ChancelleryStudentPortalPanelProps {
  activeTab: StudentPortalAdminTab;
  onTabChange: (tab: StudentPortalAdminTab) => void;
  folders: ChancelleryFolderMap | null;
  driveConnected: boolean;
  connectingDrive?: boolean;
  onConnectDrive?: () => Promise<void>;
  students: ChancelleryStudentRecord[];
  portalAccounts: StudentPortalAccount[];
  assignments: StudentAssignment[];
  confirmations: StudentAssignmentConfirmation[];
  resetRequests: StudentResetRequest[];
  studentMessages?: StudentMessage[];
  rulesPermissionBlocked?: boolean;
  onOpenStudentAccessModal: (student: ChancelleryStudentRecord) => void;
  onQuickGroupSync: (account: StudentPortalAccount, newGroup: string) => Promise<void>;
  onToggleAccountActive: (account: StudentPortalAccount) => Promise<void>;
  onOpenFilePreview: (file: {
    id: string;
    name: string;
    mimeType: string;
    webViewLink?: string;
    size?: number | string | null;
  }) => Promise<void>;
  onRefreshDriveFiles: () => Promise<void>;
  onHandleDriveError: (err: unknown) => boolean;
  onRequestConfirm: (action: ConfirmRequestPayload) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const TYPE_META: Record<
  StudentAssignmentType,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  document: { label: 'დოკუმენტი', icon: FileText },
  presentation: { label: 'პრეზენტაცია', icon: Presentation },
  homework: { label: 'საშინაო დავალება', icon: ClipboardList },
  message: { label: 'შეტყობინება', icon: MessageSquare },
};

export const ChancelleryStudentPortalPanel: React.FC<ChancelleryStudentPortalPanelProps> = ({
  activeTab,
  onTabChange,
  folders,
  driveConnected,
  connectingDrive = false,
  onConnectDrive,
  students,
  portalAccounts,
  assignments,
  confirmations,
  resetRequests,
  studentMessages = [],
  rulesPermissionBlocked = false,
  onOpenStudentAccessModal,
  onQuickGroupSync,
  onToggleAccountActive,
  onOpenFilePreview,
  onRefreshDriveFiles,
  onHandleDriveError,
  onRequestConfirm,
  onSuccess,
  onError,
}) => {
  // Assignment Composer / Editor State
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [assignmentType, setAssignmentType] = useState<StudentAssignmentType>('homework');
  const [targetScope, setTargetScope] = useState<StudentAssignmentTargetScope>('group');
  const [targetGroup, setTargetGroup] = useState<string>('ჯგუფი 1');
  const [targetStudentAccountId, setTargetStudentAccountId] = useState<string>('');
  const [dueDate, setDueDate] = useState('');
  const [authorName, setAuthorName] = useState('მასწავლებელი');
  const [message, setMessage] = useState('');
  const [isPublishedDraft, setIsPublishedDraft] = useState(true);
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [attachedDriveDoc, setAttachedDriveDoc] = useState<ChancelleryAttachment | null>(null);
  const [creatingDriveDocKind, setCreatingDriveDocKind] = useState<'doc' | 'slides' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Filters on Assignments list tab
  const [typeFilter, setTypeFilter] = useState<'all' | StudentAssignmentType>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedAssignmentId, setExpandedAssignmentId] = useState<string | null>(null);

  // Groups tab filter
  const [rosterGroupFilter, setRosterGroupFilter] = useState<string>('all');

  // Reset Request quick-issued password display
  const [resolvedBanner, setResolvedBanner] = useState<IssuedCredentialsBanner | null>(null);
  const [resolvingReqId, setResolvingReqId] = useState<string | null>(null);

  // Student Messages tab state
  const [messageFilter, setMessageFilter] = useState<'all' | 'unread'>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingReplyId, setSavingReplyId] = useState<string | null>(null);
  const [previewStudentAttachment, setPreviewStudentAttachment] = useState<{
    name: string;
    mimeType: string;
    src: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const availableGroups = useMemo(() => {
    const set = new Set<string>(STUDENT_GROUPS_PRESET);
    portalAccounts.forEach((a) => {
      if (a.groupName?.trim()) set.add(a.groupName.trim());
    });
    students.forEach((s) => {
      if (s.groupName?.trim()) set.add(s.groupName.trim());
    });
    return Array.from(set);
  }, [portalAccounts, students]);

  const pendingResets = useMemo(
    () => resetRequests.filter((r) => r.status === 'pending'),
    [resetRequests],
  );

  const filteredAssignments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assignments
      .filter((item) => (typeFilter === 'all' ? true : item.assignmentType === typeFilter))
      .filter((item) => {
        if (groupFilter === 'all') return true;
        if (groupFilter === '__all_students__') return item.targetScope === 'all';
        if (groupFilter === '__individual__') return item.targetScope === 'individual';
        return item.targetScope === 'group' && item.targetGroup === groupFilter;
      })
      .filter((item) => {
        if (!q) return true;
        return [item.title, item.message, item.targetGroup, item.targetStudentName, item.driveFileName]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q));
      });
  }, [assignments, typeFilter, groupFilter, searchQuery]);

  const filteredAccounts = useMemo(() => {
    if (rosterGroupFilter === 'all') return portalAccounts;
    if (rosterGroupFilter === '__none__') {
      return portalAccounts.filter((a) => !a.groupName?.trim());
    }
    return portalAccounts.filter((a) => (a.groupName || '').trim() === rosterGroupFilter);
  }, [portalAccounts, rosterGroupFilter]);

  const portalUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/moswavle` : '/moswavle';

  const getDriveFolderLabelForTarget = (): string => {
    if (targetScope === 'all') return 'საერთო (ყველა ჯგუფი)';
    if (targetScope === 'group') return targetGroup.trim() || 'საერთო (ყველა ჯგუფი)';
    const targetAcc = portalAccounts.find((a) => a.id === targetStudentAccountId);
    return targetAcc?.groupName?.trim() || 'ინდივიდუალური';
  };

  const resetComposer = () => {
    setEditingAssignmentId(null);
    setTitle('');
    setAssignmentType('homework');
    setTargetScope('group');
    setTargetGroup('ჯგუფი 1');
    setTargetStudentAccountId('');
    setDueDate('');
    setMessage('');
    setIsPublishedDraft(true);
    setFileToUpload(null);
    setAttachedDriveDoc(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleStartEditAssignment = (item: StudentAssignment) => {
    setEditingAssignmentId(item.id);
    setTitle(item.title);
    setAssignmentType(item.assignmentType);
    setTargetScope(item.targetScope);
    setTargetGroup(item.targetGroup || 'ჯგუფი 1');
    setTargetStudentAccountId(item.targetStudentId || '');
    setDueDate(item.dueDate || '');
    setAuthorName(item.authorName || 'მასწავლებელი');
    setMessage(item.message || '');
    setIsPublishedDraft(item.isPublished);
    setFileToUpload(null);
    if (item.driveFileId) {
      setAttachedDriveDoc({
        fileId: item.driveFileId,
        name: item.driveFileName || item.title,
        mimeType: item.driveMimeType || '',
        webViewLink: item.driveWebViewLink || '',
      });
    } else {
      setAttachedDriveDoc(null);
    }
    onTabChange('compose');
  };

  const handleCreateDriveMaterial = async (kind: 'doc' | 'slides') => {
    if (!folders || !driveConnected) {
      onError('Google Drive დოკუმენტის შესაქმნელად ჯერ დააკავშირეთ Google Drive.');
      return;
    }
    const token = getDriveAccessToken();
    if (!token) {
      onHandleDriveError(new DriveAuthExpiredError());
      return;
    }
    const docName =
      title.trim() || (kind === 'slides' ? 'ახალი პრეზენტაცია' : 'ახალი სასწავლო დოკუმენტი');
    setCreatingDriveDocKind(kind);
    try {
      const groupFolder = await ensurePortalGroupFolder(
        token,
        folders.portalId,
        getDriveFolderLabelForTarget(),
      );
      const attachment = await createGoogleWorkspaceDoc(token, groupFolder.id, docName, kind);
      await shareDriveFileForStudents(token, attachment.fileId);
      setAttachedDriveDoc(attachment);
      setFileToUpload(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (!title.trim()) setTitle(docName);
      setAssignmentType(kind === 'slides' ? 'presentation' : 'document');
      await onRefreshDriveFiles();
      onSuccess(
        kind === 'slides'
          ? 'Google პრეზენტაცია შეიქმნა ჯგუფის საქაღალდეში!'
          : 'Google დოკუმენტი შეიქმნა ჯგუფის საქაღალდეში!',
      );
    } catch (err) {
      if (!onHandleDriveError(err)) {
        onError(err instanceof Error ? err.message : 'Google ფაილის შექმნა ვერ მოხერხდა');
      }
    } finally {
      setCreatingDriveDocKind(null);
    }
  };

  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      onError('გთხოვთ მიუთითოთ დავალების ან მასალის სათაური');
      return;
    }
    if (targetScope === 'group' && !targetGroup.trim()) {
      onError('აირჩიეთ ჯგუფი');
      return;
    }
    if (targetScope === 'individual' && !targetStudentAccountId) {
      onError('აირჩიეთ მოსწავლე');
      return;
    }

    setSubmitting(true);
    try {
      let attachment = attachedDriveDoc;
      if (fileToUpload) {
        if (!folders || !driveConnected) {
          throw new Error('ფაილის ასატვირთად ჯერ დააკავშირეთ Google Drive');
        }
        const token = getDriveAccessToken();
        if (!token) throw new DriveAuthExpiredError();

        const groupFolder = await ensurePortalGroupFolder(
          token,
          folders.portalId,
          getDriveFolderLabelForTarget(),
        );
        attachment = await uploadChancelleryFile(token, groupFolder.id, fileToUpload);
        await shareDriveFileForStudents(token, attachment.fileId);
        await onRefreshDriveFiles();
      }

      const selectedStudentAcc =
        targetScope === 'individual'
          ? portalAccounts.find((a) => a.id === targetStudentAccountId)
          : undefined;

      if (editingAssignmentId) {
        await updateStudentAssignment(editingAssignmentId, {
          title,
          message,
          assignmentType,
          targetScope,
          targetGroup: targetScope === 'group' ? targetGroup : undefined,
          targetStudentId: targetScope === 'individual' ? targetStudentAccountId : undefined,
          targetStudentName: selectedStudentAcc?.displayName,
          dueDate,
          driveFileId: attachment?.fileId,
          driveFileName: attachment?.name,
          driveMimeType: attachment?.mimeType,
          driveWebViewLink: attachment?.webViewLink,
          authorName,
          isPublished: isPublishedDraft,
        });
        onSuccess('დავალება განახლდა!');
      } else {
        await createStudentAssignment({
          title,
          message,
          assignmentType,
          targetScope,
          targetGroup: targetScope === 'group' ? targetGroup : undefined,
          targetStudentId: targetScope === 'individual' ? targetStudentAccountId : undefined,
          targetStudentName: selectedStudentAcc?.displayName,
          dueDate,
          driveFileId: attachment?.fileId,
          driveFileName: attachment?.name,
          driveMimeType: attachment?.mimeType,
          driveWebViewLink: attachment?.webViewLink,
          authorName,
        });
        onSuccess('მასალა გამოქვეყნდა მოსწავლის პორტალზე!');
      }

      resetComposer();
      onTabChange('assignments');
    } catch (err) {
      if (!onHandleDriveError(err)) {
        onError(formatFirestoreUiError(err, 'დავალების შენახვა ვერ მოხერხდა'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePublished = async (item: StudentAssignment) => {
    try {
      await updateStudentAssignment(item.id, {
        title: item.title,
        message: item.message,
        assignmentType: item.assignmentType,
        targetScope: item.targetScope,
        targetGroup: item.targetGroup,
        targetStudentId: item.targetStudentId,
        targetStudentName: item.targetStudentName,
        dueDate: item.dueDate,
        driveFileId: item.driveFileId,
        driveFileName: item.driveFileName,
        driveMimeType: item.driveMimeType,
        driveWebViewLink: item.driveWebViewLink,
        authorName: item.authorName,
        isPublished: !item.isPublished,
      });
      onSuccess(item.isPublished ? 'დავალება დაიმალა მოსწავლეებისგან' : 'დავალება გამოქვეყნდა');
    } catch (err) {
      onError(formatFirestoreUiError(err, 'სტატუსის შეცვლა ვერ მოხერხდა'));
    }
  };

  const handleResolveResetWithTempPassword = async (req: StudentResetRequest) => {
    const acc = portalAccounts.find((a) => a.id === req.accountId);
    const matchingStudent = students.find(
      (s) => s.portalAccountId === req.accountId || s.portalUsername === req.username,
    );
    const tempPwd = generateTemporaryPassword(8);
    setResolvingReqId(req.id);
    try {
      await provisionStudentPortalAccount({
        username: req.username,
        displayName: acc?.displayName || matchingStudent?.studentName || req.username,
        groupName: acc?.groupName || matchingStudent?.groupName || '',
        temporaryPassword: tempPwd,
        isActive: true,
      });
      await resolveStudentResetRequest(req.id);
      setResolvedBanner({
        displayName: acc?.displayName || matchingStudent?.studentName || req.username,
        username: req.username,
        temporaryPassword: tempPwd,
        groupName: acc?.groupName || matchingStudent?.groupName,
        parentEmail: matchingStudent?.email,
      });
      onSuccess(`გაიცა ახალი დროებითი პაროლი: ${req.username}`);
    } catch (err) {
      onError(formatFirestoreUiError(err, 'პაროლის განახლება ვერ მოხერხდა'));
    } finally {
      setResolvingReqId(null);
    }
  };

  const handleRequestDeleteAssignment = (item: StudentAssignment) => {
    onRequestConfirm({
      title: 'წავშალოთ დავალება მოსწავლის პორტალიდან?',
      description: item.driveFileId
        ? 'დავალება წაიშლება პორტალიდან და ასევე წაიშლება მიმაგრებული Drive ფაილი.'
        : 'დავალება წაიშლება მოსწავლის პორტალიდან.',
      detailItems: [`სათაური: ${item.title}`],
      confirmLabel: 'წაშლის დადასტურება',
      isDanger: true,
      onConfirm: async () => {
        if (item.driveFileId) {
          const token = getDriveAccessToken();
          if (token) {
            try {
              await deleteChancelleryFile(token, item.driveFileId);
              await onRefreshDriveFiles();
            } catch {
              // Ignore if already deleted
            }
          }
        }
        await deleteStudentAssignment(item.id);
        onSuccess('დავალება წაიშალა მოსწავლის პორტალიდან');
      },
    });
  };

  const handleCopyRules = async () => {
    try {
      const ok = await copyFirestoreRulesToClipboard();
      if (ok) {
        onSuccess('firestore.rules კოდი დაკოპირდა! ჩასვით Firebase Console → Rules-ში და დააჭირეთ Publish.');
      } else {
        onError('კოპირება ვერ მოხერხდა');
      }
    } catch {
      onError('კოპირება ვერ მოხერხდა');
    }
  };

  return (
    <div className="space-y-5">
      {/* Live Firestore Rules Permission Notice */}
      {rulesPermissionBlocked && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-amber-950">
                Firestore უსაფრთხოების წესები ჯერ არ არის განახლებული
              </p>
              <p className="text-[11px] leading-relaxed">
                მოსწავლის ანგარიშებისა და დავალებების შესანახად დააკოპირეთ პროექტის{' '}
                <code className="px-1 py-0.5 bg-amber-100 rounded">firestore.rules</code> და
                გამოაქვეყნეთ Firebase Console-ში (<strong>Publish</strong>).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyRules()}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-xs font-semibold text-amber-950 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>წესების კოპირება</span>
            </button>
            <a
              href={PRISMATIC_RULES_CONSOLE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold"
            >
              <span>Firebase Rules გახსნა</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* Optional Compact Drive Status Bar (needed only for attaching/creating Drive docs & slides) */}
      <div className="bg-white border border-[#E5DDD0] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              driveConnected ? 'bg-emerald-50 text-emerald-700' : 'bg-[#F3EDE2] text-[#8B1E24]'
            }`}
          >
            <HardDrive className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1C1917]">
              {driveConnected
                ? 'Google Drive დაკავშირებულია — ფაილები შეინახება ჯგუფების საქაღალდეებში'
                : 'Google Drive ფაილები (არასავალდებულოა ტექსტური დავალებებისთვის)'}
            </p>
            <p className="text-[11px] text-[#57534E] truncate">
              {driveConnected && folders?.rootWebViewLink
                ? '07. მოსწავლის პორტალი — ჯგუფები · დოკუმენტები, პრეზენტაციები და PDF-ები'
                : 'Google Docs / Slides-ის შესაქმნელად ან ფაილის ასატვირთად დააკავშირეთ Drive'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {driveConnected && folders?.rootWebViewLink ? (
            <a
              href={folders.rootWebViewLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917]"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#8B1E24]" />
              <span>გახსნა Drive-ში</span>
            </a>
          ) : onConnectDrive ? (
            <button
              type="button"
              disabled={connectingDrive}
              onClick={() => void onConnectDrive()}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917] cursor-pointer disabled:opacity-60"
            >
              {connectingDrive ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8B1E24]" />
              ) : (
                <HardDrive className="w-3.5 h-3.5 text-[#8B1E24]" />
              )}
              <span>Google Drive-ის დაკავშირება</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Issued Temporary Password Result Banner */}
      {resolvedBanner && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 text-xs text-emerald-950">
            <p className="font-bold text-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>ახალი დროებითი პაროლი გაიცა — {resolvedBanner.displayName}</span>
            </p>
            <p className="font-mono">
              სახელი: <strong>{resolvedBanner.username}</strong> · პაროლი:{' '}
              <strong className="text-[#8B1E24]">{resolvedBanner.temporaryPassword}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                const text = `მოსწავლის პორტალი: ${portalUrl}\nშესაყვანი სახელი: ${resolvedBanner.username}\nახალი დროებითი პაროლი: ${resolvedBanner.temporaryPassword}`;
                await navigator.clipboard.writeText(text);
                onSuccess('მონაცემები დაკოპირდა!');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>კოპირება</span>
            </button>
            {resolvedBanner.parentEmail && (
              <a
                href={`mailto:${encodeURIComponent(resolvedBanner.parentEmail)}?subject=${encodeURIComponent(
                  'მოსწავლის პორტალის ახალი დროებითი პაროლი',
                )}&body=${encodeURIComponent(
                  `მოსწავლის პორტალი: ${portalUrl}\nშესაყვანი სახელი: ${resolvedBanner.username}\nდროებითი პაროლი: ${resolvedBanner.temporaryPassword}`,
                )}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs font-semibold text-emerald-900"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>მშობლის მეილზე</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setResolvedBanner(null)}
              className="px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
            >
              დახურვა
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: ASSIGNMENTS & MATERIALS ORGANIZER */}
      {activeTab === 'assignments' && (
        <div className="space-y-4">
          {/* Header & Primary Action */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C1917]">
                დავალებები, პრეზენტაციები და სასწავლო მასალები
              </h2>
              <p className="text-xs text-[#57534E]">
                დაალაგეთ დავალებები ჯგუფისა და ტიპის მიხედვით და აკონტროლეთ მოსწავლეთა
                დადასტურებები.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetComposer();
                onTabChange('compose');
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>ახალი დავალების შექმნა</span>
            </button>
          </div>

          {/* Pending Reset Requests Alert Strip if on Assignments */}
          {pendingResets.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-amber-950 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-700" />
                <span>
                  {pendingResets.length} მოსწავლე ელოდება პაროლის აღდგენას
                </span>
              </p>
              <button
                type="button"
                onClick={() => onTabChange('resets')}
                className="px-3 py-1.5 rounded-lg bg-[#8B1E24] text-white text-xs font-semibold cursor-pointer"
              >
                მოთხოვნების ნახვა
              </button>
            </div>
          )}

          {/* Filter Bar */}
          <div className="bg-white border border-[#E5DDD0] rounded-xl p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: 'all', label: `ყველა (${assignments.length})` },
                    { key: 'homework', label: 'საშინაო დავალება' },
                    { key: 'presentation', label: 'პრეზენტაცია' },
                    { key: 'document', label: 'დოკუმენტი' },
                    { key: 'message', label: 'შეტყობინება' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTypeFilter(item.key)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      typeFilter === item.key
                        ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                        : 'bg-[#FBF9F5] text-[#57534E] border-[#E5DDD0] hover:bg-[#F3EDE2]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative min-w-0 sm:min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ძებნა სათაურით ან ჯგუფით..."
                  className="w-full min-h-[40px] pl-8 pr-3 py-1.5 text-base sm:text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#F4EFE6]">
              <span className="text-[11px] font-semibold text-[#78716C] mr-1">ადრესატი:</span>
              <button
                type="button"
                onClick={() => setGroupFilter('all')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer ${
                  groupFilter === 'all'
                    ? 'bg-[#1C1917] text-white border-[#1C1917]'
                    : 'bg-white text-[#57534E] border-[#E5DDD0]'
                }`}
              >
                ყველა
              </button>
              <button
                type="button"
                onClick={() => setGroupFilter('__all_students__')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer ${
                  groupFilter === '__all_students__'
                    ? 'bg-[#1C1917] text-white border-[#1C1917]'
                    : 'bg-white text-[#57534E] border-[#E5DDD0]'
                }`}
              >
                საერთო (ყველასთვის)
              </button>
              {availableGroups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupFilter(g)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer ${
                    groupFilter === g
                      ? 'bg-[#1C1917] text-white border-[#1C1917]'
                      : 'bg-white text-[#57534E] border-[#E5DDD0]'
                  }`}
                >
                  {g}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setGroupFilter('__individual__')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer ${
                  groupFilter === '__individual__'
                    ? 'bg-[#1C1917] text-white border-[#1C1917]'
                    : 'bg-white text-[#57534E] border-[#E5DDD0]'
                }`}
              >
                ინდივიდუალური
              </button>
            </div>
          </div>

          {/* Assignment Cards */}
          {filteredAssignments.length === 0 ? (
            <div className="bg-white border border-[#E5DDD0] rounded-xl p-10 text-center space-y-3">
              <GraduationCap className="w-8 h-8 text-[#8B1E24]/50 mx-auto" />
              <p className="text-sm text-[#57534E]">
                არჩეული ფილტრით მასალები ან დავალებები ჯერ არ არის.
              </p>
              <button
                type="button"
                onClick={() => {
                  resetComposer();
                  onTabChange('compose');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#8B1E24] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>პირველი დავალების დამატება</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAssignments.map((item) => {
                const TypeIcon = TYPE_META[item.assignmentType].icon;
                const targetedAccounts = portalAccounts.filter((acc) =>
                  doesAssignmentMatchStudent(item, acc),
                );
                const itemConfirmations = confirmations.filter((c) => c.assignmentId === item.id);
                const confByAccount = new Map(itemConfirmations.map((c) => [c.accountId, c]));
                const isExpanded = expandedAssignmentId === item.id;

                return (
                  <div
                    key={item.id}
                    className={`bg-white border rounded-xl p-4 sm:p-5 space-y-3 ${
                      item.isPublished ? 'border-[#E5DDD0]' : 'border-dashed border-amber-300 bg-amber-50/20'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#8B1E24]">
                            <TypeIcon className="w-3.5 h-3.5" />
                            <span>{TYPE_META[item.assignmentType].label}</span>
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#F3EDE2] text-[#1C1917] font-medium">
                            {item.targetScope === 'all'
                              ? 'ყველა მოსწავლე'
                              : item.targetScope === 'group'
                                ? `ჯგუფი: ${item.targetGroup}`
                                : `ინდივიდუალური: ${item.targetStudentName || ''}`}
                          </span>
                          {!item.isPublished && (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                              დამალული (მონახაზი)
                            </span>
                          )}
                          {item.dueDate && (
                            <span className="text-[#8B1E24] font-medium">
                              ვადა: {item.dueDate}
                            </span>
                          )}
                        </div>

                        <h5 className="text-sm sm:text-base font-semibold text-[#1C1917]">
                          {item.title}
                        </h5>

                        {item.message && (
                          <p className="text-xs text-[#57534E] line-clamp-2">{item.message}</p>
                        )}

                        {item.driveFileId && (
                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void onOpenFilePreview({
                                  id: item.driveFileId!,
                                  name: item.driveFileName || item.title,
                                  mimeType: item.driveMimeType || '',
                                  webViewLink: item.driveWebViewLink,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#F3EDE2] border border-[#E5DDD0] hover:border-[#8B1E24] text-[11px] font-semibold text-[#8B1E24] cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>{item.driveFileName || 'ფაილის ნახვა'}</span>
                            </button>
                            {item.driveWebViewLink && (
                              <a
                                href={item.driveWebViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#57534E] hover:text-[#8B1E24]"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Drive-ში</span>
                              </a>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAssignmentId(isExpanded ? null : item.id)
                          }
                          className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                            isExpanded
                              ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                              : 'bg-[#FBF9F5] text-[#1C1917] border-[#E5DDD0] hover:bg-[#F3EDE2]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            დადასტურება: {itemConfirmations.length} /{' '}
                            {Math.max(targetedAccounts.length, itemConfirmations.length)}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleTogglePublished(item)}
                          title={item.isPublished ? 'დამალვა პორტალიდან' : 'გამოქვეყნება'}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EDE2] cursor-pointer"
                        >
                          {item.isPublished ? (
                            <Eye className="w-4 h-4" />
                          ) : (
                            <EyeOff className="w-4 h-4 text-amber-700" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleStartEditAssignment(item)}
                          title="რედაქტირება"
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-[#F3EDE2] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRequestDeleteAssignment(item)}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-red-50 cursor-pointer"
                          title="წაშლა"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pt-3 border-t border-[#E5DDD0] space-y-2">
                        <p className="text-[11px] font-semibold text-[#57534E]">
                          მოსწავლეთა სტატუსი:
                        </p>
                        {targetedAccounts.length === 0 && itemConfirmations.length === 0 ? (
                          <p className="text-xs text-[#57534E]">
                            ამ ჯგუფში პორტალის აქტიური ანგარიშები ჯერ არ არის.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {targetedAccounts.map((acc) => {
                              const conf = confByAccount.get(acc.id);
                              const confAttSrc = conf ? getAttachmentSource(conf) : '';
                              const confIsImg = conf
                                ? isImageAttachment(conf.attachmentMimeType, conf.attachmentName, confAttSrc)
                                : false;
                              const confIsPdf = conf
                                ? isPdfAttachment(conf.attachmentMimeType, conf.attachmentName)
                                : false;

                              return (
                                <div
                                  key={acc.id}
                                  className="bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg px-3 py-2 flex items-start justify-between gap-2 text-xs"
                                >
                                  <div className="min-w-0 space-y-1">
                                    <div>
                                      <span className="font-semibold text-[#1C1917]">
                                        {acc.displayName}
                                      </span>
                                      {acc.groupName && (
                                        <span className="ml-1.5 text-[11px] text-[#57534E]">
                                          ({acc.groupName})
                                        </span>
                                      )}
                                    </div>
                                    {conf?.studentNote && (
                                      <p className="text-[11px] text-[#57534E]">
                                        კომენტარი: „{conf.studentNote}“
                                      </p>
                                    )}
                                    {conf?.attachmentName && confAttSrc && (
                                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                        {(confIsImg || confIsPdf) && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setPreviewStudentAttachment({
                                                name: conf.attachmentName!,
                                                mimeType: conf.attachmentMimeType || '',
                                                src: confAttSrc,
                                              })
                                            }
                                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8B1E24] hover:underline cursor-pointer"
                                          >
                                            <Eye className="w-3 h-3" />
                                            <span className="truncate max-w-[180px]">
                                              {conf.attachmentName}
                                            </span>
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => triggerStudentAttachmentDownload(conf)}
                                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1C1917] hover:text-[#8B1E24] cursor-pointer"
                                        >
                                          <Download className="w-3 h-3" />
                                          <span>
                                            {confIsImg || confIsPdf
                                              ? 'ჩამოტვირთვა'
                                              : conf.attachmentName}
                                          </span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                  {conf ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 shrink-0 pt-0.5">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>
                                        {conf.status === 'completed'
                                          ? 'დამუშავებულია'
                                          : 'მიღებულია'}
                                      </span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-[#78716C] shrink-0 pt-0.5">
                                      <Clock className="w-3.5 h-3.5" />
                                      <span>მომლოდინე</span>
                                    </span>
                                  )}
                                </div>
                              );
                            })}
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
      )}

      {/* TAB 2: COMPOSE / EDIT ASSIGNMENT */}
      {activeTab === 'compose' && (
        <form
          onSubmit={(e) => void handleSubmitAssignment(e)}
          className="bg-white border border-[#E5DDD0] rounded-xl p-5 sm:p-6 space-y-4 max-w-3xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1C1917] flex items-center gap-2">
                <Send className="w-4 h-4 text-[#8B1E24]" />
                <span>
                  {editingAssignmentId
                    ? 'დავალების / მასალის რედაქტირება'
                    : 'ახალი მასალის / დავალების გაგზავნა'}
                </span>
              </h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                შექმენით Google დოკუმენტი/პრეზენტაცია, ატვირთეთ ფაილი ან გაგზავნეთ ტექსტური
                დავალება.
              </p>
            </div>
            {editingAssignmentId && (
              <button
                type="button"
                onClick={() => {
                  resetComposer();
                  onTabChange('assignments');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#F3EDE2] text-xs font-semibold text-[#1C1917] cursor-pointer"
              >
                რედაქტირების გაუქმება
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">სათაური *</label>
            <input
              type="text"
              required
              maxLength={180}
              placeholder="მაგ: ქართული ანბანი — პრეზენტაცია და სავარჯიშო"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">ტიპი</label>
              <select
                value={assignmentType}
                onChange={(e) => setAssignmentType(e.target.value as StudentAssignmentType)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              >
                <option value="homework">საშინაო დავალება</option>
                <option value="presentation">პრეზენტაცია</option>
                <option value="document">დოკუმენტი / საკითხავი</option>
                <option value="message">მხოლოდ შეტყობინება</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">ადრესატი</label>
              <select
                value={targetScope}
                onChange={(e) => setTargetScope(e.target.value as StudentAssignmentTargetScope)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              >
                <option value="group">კონკრეტული ჯგუფი</option>
                <option value="all">ყველა მოსწავლე</option>
                <option value="individual">ინდივიდუალურად მოსწავლე</option>
              </select>
            </div>
          </div>

          {targetScope === 'group' && (
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                აირჩიეთ ჯგუფი *
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {availableGroups.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setTargetGroup(g)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      targetGroup === g
                        ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                        : 'bg-[#FBF9F5] text-[#57534E] border-[#E5DDD0]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
              <input
                type="text"
                maxLength={60}
                value={targetGroup}
                onChange={(e) => setTargetGroup(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              />
            </div>
          )}

          {targetScope === 'individual' && (
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                აირჩიეთ მოსწავლე *
              </label>
              <select
                required
                value={targetStudentAccountId}
                onChange={(e) => setTargetStudentAccountId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              >
                <option value="">— აირჩიეთ პორტალის ანგარიში —</option>
                {portalAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.displayName} (@{acc.username}
                    {acc.groupName ? ` · ${acc.groupName}` : ''})
                  </option>
                ))}
              </select>
              {portalAccounts.length === 0 && (
                <p className="text-[11px] text-amber-800 mt-1">
                  მოსწავლის პორტალის წვდომა ჯერ არ გაცემულა — გასცემთ კანცელარიიდან („მოსწავლეები“)
                  ან „ჯგუფები და მოსწავლეები“ განყოფილებიდან.
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                ავტორი / პედაგოგი
              </label>
              <input
                type="text"
                maxLength={120}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                ჩაბარების ვადა
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">
              ინსტრუქცია / შეტყობინება მოსწავლისთვის
            </label>
            <textarea
              rows={4}
              maxLength={8000}
              placeholder="აღწერეთ დავალება, გვერდები ან რეკომენდაციები მოსწავლისთვის..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
            />
          </div>

          {/* Drive Attachment */}
          <div className="bg-[#FBF9F5] border border-[#E5DDD0] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#1C1917]">
                ფაილი ან Google პრეზენტაცია/დოკუმენტი (ჯგუფის Drive საქაღალდეში)
              </span>
              {!driveConnected && onConnectDrive && (
                <button
                  type="button"
                  onClick={() => void onConnectDrive()}
                  className="text-[11px] font-semibold text-[#8B1E24] hover:underline cursor-pointer"
                >
                  Drive-ის დაკავშირება
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#57534E]">
              საქაღალდე:{' '}
              <strong className="text-[#1C1917]">
                07. მოსწავლის პორტალი / {getDriveFolderLabelForTarget()}
              </strong>
            </p>

            <input
              ref={fileInputRef}
              type="file"
              className="block w-full text-xs text-[#57534E] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#E5DDD0] file:text-xs file:font-semibold file:bg-white file:text-[#1C1917] cursor-pointer"
              onChange={(e) => {
                setFileToUpload(e.target.files?.[0] || null);
                setAttachedDriveDoc(null);
              }}
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={creatingDriveDocKind !== null}
                onClick={() => void handleCreateDriveMaterial('doc')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#D6CCB9] text-xs font-semibold text-[#1C1917] cursor-pointer"
              >
                {creatingDriveDocKind === 'doc' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FilePlus2 className="w-3.5 h-3.5 text-[#8B1E24]" />
                )}
                <span>Google Doc-ის შექმნა</span>
              </button>
              <button
                type="button"
                disabled={creatingDriveDocKind !== null}
                onClick={() => void handleCreateDriveMaterial('slides')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#D6CCB9] text-xs font-semibold text-[#1C1917] cursor-pointer"
              >
                {creatingDriveDocKind === 'slides' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Presentation className="w-3.5 h-3.5 text-[#8B1E24]" />
                )}
                <span>Google პრეზენტაცია (Slides)</span>
              </button>
            </div>

            {attachedDriveDoc && (
              <div className="flex items-center justify-between gap-2 bg-white border border-emerald-200 rounded-lg px-3 py-2 text-xs">
                <span className="truncate font-medium text-emerald-900">
                  მიბმულია: {attachedDriveDoc.name}
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  {attachedDriveDoc.webViewLink && (
                    <a
                      href={attachedDriveDoc.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#8B1E24] font-semibold hover:underline"
                    >
                      შევსება Drive-ში
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setAttachedDriveDoc(null)}
                    className="text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                  >
                    მოხსნა
                  </button>
                </div>
              </div>
            )}
          </div>

          {editingAssignmentId && (
            <label className="flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer">
              <input
                type="checkbox"
                checked={isPublishedDraft}
                onChange={(e) => setIsPublishedDraft(e.target.checked)}
                className="rounded border-[#D6CCB9] text-[#8B1E24]"
              />
              <span>გამოქვეყნებულია მოსწავლის პორტალზე</span>
            </label>
          )}

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                resetComposer();
                onTabChange('assignments');
              }}
              className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-lg bg-[#F3EDE2] text-xs font-semibold text-[#1C1917] cursor-pointer"
            >
              გაუქმება
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg transition-colors cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {editingAssignmentId ? 'ცვლილებების შენახვა' : 'მოსწავლის პორტალზე გამოქვეყნება'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: GROUPS & STUDENT PORTAL ACCOUNTS */}
      {activeTab === 'groups' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C1917]">
                ჯგუფები და მოსწავლეთა პორტალის ანგარიშები ({portalAccounts.length})
              </h2>
              <p className="text-xs text-[#57534E]">
                პორტალზე წვდომის გაცემა შეგიძლიათ კანცელარიიდან („მოსწავლეები“) ან პირდაპირ აქედან.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenStudentAccessModal({
                  id: '__new__',
                  studentName: '',
                  age: 8,
                  georgianLevel: 'beginner',
                  groupName: 'ჯგუფი 1',
                  parentName: '',
                  phone: '',
                  email: '',
                  enrolledDate: '',
                  status: 'active',
                  teacherNotes: [],
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                })
              }
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ანგარიშის დამატება</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setRosterGroupFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                rosterGroupFilter === 'all'
                  ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                  : 'bg-white text-[#57534E] border-[#E5DDD0]'
              }`}
            >
              ყველა ({portalAccounts.length})
            </button>
            {availableGroups.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setRosterGroupFilter(g)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  rosterGroupFilter === g
                    ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                    : 'bg-white text-[#57534E] border-[#E5DDD0]'
                }`}
              >
                {g} (
                {portalAccounts.filter((a) => (a.groupName || '').trim() === g).length})
              </button>
            ))}
            <button
              type="button"
              onClick={() => setRosterGroupFilter('__none__')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                rosterGroupFilter === '__none__'
                  ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                  : 'bg-white text-[#57534E] border-[#E5DDD0]'
              }`}
            >
              ჯგუფის გარეშე
            </button>
          </div>

          {filteredAccounts.length === 0 ? (
            <div className="bg-white border border-[#E5DDD0] rounded-xl p-8 text-center text-xs text-[#57534E]">
              ამ ჯგუფში პორტალის ანგარიშები ჯერ არ არის. გაეცით წვდომა კანცელარიიდან ან ღილაკით
              „ანგარიშის დამატება“.
            </div>
          ) : (
            <div className="bg-white border border-[#E5DDD0] rounded-xl divide-y divide-[#F4EFE6]">
              {filteredAccounts.map((acc) => {
                const linkedChancelleryStudent = students.find(
                  (s) => s.portalAccountId === acc.id || s.portalUsername === acc.username,
                );
                return (
                  <div
                    key={acc.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex items-center gap-3">
                      {acc.photoUrl && (
                        <img
                          src={acc.photoUrl}
                          alt={acc.displayName}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-lg object-cover border border-[#E5DDD0] shrink-0"
                        />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-[#1C1917]">
                            {acc.displayName}
                          </span>
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#F3EDE2] text-[#8B1E24]">
                            @{acc.username}
                          </span>
                          {!acc.isActive && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-red-50 text-[#8B1E24]">
                              გათიშულია
                            </span>
                          )}
                          {acc.mustChangePassword && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                              დროებითი პაროლი
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        aria-label={`ჯგუფი — ${acc.displayName}`}
                        value={acc.groupName || ''}
                        onChange={(e) => void onQuickGroupSync(acc, e.target.value)}
                        className="min-h-[38px] px-2.5 py-1.5 text-base sm:text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      >
                        <option value="">ჯგუფის გარეშე</option>
                        {availableGroups.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => void onToggleAccountActive(acc)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-[#FBF9F5] hover:bg-[#F3EDE2] text-xs font-medium text-[#57534E] cursor-pointer"
                      >
                        {acc.isActive ? 'გათიშვა' : 'გააქტიურება'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onOpenStudentAccessModal(
                            linkedChancelleryStudent || {
                              id: acc.id,
                              studentName: acc.displayName,
                              age: 8,
                              georgianLevel: 'beginner',
                              groupName: acc.groupName,
                              parentName: '',
                              phone: '',
                              email: '',
                              enrolledDate: '',
                              status: 'active',
                              teacherNotes: [],
                              portalAccountId: acc.id,
                              portalUsername: acc.username,
                              createdAt: '',
                              updatedAt: '',
                            },
                          )
                        }
                        className="inline-flex items-center gap-1 min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D6CCB9] bg-white hover:border-[#8B1E24] text-xs font-semibold text-[#8B1E24] cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>პაროლის შეცვლა</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PASSWORD RESET REQUESTS */}
      {activeTab === 'resets' && (
        <div className="space-y-4">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C1917]">
              დავიწყებული პაროლის აღდგენის მოთხოვნები ({resetRequests.length})
            </h2>
            <p className="text-xs text-[#57534E]">
              მოსწავლის გვერდიდან გაგზავნილ მოთხოვნაზე ერთი დაჭერით გასცემთ ახალ დროებით პაროლს.
            </p>
          </div>

          {resetRequests.length === 0 ? (
            <div className="bg-white border border-[#E5DDD0] rounded-xl p-8 text-center text-xs text-[#57534E]">
              პაროლის აღდგენის მოთხოვნები ამ ეტაპზე არ არის.
            </div>
          ) : (
            <div className="space-y-2.5">
              {resetRequests.map((req) => (
                <div
                  key={req.id}
                  className={`border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    req.status === 'pending'
                      ? 'bg-amber-50 border-amber-300'
                      : 'bg-white border-[#E5DDD0] opacity-80'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#1C1917]">
                        ლოგინი:{' '}
                        <span className="font-mono text-[#8B1E24]">@{req.username}</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          req.status === 'pending'
                            ? 'bg-amber-200 text-amber-950'
                            : 'bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {req.status === 'pending' ? 'ელოდება პაროლს' : 'აღდგენილია'}
                      </span>
                    </div>
                    {req.note && <p className="text-xs text-[#57534E]">{req.note}</p>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {req.status === 'pending' && (
                      <button
                        type="button"
                        disabled={resolvingReqId === req.id}
                        onClick={() => void handleResolveResetWithTempPassword(req)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {resolvingReqId === req.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <KeyRound className="w-3.5 h-3.5" />
                        )}
                        <span>ახალი დროებითი პაროლის გაცემა</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void deleteStudentResetRequest(req.id)}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-red-50 cursor-pointer"
                      title="წაშლა"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: STUDENT MESSAGES & ATTACHMENTS */}
      {activeTab === 'messages' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C1917]">
                მოსწავლის წერილები და გაგზავნილი ფაილები ({studentMessages.length})
              </h2>
              <p className="text-xs text-[#57534E]">
                აქ გამოჩნდება მოსწავლეების გამოგზავნილი შეტყობინებები, ფოტოები და დოკუმენტები.
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMessageFilter('all')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  messageFilter === 'all'
                    ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                    : 'bg-white text-[#57534E] border-[#E5DDD0]'
                }`}
              >
                ყველა ({studentMessages.length})
              </button>
              <button
                type="button"
                onClick={() => setMessageFilter('unread')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  messageFilter === 'unread'
                    ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                    : 'bg-white text-[#57534E] border-[#E5DDD0]'
                }`}
              >
                წაუკითხავი ({studentMessages.filter((m) => m.status === 'unread').length})
              </button>
            </div>
          </div>

          {(() => {
            const visibleMsgs =
              messageFilter === 'unread'
                ? studentMessages.filter((m) => m.status === 'unread')
                : studentMessages;
            if (visibleMsgs.length === 0) {
              return (
                <div className="bg-white border border-[#E5DDD0] rounded-xl p-10 text-center space-y-2">
                  <MessageSquare className="w-8 h-8 text-[#8B1E24]/50 mx-auto" />
                  <p className="text-sm text-[#57534E]">
                    {messageFilter === 'unread'
                      ? 'წაუკითხავი წერილები ამ ეტაპზე არ არის.'
                      : 'მოსწავლეებისგან გამოგზავნილი წერილები ჯერ არ არის.'}
                  </p>
                </div>
              );
            }

            return (
              <div className="space-y-3">
                {visibleMsgs.map((msg) => {
                  const attSrc = getAttachmentSource(msg);
                  const isImg = isImageAttachment(msg.attachmentMimeType, msg.attachmentName, attSrc);
                  const isPdf = isPdfAttachment(msg.attachmentMimeType, msg.attachmentName);
                  const draftValue =
                    replyDrafts[msg.id] !== undefined ? replyDrafts[msg.id] : msg.teacherReply || '';

                  return (
                    <div
                      key={msg.id}
                      className={`bg-white border rounded-xl p-4 sm:p-5 space-y-3 ${
                        msg.status === 'unread'
                          ? 'border-[#E5DDD0] border-l-4 border-l-[#8B1E24]'
                          : 'border-[#E5DDD0]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2.5">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-bold text-[#1C1917]">
                              {msg.studentDisplayName}
                            </span>
                            <span className="font-mono text-[#8B1E24]">@{msg.studentUsername}</span>
                            {msg.groupName && (
                              <span className="px-2 py-0.5 rounded bg-[#F3EDE2] text-[#1C1917] font-medium">
                                {msg.groupName}
                              </span>
                            )}
                            {msg.status === 'unread' ? (
                              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold text-[11px]">
                                წაუკითხავი
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold text-[11px]">
                                წაკითხულია
                              </span>
                            )}
                          </div>
                          <h4 className="font-display text-base font-bold text-[#1C1917]">
                            {msg.subject}
                          </h4>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await replyOrMarkStudentMessage(msg.id, {
                                  status: msg.status === 'unread' ? 'read' : 'unread',
                                });
                              } catch (err) {
                                onError(formatFirestoreUiError(err, 'სტატუსის განახლება ვერ მოხერხდა'));
                              }
                            }}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#E5DDD0] bg-[#FBF9F5] hover:bg-[#F3EDE2] text-[11px] font-semibold text-[#1C1917] cursor-pointer"
                          >
                            {msg.status === 'unread' ? 'წაკითხულად მონიშვნა' : 'წაუკითხავად მონიშვნა'}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onRequestConfirm({
                                title: 'წავშალოთ მოსწავლის წერილი?',
                                description: 'შეტყობინება და მასზე მიმაგრებული ფაილი სამუდამოდ წაიშლება.',
                                detailItems: [`${msg.studentDisplayName} — ${msg.subject}`],
                                confirmLabel: 'წაშლა',
                                isDanger: true,
                                onConfirm: async () => {
                                  await deleteStudentMessage(msg.id);
                                  onSuccess('შეტყობინება წაიშალა');
                                },
                              })
                            }
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-red-50 cursor-pointer"
                            title="წაშლა"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {msg.message && (
                        <p className="text-xs sm:text-sm text-[#1C1917] leading-relaxed whitespace-pre-wrap">
                          {msg.message}
                        </p>
                      )}

                      {msg.attachmentName && attSrc && (
                        <div className="space-y-2 pt-1">
                          {isImg && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewStudentAttachment({
                                  name: msg.attachmentName!,
                                  mimeType: msg.attachmentMimeType || 'image/jpeg',
                                  src: attSrc,
                                })
                              }
                              className="block max-w-xs rounded-lg border border-[#E5DDD0] overflow-hidden cursor-pointer hover:border-[#8B1E24]"
                            >
                              <img
                                src={attSrc}
                                alt={msg.attachmentName}
                                className="max-h-48 w-auto object-contain bg-[#FBF9F5]"
                              />
                            </button>
                          )}

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#1C1917]">
                              {isImg ? (
                                <ImageIcon className="w-3.5 h-3.5 text-[#8B1E24]" />
                              ) : (
                                <Paperclip className="w-3.5 h-3.5 text-[#8B1E24]" />
                              )}
                              <span>{msg.attachmentName}</span>
                              {msg.attachmentSizeBytes ? (
                                <span className="text-[#78716C]">
                                  ({formatFileSizeLabel(msg.attachmentSizeBytes)})
                                </span>
                              ) : null}
                            </span>

                            {(isImg || isPdf) && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewStudentAttachment({
                                    name: msg.attachmentName!,
                                    mimeType: msg.attachmentMimeType || '',
                                    src: attSrc,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[11px] font-semibold text-[#8B1E24] cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                <span>ნახვა</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => triggerStudentAttachmentDownload(msg)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#D6CCB9] bg-white hover:border-[#8B1E24] text-[11px] font-semibold text-[#1C1917] cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                              <span>ჩამოტვირთვა</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Teacher Reply Box */}
                      <div className="pt-3 border-t border-[#F4EFE6] space-y-2">
                        <label className="block text-[11px] font-semibold text-[#57534E]">
                          მასწავლებლის პასუხი (მოსწავლე იხილავს თავის პორტალზე):
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            maxLength={2000}
                            value={draftValue}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))
                            }
                            placeholder="ჩაწერეთ მოკლე პასუხი ან შეფასება მოსწავლისთვის..."
                            className="flex-1 min-h-[40px] px-3 py-1.5 text-base sm:text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:bg-white focus:border-[#8B1E24] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={savingReplyId === msg.id || !draftValue.trim()}
                            onClick={async () => {
                              setSavingReplyId(msg.id);
                              try {
                                await replyOrMarkStudentMessage(msg.id, {
                                  status: 'read',
                                  teacherReply: draftValue,
                                });
                                onSuccess(`პასუხი გაეგზავნა მოსწავლეს (${msg.studentDisplayName})`);
                              } catch (err) {
                                onError(
                                  formatFirestoreUiError(err, 'პასუხის შენახვა ვერ მოხერხდა'),
                                );
                              } finally {
                                setSavingReplyId(null);
                              }
                            }}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer shrink-0"
                          >
                            {savingReplyId === msg.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            <span>პასუხის გაგზავნა</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* Preview Modal for Student-Uploaded Image or PDF */}
      {previewStudentAttachment && (
        <div
          className="fixed inset-0 z-[76] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewStudentAttachment(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#E5DDD0] rounded-2xl max-w-4xl w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-[#E5DDD0] bg-[#FBF9F5] flex items-center justify-between gap-3">
              <span className="font-display text-sm font-bold text-[#1C1917] truncate">
                {previewStudentAttachment.name}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewStudentAttachment.src}
                  download={previewStudentAttachment.name}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8B1E24] text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ჩამოტვირთვა</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewStudentAttachment(null)}
                  className="px-3 py-1.5 rounded-lg bg-[#1C1917] text-white text-xs font-semibold cursor-pointer"
                >
                  დახურვა
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto p-4 bg-[#FBF9F5]/60 flex items-center justify-center">
              {isPdfAttachment(
                previewStudentAttachment.mimeType,
                previewStudentAttachment.name,
              ) ? (
                <iframe
                  title={previewStudentAttachment.name}
                  src={previewStudentAttachment.src}
                  className="w-full h-[70dvh] rounded-lg border border-[#E5DDD0] bg-white"
                />
              ) : (
                <img
                  src={previewStudentAttachment.src}
                  alt={previewStudentAttachment.name}
                  className="max-h-[75dvh] max-w-full object-contain rounded-lg"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
