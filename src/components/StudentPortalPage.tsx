import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Home,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  LogOut,
  MailQuestion,
  Menu,
  MessageSquare,
  Paperclip,
  Presentation,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  StudentAssignment,
  StudentAssignmentConfirmation,
  StudentAssignmentConfirmationStatus,
  StudentAssignmentType,
  StudentMessage,
  StudentPortalAccount,
} from '../types';
import {
  authenticateStudentPortal,
  changeStudentPortalPassword,
  clearStudentPortalSession,
  dropOrphanStudentFirebaseSession,
  forgetStudentPortalSessionMarker,
  confirmStudentAssignment,
  fetchStudentPortalAssignments,
  fetchStudentSentMessages,
  hasSavedStudentPortalSession,
  restoreStudentPortalSession,
  saveStudentPortalSession,
  sendStudentMessageToTeacher,
  submitStudentPasswordResetRequest,
} from '../services/studentPortalService';
import { buildDrivePreviewEmbedUrl } from '../services/driveChancelleryService';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { formatFirestoreUiError } from '../utils/firestoreErrors';
import {
  formatFileSizeLabel,
  getAttachmentSource,
  isImageAttachment,
  prepareStudentAttachment,
  STUDENT_ATTACHMENT_ACCEPT,
  StudentAttachmentPayload,
  triggerStudentAttachmentDownload,
} from '../utils/studentAttachments';
import { IMAGES } from '../data/initialContent';

interface StudentPortalPageProps {
  onBackHome: () => void;
  onShowToast?: (type: 'success' | 'error' | 'info', message: string) => void;
}

const ASSIGNMENT_TYPE_META: Record<
  StudentAssignmentType,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  document: { label: 'დოკუმენტი', icon: FileText },
  presentation: { label: 'პრეზენტაცია', icon: Presentation },
  homework: { label: 'საშინაო დავალება', icon: ClipboardList },
  message: { label: 'შეტყობინება', icon: MessageSquare },
};

