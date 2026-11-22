import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FilePlus2,
  FileText,
  GraduationCap,
  KeyRound,
  Loader2,
  Mail,
  MessageSquare,
  Paperclip,
  Presentation,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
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
  deleteStudentResetRequest,
  doesAssignmentMatchStudent,
  provisionStudentPortalAccount,
  resolveStudentResetRequest,
  updateStudentPortalAccountMeta,
} from '../services/studentPortalService';
import {
  generateTemporaryPassword,
  STUDENT_GROUPS_PRESET,
  suggestStudentUsername,
} from '../utils/studentCrypto';

interface ConfirmRequestPayload {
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
  const [username, setUsername] = useState(
    () => existingAccount?.username || student?.portalUsername || suggestStudentUsername(student?.studentName || ''),
  );
  const [groupName, setGroupName] = useState(
    () => existingAccount?.groupName || student?.groupName || 'ჯგუფი 1',
  );
  const [tempPassword, setTempPassword] = useState(() => generateTemporaryPassword(8));
  const [isActive, setIsActive] = useState(() => existingAccount?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [issuedResult, setIssuedResult] = useState<IssuedCredentialsBanner | null>(null);

  if (!student) return null;

  const portalUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/moswavle` : '/moswavle';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { accountId, normalizedUsername } = await provisionStudentPortalAccount({
        username,
        displayName: student.studentName,
        groupName,
        temporaryPassword: tempPassword,
        isActive,
      });
      await onProvisioned({
        studentId: student.id,
        accountId,
        username: normalizedUsername,
        groupName: groupName.trim() || undefined,
      });
      setIssuedResult({
        displayName: student.studentName,
        username: normalizedUsername,
        temporaryPassword: tempPassword,
        groupName: groupName.trim() || undefined,
        parentEmail: student.email || undefined,
      });
      onSuccess(`პორტალის წვდომა გაიცა მოსწავლისთვის: ${student.studentName}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'პორტალის წვდომის შენახვა ვერ მოხერხდა');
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