function formatDateKa(val: unknown): string {
  if (!val) return '';
  let date: Date | null = null;
  if (val instanceof Date) {
    date = val;
  } else if (typeof val === 'object' && val !== null) {
    const ts = val as { toDate?: () => Date; toMillis?: () => number; seconds?: number };
    if (typeof ts.toDate === 'function') {
      try {
        date = ts.toDate();
      } catch {
        date = null;
      }
    }
    if (!date && typeof ts.toMillis === 'function') {
      try {
        date = new Date(ts.toMillis());
      } catch {
        date = null;
      }
    }
    if (!date && typeof ts.seconds === 'number') {
      date = new Date(ts.seconds * 1000);
    }
  } else if (typeof val === 'string' || typeof val === 'number') {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date || Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('ka-GE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getScopeLabel(item: StudentAssignment): string {
  if (item.targetScope === 'individual') {
    return item.targetStudentName
      ? `პირადი · ${item.targetStudentName}`
      : 'პირადი დავალება';
  }
  if (item.targetScope === 'group') {
    return item.targetGroup ? `ჯგუფი: ${item.targetGroup}` : 'ჯგუფური დავალება';
  }
  return 'ყველა მოსწავლისთვის';
}

export const StudentPortalPage: React.FC<StudentPortalPageProps> = ({
  onBackHome,
  onShowToast,
}) => {
  const [account, setAccount] = useState<StudentPortalAccount | null>(null);
  const [restoringSession, setRestoringSession] = useState(() => hasSavedStudentPortalSession());
  const [rememberMe, setRememberMe] = useState(true);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    setPhotoFailed(false);
  }, [account?.id, account?.photoUrl]);

  // PWA direct install state
  const { isInstallable, isStandalone, isIOS, install } = usePWAInstall();

  // Mobile/Tablet top slide-down drawer state + upward swipe gesture tracking
  const [menuOpen, setMenuOpen] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const dragStartYRef = useRef<number | null>(null);

  // Mobile/Tablet inline header search state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Login / Reset state
  const [authTab, setAuthTab] = useState<'login' | 'forgot'>('login');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Forgot password state
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotNote, setForgotNote] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSentMsg, setForgotSentMsg] = useState<string | null>(null);

  // Assignments & confirmations state
  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [confirmationsMap, setConfirmationsMap] = useState<
    Record<string, StudentAssignmentConfirmation>
  >({});
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [feedFilter, setFeedFilter] = useState<'all' | 'pending' | 'confirmed'>('all');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);

  // Reader bottom confirmation + optional file attachment state
  const [studentNoteInput, setStudentNoteInput] = useState('');
  const [confirmAttachment, setConfirmAttachment] = useState<StudentAttachmentPayload | null>(null);
  const [confirmAttachmentRemoved, setConfirmAttachmentRemoved] = useState(false);
  const [preparingConfirmAttachment, setPreparingConfirmAttachment] = useState(false);
  const [confirmingStatus, setConfirmingStatus] =
    useState<StudentAssignmentConfirmationStatus | null>(null);
  const confirmFileInputRef = useRef<HTMLInputElement>(null);

  // Student-to-teacher direct messages view state
  const [messagesViewOpen, setMessagesViewOpen] = useState(false);
  const [sentMessages, setSentMessages] = useState<StudentMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [msgAttachment, setMsgAttachment] = useState<StudentAttachmentPayload | null>(null);
  const [preparingMsgAttachment, setPreparingMsgAttachment] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
  const msgFileInputRef = useRef<HTMLInputElement>(null);

  // Change password modal state
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmNewPwd, setConfirmNewPwd] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  // Restore saved "Remember Me" student session on initial load
  useEffect(() => {
    let active = true;
    if (!hasSavedStudentPortalSession()) {
      void dropOrphanStudentFirebaseSession();
      setRestoringSession(false);
      return;
    }
    void restoreStudentPortalSession()
      .then((restored) => {
        if (!active || !restored) return;
        setAccount(restored);
        if (restored.mustChangePassword) {
          setShowChangePassword(true);
        }
      })
      .finally(() => {
        if (active) setRestoringSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (searchOpen) {
      const timer = window.setTimeout(() => searchInputRef.current?.focus(), 40);
      return () => window.clearTimeout(timer);
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!menuOpen) {
      setDragOffsetY(0);
      setIsDraggingSheet(false);
      dragStartYRef.current = null;
    }
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const loadAssignments = useCallback(
    async (activeAccount: StudentPortalAccount) => {
      setLoadingFeed(true);
      try {
        const res = await fetchStudentPortalAssignments(activeAccount);
        setAssignments(res.assignments);
        setConfirmationsMap(res.confirmationsByAssignmentId);
      } catch (err) {
        onShowToast?.(
          'error',
          formatFirestoreUiError(err, 'დავალებების ჩატვირთვა ვერ მოხერხდა.'),
        );
      } finally {
        setLoadingFeed(false);
      }
    },
    [onShowToast],
  );

  const loadSentMessages = useCallback(
    async (activeAccount: StudentPortalAccount) => {
      setLoadingMessages(true);
      try {
        const items = await fetchStudentSentMessages(activeAccount);
        setSentMessages(items);
      } catch (err) {
        onShowToast?.(
          'error',
          formatFirestoreUiError(err, 'გაგზავნილი შეტყობინებების ჩატვირთვა ვერ მოხერხდა.'),
        );
      } finally {
        setLoadingMessages(false);
      }
    },
    [onShowToast],
  );

  useEffect(() => {
    if (account) {
      void loadAssignments(account);
      void loadSentMessages(account);
    } else {
      setAssignments([]);
      setConfirmationsMap({});
      setSentMessages([]);
      setSelectedAssignmentId(null);
      setMessagesViewOpen(false);
      setSearchOpen(false);
      setSearchQuery('');
    }
  }, [account, loadAssignments, loadSentMessages]);

  const selectedAssignment = useMemo(
    () => assignments.find((a) => a.id === selectedAssignmentId) || null,
    [assignments, selectedAssignmentId],
  );

  useEffect(() => {
    setConfirmAttachment(null);
    setConfirmAttachmentRemoved(false);
    if (confirmFileInputRef.current) confirmFileInputRef.current.value = '';
    if (selectedAssignment) {
      const existing = confirmationsMap[selectedAssignment.id];
      setStudentNoteInput(existing?.studentNote || '');
    } else {
      setStudentNoteInput('');
    }
  }, [selectedAssignment, confirmationsMap]);

  // Direct 1-tap PWA installation without any instruction popups
  const handleDirectInstall = async () => {
    if (isInstallable) {
      try {
        const accepted = await install();
        if (accepted) {
          setMenuOpen(false);
          onShowToast?.('success', 'მოსწავლის პორტალი დაყენდა თქვენს მოწყობილობაზე!');
        }
      } catch {
        // Ignore cancelled prompt errors
      }
      return;
    }

    if (isIOS) {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: 'მოსწავლის პორტალი · ილია მართლის სკოლა',
            url: window.location.href,
          });
          setMenuOpen(false);
          return;
        } catch {
          // User cancelled share sheet
        }
      }
      onShowToast?.('info', 'Safari-ში დააჭირეთ Share → Add to Home Screen');
    }
  };

  // Top sheet upward swipe handlers
  const handleSheetTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    dragStartYRef.current = e.touches[0].clientY;
    setIsDraggingSheet(true);
  };

  const handleSheetTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const delta = e.touches[0].clientY - dragStartYRef.current;
    if (delta < 0) {
      setDragOffsetY(delta);
    } else {
      setDragOffsetY(0);
    }
  };

  const handleSheetTouchEnd = () => {
    setIsDraggingSheet(false);
    if (dragOffsetY < -50) {
      setMenuOpen(false);
    }
    setDragOffsetY(0);
    dragStartYRef.current = null;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const session = await authenticateStudentPortal(loginUsername, loginPassword);
      if (rememberMe) {
        await saveStudentPortalSession(session.account);
      } else {
        forgetStudentPortalSessionMarker();
      }
      setAccount(session.account);
      setLoginPassword('');
      if (session.account.mustChangePassword) {
        setShowChangePassword(true);
      }
      onShowToast?.('success', `მოგესალმებით, ${session.account.displayName}!`);
    } catch (err) {
      setAuthError(formatFirestoreUiError(err, 'შესვლა ვერ მოხერხდა.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setForgotSentMsg(null);
    setForgotLoading(true);
    try {
      await submitStudentPasswordResetRequest({
        username: forgotUsername,
        note: forgotNote,
      });
      setForgotSentMsg(
        'მოთხოვნა გაიგზავნა სკოლის ადმინისტრაციაში. მასწავლებელი მალე გადმოგცემთ ახალ დროებით პაროლს.',
      );
      setForgotNote('');
      onShowToast?.('success', 'პაროლის აღდგენის მოთხოვნა გაიგზავნა!');
    } catch (err) {
      setAuthError(formatFirestoreUiError(err, 'მოთხოვნის გაგზავნა ვერ მოხერხდა.'));
    } finally {
      setForgotLoading(false);
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    setPwdError(null);

    if (newPwd.length < 6) {
      setPwdError('ახალი პაროლი უნდა შეიცავდეს მინიმუმ 6 სიმბოლოს.');
      return;
    }
    if (newPwd !== confirmNewPwd) {
      setPwdError('ახალი პაროლები ერთმანეთს არ ემთხვევა.');
      return;
    }

    setChangingPwd(true);
    try {
      const updated = await changeStudentPortalPassword({
        accountId: account.id,
        currentPassword: currentPwd,
        newPassword: newPwd,
      });
      if (rememberMe || hasSavedStudentPortalSession()) {
        await saveStudentPortalSession(updated);
      }
      setAccount(updated);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmNewPwd('');
      setShowChangePassword(false);
      onShowToast?.('success', 'პაროლი წარმატებით შეიცვალა!');
    } catch (err) {
      setPwdError(formatFirestoreUiError(err, 'პაროლის შეცვლა ვერ მოხერხდა.'));
    } finally {
      setChangingPwd(false);
    }
  };

  const handlePickConfirmAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreparingConfirmAttachment(true);
    try {
      const prepared = await prepareStudentAttachment(file);
      setConfirmAttachment(prepared);
      setConfirmAttachmentRemoved(false);
      onShowToast?.('success', `ფაილი მიმაგრდა: ${prepared.name}`);
    } catch (err) {
      onShowToast?.(
        'error',
        err instanceof Error ? err.message : 'ფაილის მიმაგრება ვერ მოხერხდა.',
      );
    } finally {
      setPreparingConfirmAttachment(false);
      if (confirmFileInputRef.current) confirmFileInputRef.current.value = '';
    }
  };

  const handleConfirmAssignment = async (status: StudentAssignmentConfirmationStatus) => {
    if (!account || !selectedAssignment) return;
    setConfirmingStatus(status);
    try {
      const confirmation = await confirmStudentAssignment({
        assignmentId: selectedAssignment.id,
        account,
        status,
        studentNote: studentNoteInput,
        attachment: confirmAttachmentRemoved ? null : confirmAttachment || undefined,
      });
      setConfirmationsMap((prev) => ({
        ...prev,
        [selectedAssignment.id]: confirmation,
      }));
      setConfirmAttachment(null);
      setConfirmAttachmentRemoved(false);
      onShowToast?.(
        'success',
        status === 'completed'
          ? 'დადასტურდა: დავალება დამუშავებულია!'
          : 'დადასტურდა: მასალა მიღებულია!',
      );
    } catch (err) {
      onShowToast?.(
        'error',
        formatFirestoreUiError(err, 'დადასტურების შენახვა ვერ მოხერხდა.'),
      );
    } finally {
      setConfirmingStatus(null);
    }
  };

  const handlePickMsgAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreparingMsgAttachment(true);
    try {
      const prepared = await prepareStudentAttachment(file);
      setMsgAttachment(prepared);
      onShowToast?.('success', `ფაილი მიმაგრდა: ${prepared.name}`);
    } catch (err) {
      onShowToast?.(
        'error',
        err instanceof Error ? err.message : 'ფაილის მიმაგრება ვერ მოხერხდა.',
      );
    } finally {
      setPreparingMsgAttachment(false);
      if (msgFileInputRef.current) msgFileInputRef.current.value = '';
    }
  };

  const handleSendStudentMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    if (!msgBody.trim() && !msgAttachment) {
      onShowToast?.('error', 'ჩაწერეთ შეტყობინება ან მიამაგრეთ ფაილი მასწავლებლისთვის.');
      return;
    }
    setSendingMsg(true);
    try {
      const saved = await sendStudentMessageToTeacher({
        account,
        subject: msgSubject,
        message: msgBody,
        attachment: msgAttachment,
      });
      setSentMessages((prev) => [saved, ...prev.filter((m) => m.id !== saved.id)]);
      setMsgSubject('');
      setMsgBody('');
      setMsgAttachment(null);
      if (msgFileInputRef.current) msgFileInputRef.current.value = '';
      onShowToast?.('success', 'შეტყობინება წარმატებით გაეგზავნა მასწავლებელს!');
    } catch (err) {
      onShowToast?.(
        'error',
        formatFirestoreUiError(err, 'შეტყობინების გაგზავნა ვერ მოხერხდა.'),
      );
    } finally {
      setSendingMsg(false);
    }
  };

  const handleLogout = () => {
    clearStudentPortalSession();
    setMenuOpen(false);
    setAccount(null);
    setSelectedAssignmentId(null);
    setMessagesViewOpen(false);
    setShowChangePassword(false);
    setSearchOpen(false);
    setSearchQuery('');
    setCurrentPwd('');
    setNewPwd('');
    setConfirmNewPwd('');
  };

  const pendingCount = useMemo(
    () => assignments.filter((a) => !confirmationsMap[a.id]).length,
    [assignments, confirmationsMap],
  );

  const teacherRepliesCount = useMemo(
    () => sentMessages.filter((m) => Boolean(m.teacherReply?.trim())).length,
    [sentMessages],
  );

  const filteredAssignments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assignments.filter((item) => {
      if (feedFilter === 'pending' && confirmationsMap[item.id]) return false;
      if (feedFilter === 'confirmed' && !confirmationsMap[item.id]) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.message || '',
        item.authorName,
        item.targetGroup || '',
        item.driveFileName || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [assignments, confirmationsMap, feedFilter, searchQuery]);

  const showInstallAction = !isStandalone && (isInstallable || isIOS);

  const existingConf = selectedAssignment ? confirmationsMap[selectedAssignment.id] : undefined;
  const activeConfirmAttachmentName = confirmAttachmentRemoved
    ? ''
    : confirmAttachment?.name || existingConf?.attachmentName || '';
  const activeConfirmAttachmentSrc = confirmAttachmentRemoved
    ? ''
    : confirmAttachment?.url ||
      confirmAttachment?.dataUrl ||
      getAttachmentSource(existingConf || {});
  const activeConfirmAttachmentMime = confirmAttachmentRemoved
    ? ''
    : confirmAttachment?.mimeType || existingConf?.attachmentMimeType || '';
  const activeConfirmAttachmentSize = confirmAttachmentRemoved
    ? 0
    : confirmAttachment?.sizeBytes || existingConf?.attachmentSizeBytes || 0;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FBF9F5] text-[#1C1917] pb-[env(safe-area-inset-bottom)]">
      {/* =====================================================================
          MOBILE & TABLET HEADER (< lg): Hamburger | Title | Inline Search
         ===================================================================== */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-md border-b border-[#E5DDD0] pt-[env(safe-area-inset-top)]">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 min-h-[56px] py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="w-11 h-11 rounded-xl border border-[#E5DDD0] bg-white hover:border-[#8B1E24] flex items-center justify-center text-[#1C1917] transition-colors shrink-0 cursor-pointer"
              aria-label="მენიუს გახსნა"
            >
              <Menu className="w-5 h-5" />
            </button>

            {(!searchOpen || !account) && (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-white border border-[#C58B17]/70 overflow-hidden shrink-0 flex items-center justify-center">
                  <img
                    src={IMAGES.schoolCrest}
                    alt="ილია მართლის სკოლა"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <h1 className="font-display text-base sm:text-lg font-bold text-[#1C1917] truncate">
                  მოსწავლის პორტალი
                </h1>
              </div>
            )}
          </div>

          <div
            className={`flex items-center gap-2 ${searchOpen && account ? 'flex-1 justify-end' : 'shrink-0'}`}
          >
            {account ? (
              searchOpen ? (
                <div className="flex items-center gap-1.5 w-full max-w-md bg-white border border-[#8B1E24] rounded-xl px-3 min-h-[44px]">
                  <Search className="w-4 h-4 text-[#8B1E24] shrink-0" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (selectedAssignmentId) setSelectedAssignmentId(null);
                      if (messagesViewOpen) setMessagesViewOpen(false);
                    }}
                    placeholder="ძიება დავალებებში..."
                    className="w-full bg-transparent text-base sm:text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    aria-label="ძიების დახურვა"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#57534E] hover:text-[#1C1917] shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="ძიება"
                  title="ძიება"
                  className="w-11 h-11 rounded-xl border border-[#E5DDD0] bg-white hover:border-[#8B1E24] flex items-center justify-center text-[#1C1917] transition-colors shrink-0 cursor-pointer"
                >
                  <Search className="w-5 h-5" />
                </button>
              )
            ) : (
              showInstallAction && (
                <button
                  type="button"
                  onClick={() => void handleDirectInstall()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>დაყენება</span>
                </button>
              )
            )}
          </div>
        </div>
      </header>

      {/* =====================================================================
          DESKTOP HEADER (lg+): Classic Full Navigation Bar
         ===================================================================== */}
      <header className="hidden lg:block sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-md border-b border-[#E5DDD0] pt-[env(safe-area-inset-top)]">
        <div className="max-w-5xl mx-auto px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5DDD0] bg-white hover:border-[#8B1E24] text-xs font-semibold text-[#1C1917] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-[#8B1E24]" />
              <span>მთავარი გვერდი</span>
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-white border border-[#C58B17]/70 overflow-hidden shrink-0 flex items-center justify-center">
                <img
                  src={IMAGES.schoolCrest}
                  alt="ილია მართლის სკოლა"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-lg font-bold text-[#1C1917] leading-tight truncate">
                  მოსწავლის პორტალი
                </h1>
                <p className="text-xs text-[#57534E] truncate">
                  ილია მართლის სახელობის სამრევლო სკოლა
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {showInstallAction && (
              <button
                type="button"
                onClick={() => void handleDirectInstall()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#8B1E24]/10 hover:bg-[#8B1E24]/15 border border-[#8B1E24]/25 text-xs font-semibold text-[#8B1E24] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>დაყენება</span>
              </button>
            )}

            {account && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAssignmentId(null);
                    setMessagesViewOpen((prev) => !prev);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    messagesViewOpen
                      ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                      : 'border-[#E5DDD0] bg-white hover:border-[#8B1E24] text-[#1C1917]'
                  }`}
                >
                  <MessageSquare
                    className={`w-3.5 h-3.5 ${messagesViewOpen ? 'text-white' : 'text-[#8B1E24]'}`}
                  />
                  <span>მასწავლებელთან მიწერა</span>
                  {teacherRepliesCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                        messagesViewOpen
                          ? 'bg-white text-[#8B1E24]'
                          : 'bg-[#8B1E24]/10 text-[#8B1E24]'
                      }`}
                    >
                      {teacherRepliesCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void loadAssignments(account);
                    void loadSentMessages(account);
                  }}
                  title="განახლება"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5DDD0] bg-white hover:border-[#8B1E24] text-xs font-medium text-[#57534E] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingFeed ? 'animate-spin' : ''}`} />
                  <span>განახლება</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPwdError(null);
                    setShowChangePassword(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5DDD0] bg-white hover:border-[#8B1E24] text-xs font-medium text-[#1C1917] cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#8B1E24]" />
                  <span>პაროლის შეცვლა</span>
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F3EDE2] hover:bg-[#EAE1D2] text-xs font-semibold text-[#1C1917] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#8B1E24]" />
                  <span>გასვლა</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Top Slide-Down Hamburger Menu (Swipe Up to Dismiss) */}
      {menuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex flex-col items-center"
          role="dialog"
          aria-modal="true"
          aria-label="პორტალის მენიუ"
          onClick={() => setMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleSheetTouchStart}
            onTouchMove={handleSheetTouchMove}
            onTouchEnd={handleSheetTouchEnd}
            style={{
              transform: `translateY(${dragOffsetY}px)`,
              transition: isDraggingSheet ? 'none' : 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="w-full max-w-xl bg-white border-b border-x-0 sm:border-x border-[#E5DDD0] rounded-b-3xl shadow-xl pt-[env(safe-area-inset-top)] overflow-hidden touch-pan-x"
          >
            {/* Menu Top Row */}
            <div className="px-4 sm:px-6 pt-3.5 pb-3 flex items-center justify-between border-b border-[#F0EAE0]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-white border border-[#C58B17]/70 overflow-hidden shrink-0">
                  <img
                    src={IMAGES.schoolCrest}
                    alt="ილია მართლის სკოლა"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <span className="font-display text-base font-bold text-[#1C1917] truncate">
                  ილია მართლის სკოლა
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="მენიუს დახურვა"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#57534E] hover:bg-[#F3EDE2] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-4 sm:px-6 py-4 space-y-4 max-h-[78dvh] overflow-y-auto">
              {/* Student Card (Inside Mobile/Tablet Hamburger Menu) */}
              {account && (
                <div className="rounded-2xl bg-[#FBF9F5] border border-[#E5DDD0] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#8B1E24] border border-[#C58B17]/60 text-white flex items-center justify-center shrink-0">
                        {account.photoUrl && !photoFailed ? (
                          <img
                            src={account.photoUrl}
                            alt={account.displayName}
                            referrerPolicy="no-referrer"
                            onError={() => setPhotoFailed(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <UserCheck className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#8B1E24]">მოსწავლის ბარათი</p>
                        <p className="font-display text-lg font-bold text-[#1C1917] truncate leading-tight">
                          {account.displayName}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-[#57534E] shrink-0">
                      @{account.username}
                    </span>
                  </div>

                  <div className="pt-2.5 border-t border-[#E5DDD0] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#57534E] tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#8B1E24]" />
                      <span>{account.groupName || 'ჯგუფი არ არის მინიჭებული'}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>მასალები: {assignments.length}</span>
                    {pendingCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#8B1E24] font-semibold">ახალი: {pendingCount}</span>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Menu Action Links */}
              <div className="divide-y divide-[#F0EAE0]">
                {showInstallAction && (
                  <button
                    type="button"
                    onClick={() => void handleDirectInstall()}
                    className="w-full min-h-[48px] py-3 px-2 flex items-center justify-between gap-3 text-left text-sm font-semibold text-[#8B1E24] hover:bg-[#FBF9F5] rounded-xl transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <Download className="w-4 h-4 shrink-0" />
                      <span>აპლიკაციად დაყენება</span>
                    </span>
                  </button>
                )}

                {account && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setSelectedAssignmentId(null);
                        setMessagesViewOpen(true);
                      }}
                      className="w-full min-h-[48px] py-3 px-2 flex items-center justify-between gap-3 text-left text-sm font-semibold text-[#1C1917] hover:bg-[#FBF9F5] rounded-xl transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-3">
                        <MessageSquare className="w-4 h-4 text-[#8B1E24] shrink-0" />
                        <span>მასწავლებელთან მიწერა</span>
                      </span>
                      {sentMessages.length > 0 && (
                        <span className="text-xs font-semibold text-[#8B1E24] tabular-nums">
                          {sentMessages.length}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        void loadAssignments(account);
                        void loadSentMessages(account);
                      }}
                      className="w-full min-h-[48px] py-3 px-2 flex items-center gap-3 text-left text-sm font-medium text-[#1C1917] hover:bg-[#FBF9F5] rounded-xl transition-colors cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-4 h-4 text-[#57534E] shrink-0 ${loadingFeed ? 'animate-spin' : ''}`}
                      />
                      <span>მასალების განახლება</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setPwdError(null);
                        setShowChangePassword(true);
                      }}
                      className="w-full min-h-[48px] py-3 px-2 flex items-center gap-3 text-left text-sm font-medium text-[#1C1917] hover:bg-[#FBF9F5] rounded-xl transition-colors cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4 text-[#8B1E24] shrink-0" />
                      <span>პაროლის შეცვლა</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onBackHome();
                  }}
                  className="w-full min-h-[48px] py-3 px-2 flex items-center gap-3 text-left text-sm font-medium text-[#1C1917] hover:bg-[#FBF9F5] rounded-xl transition-colors cursor-pointer"
                >
                  <Home className="w-4 h-4 text-[#57534E] shrink-0" />
                  <span>მთავარ გვერდზე გადასვლა</span>
                </button>

                {account && (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full min-h-[48px] py-3 px-2 flex items-center gap-3 text-left text-sm font-semibold text-[#8B1E24] hover:bg-[#FDF2F2] rounded-xl transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>გასვლა</span>
                  </button>
                )}
              </div>
            </div>

            {/* Bottom Swipe-Up Handle */}
            <div className="pt-1 pb-3 flex flex-col items-center justify-center select-none">
              <div className="w-12 h-1.5 rounded-full bg-[#D6CCB9]" />
            </div>
          </div>
        </div>
      )}

      {/* Mobile & Tablet Only: Tabs Bar Below Header */}
      {account && !selectedAssignment && !messagesViewOpen && !restoringSession && (
        <div className="lg:hidden bg-[#FBF9F5] border-b border-[#E5DDD0]">
          <div className="max-w-5xl mx-auto px-3 sm:px-6 py-2.5">
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#EFE8DC] rounded-xl">
              {(
                [
                  { key: 'all', label: `ყველა (${assignments.length})` },
                  { key: 'pending', label: `ახალი (${pendingCount})` },
                  {
                    key: 'confirmed',
                    label: `შესრულ. (${assignments.length - pendingCount})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFeedFilter(tab.key)}
                  className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer truncate tabular-nums ${
                    feedFilter === tab.key
                      ? 'bg-white text-[#8B1E24] shadow-2xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 py-4 sm:py-7">
        {restoringSession && !account ? (
          <div className="max-w-md mx-auto my-8 bg-white rounded-2xl border border-[#E5DDD0] p-8 text-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#8B1E24] mx-auto" />
            <p className="font-display text-lg font-semibold text-[#1C1917]">
              იტვირთება მოსწავლის პორტალი...
            </p>
          </div>
        ) : !account ? (
          <div className="max-w-md mx-auto space-y-4">
            <div className="bg-white rounded-2xl border border-[#E5DDD0] overflow-hidden">
              <div className="p-5 sm:p-7 border-b border-[#E5DDD0] bg-[#F4EFE6]/60">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="w-11 h-11 rounded-xl bg-[#8B1E24] text-white flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  {showInstallAction && (
                    <button
                      type="button"
                      onClick={() => void handleDirectInstall()}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>აპლიკაციად დაყენება</span>
                    </button>
                  )}
                </div>

                <h2 className="font-display text-2xl font-bold text-[#1C1917]">
                  მოსწავლის პორტალი
                </h2>
                <p className="text-sm text-[#57534E] mt-1.5 leading-relaxed">
                  გაეცანით მასწავლებლის გამოგზავნილ პრეზენტაციებს, დოკუმენტებსა და დავალებებს,
                  დაადასტურეთ შესრულება და მისწერეთ მასწავლებელს.
                </p>

                <div className="grid grid-cols-2 gap-2 mt-5 p-1 bg-[#E5DDD0]/50 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('login');
                      setAuthError(null);
                    }}
                    className={`min-h-[42px] py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      authTab === 'login'
                        ? 'bg-white text-[#8B1E24] shadow-2xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    შესვლა
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('forgot');
                      setAuthError(null);
                    }}
                    className={`min-h-[42px] py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      authTab === 'forgot'
                        ? 'bg-white text-[#8B1E24] shadow-2xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    პაროლი დამავიწყდა
                  </button>
                </div>
              </div>

              <div className="p-5 sm:p-7">
                {authError && (
                  <div className="mb-4 p-3 rounded-xl bg-[#FDF2F2] border border-[#F5C2C4] text-xs text-[#8B1E24] font-medium">
                    {authError}
                  </div>
                )}

                {authTab === 'login' ? (
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                        შესაყვანი სახელი (ადმინისტრაციის მიერ მოცემული)
                      </label>
                      <input
                        type="text"
                        required
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        value={loginUsername}
                        onChange={(e) => setLoginUsername(e.target.value)}
                        placeholder="მაგ: nino.beridze"
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] focus:bg-white focus:border-[#8B1E24] focus:outline-none text-base sm:text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                        პაროლი
                      </label>
                      <div className="relative">
                        <input
                          type={showLoginPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="შეიყვანეთ პაროლი"
                          className="w-full min-h-[44px] px-3.5 py-2.5 pr-12 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] focus:bg-white focus:border-[#8B1E24] focus:outline-none text-base sm:text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPassword((prev) => !prev)}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                          aria-label="პაროლის ჩვენება"
                        >
                          {showLoginPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <label className="flex items-start gap-3 min-h-[44px] p-3 rounded-xl bg-[#FBF9F5] border border-[#E5DDD0] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#8B1E24] shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="block text-xs font-semibold text-[#1C1917]">
                          დამიმახსოვრე ამ მოწყობილობაზე
                        </span>
                        <span className="block text-[11px] text-[#57534E] mt-0.5">
                          გვერდის გადატვირთვისას ხელახალი შესვლა აღარ დაგჭირდებათ
                        </span>
                      </div>
                    </label>

                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{authLoading ? 'მოწმდება...' : 'პორტალში შესვლა'}</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleForgotSubmit} className="space-y-4">
                    {forgotSentMsg && (
                      <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 leading-relaxed">
                        {forgotSentMsg}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                        თქვენი შესაყვანი სახელი
                      </label>
                      <input
                        type="text"
                        required
                        autoCapitalize="none"
                        autoCorrect="off"
                        value={forgotUsername}
                        onChange={(e) => setForgotUsername(e.target.value)}
                        placeholder="მაგ: nino.beridze"
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] focus:bg-white focus:border-[#8B1E24] focus:outline-none text-base sm:text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                        დამატებითი შეტყობინება მასწავლებლისთვის (არასავალდებულო)
                      </label>
                      <textarea
                        rows={3}
                        maxLength={300}
                        value={forgotNote}
                        onChange={(e) => setForgotNote(e.target.value)}
                        placeholder="მაგ: მშობლის სახელი ან საკონტაქტო კომენტარი..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] focus:bg-white focus:border-[#8B1E24] focus:outline-none text-base sm:text-sm resize-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <MailQuestion className="w-4 h-4" />
                      <span>
                        {forgotLoading
                          ? 'იგზავნება...'
                          : 'დროებითი პაროლის მოთხოვნის გაგზავნა'}
                      </span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        ) : messagesViewOpen ? (
          /* =====================================================================
             STUDENT-TO-TEACHER MESSAGING VIEW (1-Level Section Cards)
             ===================================================================== */
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Section Card 1: Compose Message + Optional File Attachment */}
            <section className="bg-white rounded-2xl border border-[#E5DDD0] p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F0EAE0]">
                <button
                  type="button"
                  onClick={() => setMessagesViewOpen(false)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] pr-2 text-sm font-semibold text-[#8B1E24] hover:text-[#70161B] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>უკან დავალებებში</span>
                </button>
                <span className="text-xs text-[#57534E]">
                  {account.displayName}
                  {account.groupName ? ` · ${account.groupName}` : ''}
                </span>
              </div>

              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
                  მასწავლებელთან მიწერა
                </h2>
                <p className="text-xs sm:text-sm text-[#57534E] mt-1">
                  გაუგზავნეთ შეტყობინება მასწავლებელს და სურვილისამებრ მიამაგრეთ ფოტო ან დოკუმენტი.
                </p>
              </div>

              <form onSubmit={handleSendStudentMessage} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                    თემა (არასავალდებულო)
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    value={msgSubject}
                    onChange={(e) => setMsgSubject(e.target.value)}
                    placeholder="მაგ: შესრულებული დავალება ან კითხვა გაკვეთილზე"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] focus:bg-white focus:border-[#8B1E24] focus:outline-none text-base sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                    შეტყობინება მასწავლებლისთვის
                  </label>
                  <textarea
                    rows={4}
                    maxLength={4000}
                    value={msgBody}
                    onChange={(e) => setMsgBody(e.target.value)}
                    placeholder="დაწერეთ ტექსტი მასწავლებლისთვის..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] focus:bg-white focus:border-[#8B1E24] focus:outline-none text-base sm:text-sm resize-y"
                  />
                </div>

                {/* Attach File Only (Images & Documents — No File Creation) */}
                <div className="space-y-2">
                  <input
                    ref={msgFileInputRef}
                    type="file"
                    accept={STUDENT_ATTACHMENT_ACCEPT}
                    onChange={(e) => void handlePickMsgAttachment(e)}
                    className="hidden"
                  />

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={preparingMsgAttachment || sendingMsg}
                      onClick={() => msgFileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] hover:border-[#8B1E24] text-xs font-semibold text-[#1C1917] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {preparingMsgAttachment ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#8B1E24]" />
                      ) : (
                        <Paperclip className="w-4 h-4 text-[#8B1E24]" />
                      )}
                      <span>
                        {preparingMsgAttachment
                          ? 'ფაილი მუშავდება...'
                          : 'სურათის ან დოკუმენტის მიმაგრება'}
                      </span>
                    </button>
                    <span className="text-[11px] text-[#78716C]">
                      სურათი ან PDF / Word / PPT დოკუმენტი (მაქს. 480 KB დოკუმენტისთვის)
                    </span>
                  </div>

                  {msgAttachment && (
                    <div className="flex items-center justify-between gap-2.5 pt-1 text-xs text-[#1C1917]">
                      <div className="flex items-center gap-2 min-w-0">
                        {isImageAttachment(msgAttachment.mimeType, msgAttachment.name) ? (
                          <ImageIcon className="w-4 h-4 text-[#8B1E24] shrink-0" />
                        ) : (
                          <FileText className="w-4 h-4 text-[#8B1E24] shrink-0" />
                        )}
                        <span className="font-medium truncate">{msgAttachment.name}</span>
                        {msgAttachment.sizeBytes > 0 && (
                          <span className="text-[#78716C] shrink-0">
                            ({formatFileSizeLabel(msgAttachment.sizeBytes)})
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMsgAttachment(null);
                          if (msgFileInputRef.current) msgFileInputRef.current.value = '';
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B1E24] hover:underline shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>მოხსნა</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="pt-1 flex justify-end">
                  <button
                    type="submit"
                    disabled={sendingMsg || preparingMsgAttachment}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {sendingMsg ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>{sendingMsg ? 'იგზავნება...' : 'გაგზავნა მასწავლებელთან'}</span>
                  </button>
                </div>
              </form>
            </section>

            {/* Section Card 2: Sent Messages & Teacher Replies */}
            <section className="bg-white rounded-2xl border border-[#E5DDD0] p-4 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F0EAE0]">
                <h3 className="font-display text-lg font-bold text-[#1C1917]">
                  ჩემი გაგზავნილი შეტყობინებები ({sentMessages.length})
                </h3>
                <button
                  type="button"
                  onClick={() => void loadSentMessages(account)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-[#FBF9F5] hover:border-[#8B1E24] text-xs font-medium text-[#57534E] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingMessages ? 'animate-spin' : ''}`} />
                  <span>განახლება</span>
                </button>
              </div>

              {loadingMessages && sentMessages.length === 0 ? (
                <p className="text-sm text-[#57534E] py-4 text-center">იტვირთება...</p>
              ) : sentMessages.length === 0 ? (
                <p className="text-sm text-[#57534E] py-4 text-center">
                  ჯერ არ გაგიგზავნიათ შეტყობინება მასწავლებელთან.
                </p>
              ) : (
                <div className="divide-y divide-[#F0EAE0]">
                  {sentMessages.map((msg) => {
                    const attSrc = getAttachmentSource(msg);
                    const isImg = isImageAttachment(msg.attachmentMimeType, msg.attachmentName, attSrc);
                    return (
                      <div key={msg.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="font-display text-base font-bold text-[#1C1917]">
                            {msg.subject}
                          </h4>
                          <div className="flex items-center gap-2 text-xs">
                            {formatDateKa(msg.createdAt) && (
                              <span className="text-[#78716C]">{formatDateKa(msg.createdAt)}</span>
                            )}
                            <span
                              className={`font-semibold ${
                                msg.teacherReply
                                  ? 'text-emerald-700'
                                  : msg.status === 'read'
                                    ? 'text-[#1C1917]'
                                    : 'text-[#8B1E24]'
                              }`}
                            >
                              {msg.teacherReply
                                ? 'პასუხგაცემული'
                                : msg.status === 'read'
                                  ? 'მასწავლებელმა ნახა'
                                  : 'გაგზავნილია'}
                            </span>
                          </div>
                        </div>

                        {msg.message && (
                          <p className="text-sm text-[#1C1917] leading-relaxed whitespace-pre-wrap">
                            {msg.message}
                          </p>
                        )}

                        {msg.attachmentName && attSrc && (
                          <div className="space-y-2">
                            {isImg && (
                              <a
                                href={attSrc}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block max-w-xs overflow-hidden rounded-xl border border-[#E5DDD0]"
                              >
                                <img
                                  src={attSrc}
                                  alt={msg.attachmentName}
                                  className="max-h-56 w-auto object-contain bg-[#FBF9F5]"
                                />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => triggerStudentAttachmentDownload(msg)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B1E24] hover:underline cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{msg.attachmentName}</span>
                              {msg.attachmentSizeBytes ? (
                                <span className="text-[#78716C] font-normal">
                                  ({formatFileSizeLabel(msg.attachmentSizeBytes)})
                                </span>
                              ) : null}
                            </button>
                          </div>
                        )}

                        {msg.teacherReply && (
                          <div className="mt-2 pl-3.5 py-2 border-l-3 border-[#8B1E24] bg-[#FBF9F5] space-y-1">
                            <p className="text-xs font-semibold text-[#8B1E24]">
                              მასწავლებლის პასუხი:
                            </p>
                            <p className="text-sm text-[#1C1917] whitespace-pre-wrap leading-relaxed">
                              {msg.teacherReply}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ) : selectedAssignment ? (
          /* =====================================================================
             OPENED ASSIGNMENT / MESSAGE READER VIEW (1-Level Section Cards)
             ===================================================================== */
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Section Card 1: Back Bar, Metadata, Title & Unboxed Message */}
            <section className="bg-white rounded-2xl border border-[#E5DDD0] p-4 sm:p-6 space-y-4">
              <div className="pb-3.5 border-b border-[#F0EAE0] flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedAssignmentId(null)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] pr-2 text-sm font-semibold text-[#8B1E24] hover:text-[#70161B] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>უკან სიაში</span>
                </button>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                  <span>{getScopeLabel(selectedAssignment)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedAssignment.authorName}</span>
                  {selectedAssignment.dueDate && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#8B1E24]">
                        ვადა: {selectedAssignment.dueDate}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#8B1E24]">
                  {ASSIGNMENT_TYPE_META[selectedAssignment.assignmentType].label}
                  {formatDateKa(selectedAssignment.createdAt)
                    ? ` · ${formatDateKa(selectedAssignment.createdAt)}`
                    : ''}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917] leading-snug text-balance">
                  {selectedAssignment.title}
                </h2>
              </div>

              {selectedAssignment.message && (
                <p className="text-sm sm:text-base text-[#1C1917] leading-relaxed whitespace-pre-wrap">
                  {selectedAssignment.message}
                </p>
              )}
            </section>

            {/* Section Card 2: Drive File Preview (if attached by teacher) */}
            {selectedAssignment.driveFileId && (
              <section className="bg-white rounded-2xl border border-[#E5DDD0] p-4 sm:p-6 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] min-w-0">
                    <FileText className="w-4 h-4 text-[#8B1E24] shrink-0" />
                    <span className="truncate">
                      {selectedAssignment.driveFileName || 'მიმაგრებული მასალა'}
                    </span>
                  </div>
                  {selectedAssignment.driveWebViewLink && (
                    <a
                      href={selectedAssignment.driveWebViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] hover:border-[#8B1E24] text-xs font-semibold text-[#1C1917] transition-colors w-full sm:w-auto"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#8B1E24]" />
                      <span>გახსნა Drive-ში</span>
                    </a>
                  )}
                </div>

                <iframe
                  src={buildDrivePreviewEmbedUrl(
                    selectedAssignment.driveFileId,
                    selectedAssignment.driveMimeType,
                  )}
                  title={selectedAssignment.driveFileName || selectedAssignment.title}
                  className="w-full h-[54dvh] sm:h-[62dvh] min-h-[320px] sm:min-h-[440px] rounded-xl border border-[#E5DDD0] bg-[#FBF9F5]"
                  allow="autoplay"
                />
              </section>
            )}

            {/* Section Card 3: Student Reply, Optional File Attachment & Confirmation */}
            <section className="bg-white rounded-2xl border border-[#E5DDD0] p-4 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#1C1917]">
                    გაცნობისა და შესრულების დადასტურება
                  </h3>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    დავალების შესრულების შემდეგ დააფიქსირეთ სტატუსი და სურვილისამებრ მიამაგრეთ
                    ფაილი.
                  </p>
                </div>
                {existingConf && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 self-start sm:self-center">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {existingConf.status === 'completed'
                        ? 'დამუშავებულია'
                        : 'მიღებულია / გავეცანი'}
                      {formatDateKa(existingConf.updatedAt)
                        ? ` · ${formatDateKa(existingConf.updatedAt)}`
                        : ''}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  კომენტარი მასწავლებლისთვის (არასავალდებულო)
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={studentNoteInput}
                  onChange={(e) => setStudentNoteInput(e.target.value)}
                  placeholder="მაგ: წავიკითხე ტექსტი, დავალება შესრულებულია..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] focus:bg-white focus:border-[#8B1E24] focus:outline-none text-base sm:text-sm resize-none"
                />
              </div>

              {/* Optional Attachment Picker on Confirmation (Attach Existing Image or Document Only) */}
              <div className="space-y-2">
                <input
                  ref={confirmFileInputRef}
                  type="file"
                  accept={STUDENT_ATTACHMENT_ACCEPT}
                  onChange={(e) => void handlePickConfirmAttachment(e)}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={preparingConfirmAttachment || confirmingStatus !== null}
                    onClick={() => confirmFileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] hover:border-[#8B1E24] text-xs font-semibold text-[#1C1917] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {preparingConfirmAttachment ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#8B1E24]" />
                    ) : (
                      <Paperclip className="w-4 h-4 text-[#8B1E24]" />
                    )}
                    <span>
                      {preparingConfirmAttachment
                        ? 'ფაილი მუშავდება...'
                        : activeConfirmAttachmentName
                          ? 'ფაილის შეცვლა'
                          : 'ფოტოს ან დოკუმენტის მიმაგრება'}
                    </span>
                  </button>
                  <span className="text-[11px] text-[#78716C]">არასავალდებულო</span>
                </div>

                {activeConfirmAttachmentName && (
                  <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      {isImageAttachment(
                        activeConfirmAttachmentMime,
                        activeConfirmAttachmentName,
                        activeConfirmAttachmentSrc,
                      ) ? (
                        <ImageIcon className="w-4 h-4 text-[#8B1E24] shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 text-[#8B1E24] shrink-0" />
                      )}
                      {activeConfirmAttachmentSrc ? (
                        <a
                          href={activeConfirmAttachmentSrc}
                          download={activeConfirmAttachmentName}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#8B1E24] hover:underline truncate"
                        >
                          {activeConfirmAttachmentName}
                        </a>
                      ) : (
                        <span className="font-medium text-[#1C1917] truncate">
                          {activeConfirmAttachmentName}
                        </span>
                      )}
                      {activeConfirmAttachmentSize > 0 && (
                        <span className="text-[#78716C] shrink-0">
                          ({formatFileSizeLabel(activeConfirmAttachmentSize)})
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setConfirmAttachment(null);
                        setConfirmAttachmentRemoved(true);
                        if (confirmFileInputRef.current) confirmFileInputRef.current.value = '';
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B1E24] hover:underline self-start sm:self-center cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>ფაილის მოხსნა</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
                <button
                  type="button"
                  disabled={confirmingStatus !== null || preparingConfirmAttachment}
                  onClick={() => void handleConfirmAssignment('acknowledged')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl border border-[#8B1E24] bg-white hover:bg-[#FDF2F2] text-[#8B1E24] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {confirmingStatus === 'acknowledged' ? 'ინახება...' : 'მივიღე / გავეცანი'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={confirmingStatus !== null || preparingConfirmAttachment}
                  onClick={() => void handleConfirmAssignment('completed')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {confirmingStatus === 'completed'
                      ? 'ინახება...'
                      : 'დავამუშავე / შევასრულე'}
                  </span>
                </button>
              </div>
            </section>
          </div>
        ) : (
          /* =====================================================================
             ASSIGNMENTS FEED (Desktop preserves original Card + Tabs; Mobile/Tablet stays compact)
             ===================================================================== */
          <div className="space-y-4 lg:space-y-5">
            {account.mustChangePassword && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <KeyRound className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-amber-950">
                      გთხოვთ შეცვალოთ დროებითი პაროლი
                    </p>
                    <p className="text-xs text-amber-800 mt-0.5">
                      უსაფრთხოებისთვის დააყენეთ თქვენი პირადი პაროლი.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowChangePassword(true)}
                  className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl bg-amber-800 hover:bg-amber-900 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  პაროლის შეცვლა
                </button>
              </div>
            )}

            {/* Desktop Only: Original Student Card & Stats Summary + Classic Filter & Search Bar */}
            <div className="hidden lg:block space-y-5">
              <div className="bg-white rounded-2xl border border-[#E5DDD0] p-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#8B1E24] border-2 border-[#C58B17]/60 text-white flex items-center justify-center shrink-0">
                    {account.photoUrl && !photoFailed ? (
                      <img
                        src={account.photoUrl}
                        alt={account.displayName}
                        referrerPolicy="no-referrer"
                        onError={() => setPhotoFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <UserCheck className="w-7 h-7" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-2xl font-bold text-[#1C1917] truncate">
                      {account.displayName}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] mt-1">
                      <span className="font-mono">@{account.username}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#8B1E24]">
                        <Users className="w-3.5 h-3.5" />
                        <span>{account.groupName || 'ჯგუფი არ არის მინიჭებული'}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-6 shrink-0 tabular-nums">
                  <div className="text-center">
                    <p className="text-xs text-[#57534E]">სულ მასალა</p>
                    <p className="font-display text-2xl font-bold text-[#1C1917]">
                      {assignments.length}
                    </p>
                  </div>
                  <div className="h-8 w-px bg-[#E5DDD0]" />
                  <div className="text-center">
                    <p className="text-xs text-[#57534E]">ახალი</p>
                    <p className="font-display text-2xl font-bold text-[#8B1E24]">
                      {pendingCount}
                    </p>
                  </div>
                  <div className="h-8 w-px bg-[#E5DDD0]" />
                  <div className="text-center">
                    <p className="text-xs text-[#57534E]">დადასტურებული</p>
                    <p className="font-display text-2xl font-bold text-emerald-700">
                      {assignments.length - pendingCount}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#E5DDD0] p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {(
                    [
                      { key: 'all', label: `ყველა (${assignments.length})` },
                      { key: 'pending', label: `ახალი (${pendingCount})` },
                      {
                        key: 'confirmed',
                        label: `დადასტურებული (${assignments.length - pendingCount})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setFeedFilter(tab.key)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                        feedFilter === tab.key
                          ? 'bg-[#8B1E24] text-white'
                          : 'bg-[#FBF9F5] border border-[#E5DDD0] text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="relative w-72">
                    <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ძიება დავალებებში..."
                      className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] focus:bg-white focus:border-[#8B1E24] focus:outline-none text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile & Tablet Only: Slim Direct Action Row to Message Teacher / Attach File */}
            <div className="lg:hidden">
              <button
                type="button"
                onClick={() => setMessagesViewOpen(true)}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-white border border-[#E5DDD0] hover:border-[#8B1E24] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <MessageSquare className="w-4 h-4 text-[#8B1E24] shrink-0" />
                  <span className="text-xs sm:text-sm font-semibold text-[#1C1917] truncate">
                    მასწავლებელთან მიწერა / ფაილის გაგზავნა
                  </span>
                </span>
                <span className="text-xs font-semibold text-[#8B1E24] shrink-0">
                  {sentMessages.length > 0 ? `(${sentMessages.length}) →` : 'გახსნა →'}
                </span>
              </button>
            </div>

            {loadingFeed ? (
              <div className="bg-white rounded-2xl border border-[#E5DDD0] p-12 text-center text-sm text-[#57534E]">
                იტვირთება დავალებები და მასალები...
              </div>
            ) : filteredAssignments.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E5DDD0] p-10 sm:p-12 text-center space-y-2">
                <BookOpen className="w-8 h-8 text-[#C58B17] mx-auto" />
                <p className="font-display text-lg font-semibold text-[#1C1917]">
                  {searchQuery.trim()
                    ? 'ძიების მიხედვით მასალა ვერ მოიძებნა'
                    : 'ამ განყოფილებაში მასალები ჯერ არ არის'}
                </p>
                <p className="text-xs text-[#57534E]">
                  {searchQuery.trim()
                    ? 'სცადეთ სხვა საძიებო სიტყვა ან გაასუფთავეთ ძიება.'
                    : 'როგორც კი მასწავლებელი გამოგიგზავნით დავალებას, აქ გამოჩნდება.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                {filteredAssignments.map((item) => {
                  const TypeIcon = ASSIGNMENT_TYPE_META[item.assignmentType].icon;
                  const conf = confirmationsMap[item.id];
                  return (
                    <article
                      key={item.id}
                      onClick={() => setSelectedAssignmentId(item.id)}
                      className="bg-white rounded-2xl border border-[#E5DDD0] hover:border-[#8B1E24] active:scale-[0.99] p-4 sm:p-5 cursor-pointer transition-all flex flex-col justify-between gap-3.5"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#8B1E24]">
                            <TypeIcon className="w-3.5 h-3.5" />
                            <span>{ASSIGNMENT_TYPE_META[item.assignmentType].label}</span>
                          </span>
                          {conf ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{conf.status === 'completed' ? 'შესრულებული' : 'გაცნობილი'}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                              <Clock className="w-3.5 h-3.5" />
                              <span>ახალი</span>
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="font-display text-lg font-bold text-[#1C1917] leading-snug">
                            {item.title}
                          </h3>
                          {item.message && (
                            <p className="text-xs text-[#57534E] mt-1 line-clamp-2 leading-relaxed">
                              {item.message}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-[#F4EFE6] flex items-center justify-between gap-2 text-xs text-[#57534E]">
                        <div className="truncate">
                          <span>{getScopeLabel(item)}</span>
                          {item.dueDate && (
                            <span className="ml-2 text-[#8B1E24] font-medium">
                              · ვადა: {item.dueDate}
                            </span>
                          )}
                        </div>
                        <span className="font-semibold text-[#8B1E24] shrink-0">წაკითხვა →</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Change Password Modal */}
      {showChangePassword && account && (
        <div className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl border-t sm:border border-[#E5DDD0] max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl max-h-[92dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-xl font-bold text-[#1C1917]">პაროლის შეცვლა</h3>
              <button
                type="button"
                onClick={() => setShowChangePassword(false)}
                className="min-h-[38px] px-3 rounded-lg text-xs font-semibold text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EDE2] cursor-pointer"
              >
                დახურვა
              </button>
            </div>

            {pwdError && (
              <div className="p-3 rounded-xl bg-[#FDF2F2] border border-[#F5C2C4] text-xs text-[#8B1E24] font-medium">
                {pwdError}
              </div>
            )}

            <form onSubmit={handleChangePasswordSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                  მიმდინარე (ან დროებითი) პაროლი
                </label>
                <input
                  type="password"
                  required
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D6CCB9] text-base sm:text-sm focus:border-[#8B1E24] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                  ახალი პაროლი (მინიმუმ 6 სიმბოლო)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D6CCB9] text-base sm:text-sm focus:border-[#8B1E24] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                  გაიმეორეთ ახალი პაროლი
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmNewPwd}
                  onChange={(e) => setConfirmNewPwd(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D6CCB9] text-base sm:text-sm focus:border-[#8B1E24] focus:outline-none"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowChangePassword(false)}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl border border-[#D6CCB9] text-xs font-semibold text-[#57534E] cursor-pointer"
                >
                  გაუქმება
                </button>
                <button
                  type="submit"
                  disabled={changingPwd}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {changingPwd ? 'ინახება...' : 'ახალი პაროლის შენახვა'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