  return (
    <div
      className="fixed inset-0 z-[72] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-[#E5DDD0] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8B1E24]">
              მოსწავლის პორტალი (/moswavle)
            </p>
            <h4 className="font-display text-lg font-bold text-[#1C1917]">
              {student.studentName}
            </h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#57534E] hover:bg-[#F3EDE2]"
            aria-label="დახურვა"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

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
                className="px-4 py-2 rounded-lg border border-[#E5DDD0] text-xs font-semibold text-[#57534E]"
              >
                დახურვა
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5">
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
                className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg disabled:opacity-70"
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
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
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
                className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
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
                className="w-full px-3 py-2 text-xs font-mono bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded border-[#D6CCB9] text-[#8B1E24]"
              />
              <span>ანგარიში აქტიურია</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#F3EDE2] text-xs font-semibold text-[#1C1917]"
              >
                გაუქმება
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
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
  folders: ChancelleryFolderMap | null;
  students: ChancelleryStudentRecord[];
  portalAccounts: StudentPortalAccount[];
  assignments: StudentAssignment[];
  confirmations: StudentAssignmentConfirmation[];
  resetRequests: StudentResetRequest[];
  onOpenStudentAccessModal: (student: ChancelleryStudentRecord) => void;
  onQuickGroupSync: (student: ChancelleryStudentRecord, newGroup: string) => Promise<void>;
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
  folders,
  students,
  portalAccounts,
  assignments,
  confirmations,
  resetRequests,
  onOpenStudentAccessModal,
  onQuickGroupSync,
  onOpenFilePreview,
  onRefreshDriveFiles,
  onHandleDriveError,
  onRequestConfirm,
  onSuccess,
  onError,
}) => {
  // Assignment Composer State
  const [title, setTitle] = useState('');
  const [assignmentType, setAssignmentType] = useState<StudentAssignmentType>('homework');
  const [targetScope, setTargetScope] = useState<StudentAssignmentTargetScope>('group');
  const [targetGroup, setTargetGroup] = useState<string>('ჯგუფი 1');
  const [targetStudentAccountId, setTargetStudentAccountId] = useState<string>('');
  const [dueDate, setDueDate] = useState('');
  const [authorName, setAuthorName] = useState('მასწავლებელი');
  const [message, setMessage] = useState('');
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [createdDriveDoc, setCreatedDriveDoc] = useState<ChancelleryAttachment | null>(null);
  const [creatingDriveDocKind, setCreatingDriveDocKind] = useState<'doc' | 'slides' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Confirmations Drawer State
  const [expandedAssignmentId, setExpandedAssignmentId] = useState<string | null>(null);

  // Reset Request quick-issued password display
  const [resolvedBanner, setResolvedBanner] = useState<IssuedCredentialsBanner | null>(null);
  const [resolvingReqId, setResolvingReqId] = useState<string | null>(null);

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

  const portalUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/moswavle` : '/moswavle';

  const getDriveFolderLabelForTarget = (): string => {
    if (targetScope === 'all') return 'საერთო (ყველა ჯგუფი)';
    if (targetScope === 'group') return targetGroup.trim() || 'საერთო (ყველა ჯგუფი)';
    const targetAcc = portalAccounts.find((a) => a.id === targetStudentAccountId);
    return targetAcc?.groupName?.trim() || 'ინდივიდუალური';
  };

  const handleCreateDriveMaterial = async (kind: 'doc' | 'slides') => {
    if (!folders) {
      onError('ჯერ დააკავშირეთ Google Drive კანცელარია.');
      return;
    }
    const token = getDriveAccessToken();
    if (!token) {
      onHandleDriveError(new DriveAuthExpiredError());
      return;
    }
    const docName = title.trim() || (kind === 'slides' ? 'ახალი პრეზენტაცია' : 'ახალი სასწავლო დოკუმენტი');
    setCreatingDriveDocKind(kind);
    try {
      const groupFolder = await ensurePortalGroupFolder(
        token,
        folders.portalId,
        getDriveFolderLabelForTarget(),
      );
      const attachment = await createGoogleWorkspaceDoc(token, groupFolder.id, docName, kind);
      await shareDriveFileForStudents(token, attachment.fileId);
      setCreatedDriveDoc(attachment);
      setFileToUpload(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (!title.trim()) setTitle(docName);
      setAssignmentType(kind === 'slides' ? 'presentation' : 'document');
      await onRefreshDriveFiles();
      onSuccess(
        kind === 'slides'
          ? 'Google პრეზენტაცია შეიქმნა ჯგუფის საქაღალდეში! გახსენით Drive-ში შესავსებად და გამოაქვეყნეთ.'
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
      let attachment = createdDriveDoc;
      if (fileToUpload) {
        if (!folders) throw new Error('Google Drive კანცელარია არ არის დაკავშირებული');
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

      setTitle('');
      setMessage('');
      setDueDate('');
      setFileToUpload(null);
      setCreatedDriveDoc(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onSuccess('მასალა გაიგზავნა მოსწავლის პორტალზე!');
    } catch (err) {
      if (!onHandleDriveError(err)) {
        onError(err instanceof Error ? err.message : 'დავალების გაგზავნა ვერ მოხერხდა');
      }
    } finally {
      setSubmitting(false);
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
      onError(err instanceof Error ? err.message : 'პაროლის განახლება ვერ მოხერხდა');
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

  return (
    <div className="space-y-5">
      {/* Top Info & Quick Link Strip */}
      <div className="bg-white border border-[#E5DDD0] rounded-xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#8B1E24]/10 text-[#8B1E24] flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-[#1C1917]">
              მოსწავლის პორტალი, ჯგუფების მასალები და დადასტურებები
            </p>
            <p className="text-[11px] text-[#57534E] truncate">
              აქტიური პორტალის ანგარიში: {portalAccounts.length} · გაგზავნილი დავალება:{' '}
              {assignments.length} · პაროლის მოთხოვნა: {pendingResets.length}
            </p>
          </div>
        </div>

        <a
          href="/moswavle"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-xs font-semibold text-[#1C1917]"
        >
          <ExternalLink className="w-3.5 h-3.5 text-[#8B1E24]" />
          <span>მოსწავლის გვერდის გახსნა (/moswavle)</span>
        </a>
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

      {/* Pending Password Reset Requests */}
      {pendingResets.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 space-y-3">
          <h4 className="font-display text-sm sm:text-base font-bold text-amber-950 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-700" />
            <span>პაროლის აღდგენის მოთხოვნები ({pendingResets.length})</span>
          </h4>
          <div className="space-y-2">
            {pendingResets.map((req) => (
              <div
                key={req.id}
                className="bg-white border border-amber-200 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1C1917]">
                    შესაყვანი სახელი: <span className="font-mono text-[#8B1E24]">@{req.username}</span>
                  </p>
                  {req.note && <p className="text-xs text-[#57534E] mt-0.5">{req.note}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={resolvingReqId === req.id}
                    onClick={() => void handleResolveResetWithTempPassword(req)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {resolvingReqId === req.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <KeyRound className="w-3.5 h-3.5" />
                    )}
                    <span>ახალი დროებითი პაროლის გაცემა</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteStudentResetRequest(req.id)}
                    className="p-1.5 rounded-lg text-[#57534E] hover:text-[#8B1E24] hover:bg-red-50 cursor-pointer"
                    title="წაშლა"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Grid: Composer (Left) + Sent Assignments & Confirmations Tracker (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={(e) => void handleSubmitAssignment(e)}
          className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-xl p-5 space-y-4 h-fit"
        >
          <h4 className="font-display text-base font-semibold text-[#1C1917] flex items-center gap-2">
            <Send className="w-4 h-4 text-[#8B1E24]" />
            <span>ახალი მასალის / დავალების გაგზავნა</span>
          </h4>

          <div>
            <label className="block text-[11px] text-[#57534E] mb-1">სათაური *</label>
            <input
              type="text"
              required
              maxLength={180}
              placeholder="მაგ: ქართული ანბანი — პრეზენტაცია და სავარჯიშო"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-[#57534E] mb-1">ტიპი</label>
              <select
                value={assignmentType}
                onChange={(e) => setAssignmentType(e.target.value as StudentAssignmentType)}
                className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              >
                <option value="homework">საშინაო დავალება</option>
                <option value="presentation">პრეზენტაცია</option>
                <option value="document">დოკუმენტი / საკითხავი</option>
                <option value="message">მხოლოდ შეტყობინება</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#57534E] mb-1">ადრესატი</label>
              <select
                value={targetScope}
                onChange={(e) => setTargetScope(e.target.value as StudentAssignmentTargetScope)}
                className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              >
                <option value="group">კონკრეტული ჯგუფი</option>
                <option value="all">ყველა მოსწავლე</option>
                <option value="individual">ინდივიდუალურად მოსწავლე</option>
              </select>
            </div>
          </div>

          {targetScope === 'group' && (
            <div>
              <label className="block text-[11px] text-[#57534E] mb-1">აირჩიეთ ჯგუფი *</label>
              <div className="flex flex-wrap gap-1.5 mb-1.5">
                {availableGroups.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setTargetGroup(g)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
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
                className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              />
            </div>
          )}

          {targetScope === 'individual' && (
            <div>
              <label className="block text-[11px] text-[#57534E] mb-1">აირჩიეთ მოსწავლე *</label>
              <select
                required
                value={targetStudentAccountId}
                onChange={(e) => setTargetStudentAccountId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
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
                  ჯერ შექმენით მოსწავლის პორტალის წვდომა ქვემოთ მოცემული სიიდან ან „მოსწავლეები“
                  განყოფილებიდან.
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-[#57534E] mb-1">ავტორი / პედაგოგი</label>
              <input
                type="text"
                maxLength={120}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#57534E] mb-1">ჩაბარების ვადა</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[#57534E] mb-1">
              ინსტრუქცია / შეტყობინება მოსწავლისთვის
            </label>
            <textarea
              rows={4}
              maxLength={8000}
              placeholder="აღწერეთ დავალება, გვერდები ან რეკომენდაციები მოსწავლისთვის..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
            />
          </div>

          {/* Drive Attachment or Create Google Slides/Doc directly in Group Folder */}
          <div className="bg-[#FBF9F5] border border-[#E5DDD0] rounded-xl p-3.5 space-y-2.5">
            <span className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5 text-[#8B1E24]" />
              <span>ფაილი ჯგუფის Google Drive საქაღალდეში</span>
            </span>
            <p className="text-[11px] text-[#57534E]">
              საქაღალდე:{' '}
              <strong className="text-[#1C1917]">
                07. მოსწავლის პორტალი / {getDriveFolderLabelForTarget()}
              </strong>
            </p>

            <input
              ref={fileInputRef}
              type="file"
              className="block w-full text-xs text-[#57534E] file:mr-3 file:py-1 file:px-2.5 file:rounded-md file:border file:border-[#E5DDD0] file:text-xs file:font-semibold file:bg-white file:text-[#1C1917] cursor-pointer"
              onChange={(e) => {
                setFileToUpload(e.target.files?.[0] || null);
                setCreatedDriveDoc(null);
              }}
            />

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={creatingDriveDocKind !== null}
                onClick={() => void handleCreateDriveMaterial('doc')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#D6CCB9] text-[11px] font-semibold text-[#1C1917] cursor-pointer"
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
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#D6CCB9] text-[11px] font-semibold text-[#1C1917] cursor-pointer"
              >
                {creatingDriveDocKind === 'slides' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Presentation className="w-3.5 h-3.5 text-[#8B1E24]" />
                )}
                <span>Google პრეზენტაცია (Slides)</span>
              </button>
            </div>

            {createdDriveDoc && (
              <div className="flex items-center justify-between gap-2 bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5 text-[11px]">
                <span className="truncate font-medium text-emerald-900">
                  მიბმულია: {createdDriveDoc.name}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {createdDriveDoc.webViewLink && (
                    <a
                      href={createdDriveDoc.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#8B1E24] font-semibold hover:underline"
                    >
                      შევსება Drive-ში
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setCreatedDriveDoc(null)}
                    className="text-[#57534E] hover:text-[#8B1E24]"
                  >
                    მოხსნა
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] py-2.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>მოსწავლის პორტალზე გამოქვეყნება</span>
          </button>
        </form>

        {/* Right: Assignments List + Live Confirmations */}
        <div className="lg:col-span-7 space-y-4">
          {/* Quick Roster & Group / Portal Access */}
          <div className="bg-white border border-[#E5DDD0] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-[#1C1917] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#8B1E24]" />
                <span>მოსწავლეთა ჯგუფები და პორტალის წვდომა ({students.length})</span>
              </h4>
            </div>

            {students.length === 0 ? (
              <p className="text-xs text-[#57534E]">
                „მოსწავლეები“ განყოფილებაში გადმოიტანეთ დადასტურებული მოსწავლეები ან დაამატეთ
                ხელით, რათა გაუხსნათ პორტალის წვდომა.
              </p>
            ) : (
              <div className="max-h-60 overflow-y-auto divide-y divide-[#F4EFE6]">
                {students.map((st) => {
                  const acc = portalAccounts.find(
                    (a) => a.id === st.portalAccountId || a.username === st.portalUsername,
                  );
                  return (
                    <div
                      key={st.id}
                      className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[#1C1917]">{st.studentName}</span>
                        {acc ? (
                          <span className="ml-2 text-[11px] font-mono text-emerald-700">
                            @{acc.username}
                          </span>
                        ) : (
                          <span className="ml-2 text-[11px] text-[#78716C]">
                            (წვდომა არ აქვს)
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`ჯგუფი — ${st.studentName}`}
                          value={acc?.groupName ?? st.groupName ?? ''}
                          onChange={(e) => void onQuickGroupSync(st, e.target.value)}
                          className="px-2 py-1 text-[11px] bg-[#FBF9F5] border border-[#E5DDD0] rounded-md"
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
                          onClick={() => onOpenStudentAccessModal(st)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#D6CCB9] bg-white hover:border-[#8B1E24] text-[11px] font-semibold text-[#8B1E24] cursor-pointer"
                        >
                          <ShieldCheck className="w-3 h-3" />
                          <span>{acc ? 'პაროლი' : 'წვდომის გაცემა'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Assignments History & Per-Student Confirmations */}
          <div className="space-y-3">
            <h4 className="font-display text-sm font-bold text-[#1C1917]">
              გაგზავნილი მასალები და მოსწავლეთა დადასტურებები ({assignments.length})
            </h4>

            {assignments.length === 0 ? (
              <div className="bg-white border border-[#E5DDD0] rounded-xl p-8 text-center text-xs text-[#57534E]">
                მოსწავლეებისთვის დავალებები ან პრეზენტაციები ჯერ არ გაგზავნილა.
              </div>
            ) : (
              assignments.map((item) => {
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
                    className="bg-white border border-[#E5DDD0] rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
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

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAssignmentId(isExpanded ? null : item.id)
                          }
                          className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                            isExpanded
                              ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                              : 'bg-[#FBF9F5] text-[#1C1917] border-[#E5DDD0] hover:bg-[#F3EDE2]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {itemConfirmations.length} / {Math.max(targetedAccounts.length, itemConfirmations.length)}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRequestDeleteAssignment(item)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-red-50 cursor-pointer"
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
                          <div className="space-y-1.5">
                            {targetedAccounts.map((acc) => {
                              const conf = confByAccount.get(acc.id);
                              return (
                                <div
                                  key={acc.id}
                                  className="bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                                >
                                  <div>
                                    <span className="font-semibold text-[#1C1917]">
                                      {acc.displayName}
                                    </span>
                                    {acc.groupName && (
                                      <span className="ml-2 text-[11px] text-[#57534E]">
                                        ({acc.groupName})
                                      </span>
                                    )}
                                    {conf?.studentNote && (
                                      <p className="text-[11px] text-[#57534E] mt-0.5">
                                        კომენტარი: „{conf.studentNote}“
                                      </p>
                                    )}
                                  </div>
                                  {conf ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 shrink-0">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>
                                        {conf.status === 'completed'
                                          ? 'დამუშავებულია'
                                          : 'მიღებულია'}
                                      </span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-[#78716C] shrink-0">
                                      <Clock className="w-3.5 h-3.5" />
                                      <span>ჯერ არ დაუდასტურებია</span>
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
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
