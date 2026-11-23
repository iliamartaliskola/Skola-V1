import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  GraduationCap,
  KeyRound,
  Loader2,
  LogOut,
  MailQuestion,
  MessageSquare,
  MoreVertical,
  Presentation,
  RefreshCw,
  Send,
  Share,
  ShieldCheck,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import {
  StudentAssignment,
  StudentAssignmentConfirmation,
  StudentAssignmentConfirmationStatus,
  StudentAssignmentType,
  StudentPortalAccount,
} from '../types';
import {
  authenticateStudentPortal,
  changeStudentPortalPassword,
  clearStudentPortalSession,
  confirmStudentAssignment,
  fetchStudentPortalAssignments,
  hasSavedStudentPortalSession,
  restoreStudentPortalSession,
  saveStudentPortalSession,
  submitStudentPasswordResetRequest,
} from '../services/studentPortalService';
import { buildDrivePreviewEmbedUrl } from '../services/driveChancelleryService';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { formatFirestoreUiError } from '../utils/firestoreErrors';
import { IMAGES } from '../data/initialContent';

interface StudentPortalPageProps {
  onBackHome: () => void;
  onShowToast?: (type: 'success' | 'error' | 'info', message: string) => void;
}

const INSTALL_BANNER_DISMISSED_KEY = 'ilia_student_pwa_banner_dismissed_v1';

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
      ? `ინდივიდუალური · ${item.targetStudentName}`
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

  // PWA Install State (scoped specifically for /moswavle standalone app)
  const { isInstallable, isStandalone, isIOS, isAndroid, promptManifestHref, install } =
    usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [installBannerDismissed, setInstallBannerDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(INSTALL_BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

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

  // Reader bottom confirmation state
  const [studentNoteInput, setStudentNoteInput] = useState('');
  const [confirmingStatus, setConfirmingStatus] =
    useState<StudentAssignmentConfirmationStatus | null>(null);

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

  useEffect(() => {
    if (account) {
      void loadAssignments(account);
    } else {
      setAssignments([]);
      setConfirmationsMap({});
      setSelectedAssignmentId(null);
    }
  }, [account, loadAssignments]);

  const selectedAssignment = useMemo(
    () => assignments.find((a) => a.id === selectedAssignmentId) || null,
    [assignments, selectedAssignmentId],
  );

  useEffect(() => {
    if (selectedAssignment) {
      const existing = confirmationsMap[selectedAssignment.id];
      setStudentNoteInput(existing?.studentNote || '');
    } else {
      setStudentNoteInput('');
    }
  }, [selectedAssignment, confirmationsMap]);

  const canDirectInstallStudentApp =
    isInstallable && promptManifestHref === '/student-manifest.webmanifest';

  const handleInstallClick = async () => {
    if (canDirectInstallStudentApp) {
      const accepted = await install();
      if (accepted) {
        onShowToast?.('success', 'მოსწავლის პორტალი დაყენდა თქვენს მოწყობილობაზე!');
      }
      return;
    }
    setShowInstallGuide(true);
  };

  const dismissInstallBanner = () => {
    setInstallBannerDismissed(true);
    try {
      window.localStorage.setItem(INSTALL_BANNER_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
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
        clearStudentPortalSession();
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

  const handleConfirmAssignment = async (status: StudentAssignmentConfirmationStatus) => {
    if (!account || !selectedAssignment) return;
    setConfirmingStatus(status);
    try {
      const confirmation = await confirmStudentAssignment({
        assignmentId: selectedAssignment.id,
        account,
        status,
        studentNote: studentNoteInput,
      });
      setConfirmationsMap((prev) => ({
        ...prev,
        [selectedAssignment.id]: confirmation,
      }));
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

  const handleLogout = () => {
    clearStudentPortalSession();
    setAccount(null);
    setSelectedAssignmentId(null);
    setShowChangePassword(false);
    setCurrentPwd('');
    setNewPwd('');
    setConfirmNewPwd('');
  };

  const pendingCount = useMemo(
    () => assignments.filter((a) => !confirmationsMap[a.id]).length,
    [assignments, confirmationsMap],
  );

  const filteredAssignments = useMemo(() => {
    if (feedFilter === 'pending') {
      return assignments.filter((a) => !confirmationsMap[a.id]);
    }
    if (feedFilter === 'confirmed') {
      return assignments.filter((a) => Boolean(confirmationsMap[a.id]));
    }
    return assignments;
  }, [assignments, confirmationsMap, feedFilter]);

  const needReloadForCleanStudentPrompt =
    !isStandalone &&
    !canDirectInstallStudentApp &&
    isInstallable &&
    promptManifestHref !== '/student-manifest.webmanifest';

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FBF9F5] text-[#1C1917] pb-[env(safe-area-inset-bottom)]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur border-b border-[#E5DDD0] pt-[env(safe-area-inset-top)]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 min-h-[64px] py-2 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-white hover:border-[#8B1E24] text-xs font-semibold text-[#1C1917] transition-colors shrink-0 cursor-pointer"
              title="მთავარ გვერდზე"
              aria-label="მთავარ გვერდზე"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">მთავარ გვერდზე</span>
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
                <p className="text-[10px] sm:text-[11px] uppercase tracking-wider font-semibold text-[#8B1E24] truncate">
                  ილია მართლის სკოლა
                </p>
                <h1 className="font-display text-sm sm:text-lg font-bold text-[#1C1917] truncate leading-tight">
                  მოსწავლის პორტალი
                </h1>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!isStandalone && (
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#8B1E24]/30 bg-white hover:bg-[#FDF2F2] text-xs font-semibold text-[#8B1E24] transition-colors cursor-pointer"
                title="პორტალის დაყენება ტელეფონზე ან პლანშეტზე"
              >
                {canDirectInstallStudentApp ? (
                  <Download className="w-4 h-4 shrink-0" />
                ) : (
                  <Smartphone className="w-4 h-4 shrink-0" />
                )}
                <span className="hidden xs:inline sm:inline">
                  {canDirectInstallStudentApp ? 'აპად დაყენება' : 'დაყენება'}
                </span>
              </button>
            )}

            {account && (
              <>
                <button
                  type="button"
                  onClick={() => void loadAssignments(account)}
                  disabled={loadingFeed}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-lg border border-[#E5DDD0] bg-white hover:border-[#8B1E24] text-xs font-medium text-[#57534E] transition-colors cursor-pointer"
                  title="განახლება"
                  aria-label="განახლება"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingFeed ? 'animate-spin' : ''}`} />
                  <span className="hidden md:inline">განახლება</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPwdError(null);
                    setShowChangePassword(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-white hover:border-[#8B1E24] text-xs font-semibold text-[#1C1917] transition-colors cursor-pointer"
                  title="პაროლის შეცვლა"
                  aria-label="პაროლის შეცვლა"
                >
                  <KeyRound className="w-4 h-4 text-[#8B1E24]" />
                  <span className="hidden md:inline">პაროლის შეცვლა</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold transition-colors cursor-pointer"
                  title="გასვლა"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">გასვლა</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 lg:py-10">
        {/* Optional Standalone App Install Callout on Phone/Tablet Browsers */}
        {!isStandalone && !installBannerDismissed && !restoringSession && (
          <div className="mb-5 rounded-2xl bg-white border border-[#E5DDD0] p-3.5 sm:p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#8B1E24]/10 text-[#8B1E24] flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-[#1C1917]">
                  დააყენეთ მოსწავლის პორტალი ცალკე აპლიკაციად
                </p>
                <p className="text-[11px] sm:text-xs text-[#57534E] leading-relaxed">
                  სმარტფონის ან პლანშეტის ეკრანიდან ერთი შეხებით გახსნით დავალებებს, ბრაუზერის გარეშე.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{canDirectInstallStudentApp ? 'დაყენება ახლავე' : 'როგორ დავაყენო'}</span>
              </button>
              <button
                type="button"
                onClick={dismissInstallBanner}
                aria-label="დამალვა"
                className="w-10 h-10 rounded-xl border border-[#E5DDD0] text-[#57534E] hover:text-[#1C1917] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {restoringSession && !account ? (
          <div className="max-w-md mx-auto my-8 bg-white rounded-2xl border border-[#E5DDD0] p-8 sm:p-10 text-center space-y-3 shadow-xs">
            <Loader2 className="w-8 h-8 animate-spin text-[#8B1E24] mx-auto" />
            <p className="font-display text-lg font-semibold text-[#1C1917]">
              იტვირთება მოსწავლის პორტალი...
            </p>
            <p className="text-xs text-[#57534E]">მოწმდება შენახული ავტორიზაცია</p>
          </div>
        ) : !account ? (
          <div className="max-w-md mx-auto">
            <div className="bg-white rounded-2xl border border-[#E5DDD0] shadow-xs overflow-hidden">
              <div className="p-5 sm:p-8 border-b border-[#E5DDD0] bg-[#F4EFE6]/60">
                <div className="w-11 h-11 rounded-xl bg-[#8B1E24] text-white flex items-center justify-center mb-4">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <h2 className="font-display text-2xl font-bold text-[#1C1917]">
                  მოსწავლის პორტალი
                </h2>
                <p className="text-sm text-[#57534E] mt-1.5 leading-relaxed">
                  გაეცანით მასწავლებლის გამოგზავნილ პრეზენტაციებს, დოკუმენტებსა და დავალებებს,
                  დაადასტურეთ შესრულება ერთ სივრცეში.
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
                        ? 'bg-white text-[#8B1E24] shadow-xs'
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
                        ? 'bg-white text-[#8B1E24] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    პაროლი დამავიწყდა
                  </button>
                </div>
              </div>

              <div className="p-5 sm:p-8">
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
                          გვერდის გადატვირთვისას ან აპლიკაციის გახსნისას ხელახალი შესვლა აღარ
                          დაგჭირდებათ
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

                    <p className="text-xs text-[#57534E] leading-relaxed pt-2 border-t border-[#F4EFE6]">
                      შესაყვან სახელს და საწყის დროებით პაროლს გასცემს სკოლის ადმინისტრაცია.
                      შესვლის შემდეგ შეძლებთ პაროლის დამოუკიდებლად შეცვლას.
                    </p>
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
                        placeholder="მაგ: მშობლის სახელი ან საკონტაქტო კომენტარი დროებითი პაროლის მისაღებად..."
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
        ) : (
          <div className="space-y-5 sm:space-y-6">
            {/* Temporary Password Prompt Banner */}
            {account.mustChangePassword && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <KeyRound className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm font-bold text-amber-950">
                      გთხოვთ შეცვალოთ დროებითი პაროლი
                    </h2>
                    <p className="text-xs text-amber-800 mt-1">
                      უსაფრთხოებისთვის შეცვალეთ ადმინისტრაციის მიერ მოცემული დროებითი პაროლი თქვენი
                      პირადი პაროლით.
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

            {/* Student Summary Header */}
            <div className="bg-white rounded-2xl border border-[#E5DDD0] p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
                    {account.displayName}
                  </h2>
                  <span className="text-xs font-mono text-[#57534E] bg-[#F4EFE6] px-2.5 py-0.5 rounded-md border border-[#E5DDD0]">
                    @{account.username}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2 text-xs text-[#57534E]">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#8B1E24]" />
                    <strong>ჯგუფი:</strong> {account.groupName || 'ჯგუფი არ არის მინიჭებული'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#8B1E24]" />
                    <strong>მასალები:</strong> {assignments.length}
                  </span>
                  {pendingCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-[#8B1E24] font-semibold">
                      <Clock className="w-3.5 h-3.5" />
                      დაუდასტურებელი: {pendingCount}
                    </span>
                  )}
                </div>
              </div>

              {!selectedAssignment && (
                <div className="grid grid-cols-3 sm:inline-flex gap-1 p-1 bg-[#F4EFE6] rounded-xl border border-[#E5DDD0] w-full md:w-auto">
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
                      className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer truncate ${
                        feedFilter === tab.key
                          ? 'bg-white text-[#8B1E24] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Full In-App Reader View */}
            {selectedAssignment ? (
              <div className="bg-white rounded-2xl border border-[#E5DDD0] overflow-hidden shadow-xs">
                <div className="p-4 sm:p-6 border-b border-[#E5DDD0] bg-[#F4EFE6]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedAssignmentId(null)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-[#E5DDD0] text-xs font-semibold text-[#8B1E24] hover:border-[#8B1E24] self-start cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>ყველა მასალაზე დაბრუნება</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-[#57534E]">
                    <span>{getScopeLabel(selectedAssignment)}</span>
                    <span>·</span>
                    <span>{selectedAssignment.authorName}</span>
                    {selectedAssignment.dueDate && (
                      <>
                        <span>·</span>
                        <span className="font-semibold text-[#8B1E24]">
                          ვადა: {selectedAssignment.dueDate}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="p-4 sm:p-8 space-y-5 sm:space-y-6">
                  <div>
                    <p className="text-xs font-semibold text-[#8B1E24] uppercase tracking-wider mb-1.5">
                      {ASSIGNMENT_TYPE_META[selectedAssignment.assignmentType].label}
                      {formatDateKa(selectedAssignment.createdAt)
                        ? ` · ${formatDateKa(selectedAssignment.createdAt)}`
                        : ''}
                    </p>
                    <h2 className="font-display text-xl sm:text-3xl font-bold text-[#1C1917] leading-snug">
                      {selectedAssignment.title}
                    </h2>
                  </div>

                  {selectedAssignment.message && (
                    <div className="p-4 sm:p-5 rounded-xl bg-[#FBF9F5] border border-[#E5DDD0] text-sm sm:text-base text-[#1C1917] leading-relaxed whitespace-pre-wrap">
                      {selectedAssignment.message}
                    </div>
                  )}

                  {/* Embedded Drive File Viewer */}
                  {selectedAssignment.driveFileId && (
                    <div className="space-y-3">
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
                            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D6CCB9] bg-white hover:border-[#8B1E24] text-xs font-semibold text-[#1C1917] transition-colors w-full sm:w-auto"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[#8B1E24]" />
                            <span>გახსნა ცალკე ფანჯარაში / Drive-ში</span>
                          </a>
                        )}
                      </div>

                      <div className="rounded-xl border border-[#D6CCB9] overflow-hidden bg-[#F4EFE6]">
                        <iframe
                          src={buildDrivePreviewEmbedUrl(
                            selectedAssignment.driveFileId,
                            selectedAssignment.driveMimeType,
                          )}
                          title={selectedAssignment.driveFileName || selectedAssignment.title}
                          className="w-full h-[52dvh] sm:h-[62dvh] lg:h-[68vh] min-h-[320px] sm:min-h-[440px] bg-white"
                          allow="autoplay"
                        />
                      </div>
                      <p className="text-[11px] text-[#57534E]">
                        თუ მობილურზე დოკუმენტი პირდაპირ ფანჯარაში არ იტვირთება, გამოიყენეთ ზედა
                        ღილაკი „გახსნა ცალკე ფანჯარაში / Drive-ში“.
                      </p>
                    </div>
                  )}

                  {/* Bottom Confirmation Box */}
                  <div className="pt-5 sm:pt-6 border-t border-[#E5DDD0]">
                    <div className="rounded-2xl border border-[#D6CCB9] bg-[#F4EFE6]/60 p-4 sm:p-6 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display text-lg font-bold text-[#1C1917]">
                            გაცნობისა და შესრულების დადასტურება
                          </h3>
                          <p className="text-xs text-[#57534E] mt-0.5">
                            დოკუმენტის წაკითხვის ან დავალების შესრულების შემდეგ დააფიქსირეთ სტატუსი
                            მასწავლებლისთვის.
                          </p>
                        </div>
                        {confirmationsMap[selectedAssignment.id] && (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 self-start">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              {confirmationsMap[selectedAssignment.id].status === 'completed'
                                ? 'დამუშავებულია'
                                : 'მიღებულია / გავეცანი'}
                              {formatDateKa(confirmationsMap[selectedAssignment.id].updatedAt)
                                ? ` · ${formatDateKa(confirmationsMap[selectedAssignment.id].updatedAt)}`
                                : ''}
                            </span>
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                          მოკლე კომენტარი ან კითხვა მასწავლებლისთვის (არასავალდებულო)
                        </label>
                        <textarea
                          rows={2}
                          maxLength={500}
                          value={studentNoteInput}
                          onChange={(e) => setStudentNoteInput(e.target.value)}
                          placeholder="მაგ: წავიკითხე ტექსტი, დავალება შესრულებულია..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CCB9] bg-white focus:border-[#8B1E24] focus:outline-none text-base sm:text-sm resize-none"
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                        <button
                          type="button"
                          disabled={confirmingStatus !== null}
                          onClick={() => void handleConfirmAssignment('acknowledged')}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#8B1E24] bg-white hover:bg-[#FDF2F2] text-[#8B1E24] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {confirmingStatus === 'acknowledged'
                              ? 'ინახება...'
                              : 'მივიღე / გავეცანი'}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={confirmingStatus !== null}
                          onClick={() => void handleConfirmAssignment('completed')}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                        >
                          <Send className="w-4 h-4" />
                          <span>
                            {confirmingStatus === 'completed'
                              ? 'ინახება...'
                              : 'დავამუშავე / შევასრულე'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : loadingFeed ? (
              <div className="bg-white rounded-2xl border border-[#E5DDD0] p-12 text-center text-sm text-[#57534E]">
                იტვირთება დავალებები და მასალები...
              </div>
            ) : filteredAssignments.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E5DDD0] p-10 sm:p-12 text-center space-y-2">
                <BookOpen className="w-8 h-8 text-[#C58B17] mx-auto" />
                <p className="font-display text-lg font-semibold text-[#1C1917]">
                  ამ განყოფილებაში მასალები ჯერ არ არის
                </p>
                <p className="text-xs text-[#57534E]">
                  როგორც კი მასწავლებელი გამოგიგზავნით დოკუმენტს, პრეზენტაციას ან დავალებას, აქ
                  გამოჩნდება.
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
                      className="bg-white rounded-2xl border border-[#E5DDD0] hover:border-[#8B1E24] active:scale-[0.99] p-4 sm:p-5 cursor-pointer transition-all flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B1E24]">
                            <TypeIcon className="w-4 h-4" />
                            <span>{ASSIGNMENT_TYPE_META[item.assignmentType].label}</span>
                          </div>
                          {conf ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                              <CheckCircle2 className="w-3 h-3" />
                              {conf.status === 'completed' ? 'შესრულებული' : 'გაცნობილი'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                              <Clock className="w-3 h-3" />
                              ახალი
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="font-display text-lg font-bold text-[#1C1917] leading-snug">
                            {item.title}
                          </h3>
                          {item.message && (
                            <p className="text-xs text-[#57534E] mt-1.5 line-clamp-2 leading-relaxed">
                              {item.message}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#F4EFE6] flex items-center justify-between gap-2 text-xs text-[#57534E]">
                        <div className="truncate">
                          <span>{getScopeLabel(item)}</span>
                          {item.dueDate && (
                            <span className="ml-2 text-[#8B1E24] font-medium">
                              · ვადა: {item.dueDate}
                            </span>
                          )}
                        </div>
                        <span className="font-semibold text-[#8B1E24] shrink-0">
                          წაკითხვა →
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Mobile/Tablet App Install Guide Modal */}
      {showInstallGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowInstallGuide(false)}
        >
          <div
            className="bg-white border-t sm:border border-[#E5DDD0] rounded-t-2xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl max-h-[90dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#8B1E24]/10 text-[#8B1E24] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#1C1917]">
                    მოსწავლის პორტალის დაყენება
                  </h3>
                  <p className="text-[11px] text-[#57534E]">ცალკე აპლიკაცია ტელეფონსა და პლანშეტზე</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#57534E] hover:bg-[#F3EDE2] cursor-pointer"
                aria-label="დახურვა"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {needReloadForCleanStudentPrompt && (
              <div className="p-3.5 rounded-xl bg-[#FBF3E0] border border-[#C58B17]/40 space-y-2.5 text-xs text-[#1C1917]">
                <p className="font-semibold">
                  სწორი აპლიკაციის დასაყენებლად განაახლეთ პორტალის მისამართი:
                </p>
                <p className="text-[11px] text-[#57534E]">
                  პირდაპირ <span className="font-mono">/moswavle</span>-დან ჩატვირთვისას დაყენდება
                  მხოლოდ მოსწავლის პორტალი და არა სკოლის მთავარი საიტი.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = '/moswavle';
                  }}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] text-white font-semibold text-xs cursor-pointer"
                >
                  პორტალის ხელახლა გახსნა ინსტალაციისთვის
                </button>
              </div>
            )}

            <div className="space-y-3 text-xs sm:text-sm text-[#1C1917]">
              {isIOS ? (
                <div className="p-4 rounded-xl bg-[#FBF9F5] border border-[#E5DDD0] space-y-2.5">
                  <p className="font-bold flex items-center gap-2 text-[#8B1E24]">
                    <Share className="w-4 h-4" />
                    <span>iPhone / iPad (Safari):</span>
                  </p>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    1. დარწმუნდით, რომ გახსნილი გაქვთ <strong>Safari</strong>-ში მისამართი{' '}
                    <span className="font-mono text-[#1C1917]">/moswavle</span>.
                  </p>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    2. დააჭირეთ ქვედა (ან ზედა) პანელზე გაზიარების ღილაკს{' '}
                    <strong>Share (↑)</strong>.
                  </p>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    3. აირჩიეთ <strong>Add to Home Screen</strong> (ეკრანზე დამატება) და დააჭირეთ{' '}
                    <strong>Add</strong>.
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[#FBF9F5] border border-[#E5DDD0] space-y-2.5">
                  <p className="font-bold flex items-center gap-2 text-[#8B1E24]">
                    <MoreVertical className="w-4 h-4" />
                    <span>
                      {isAndroid ? 'Android (Chrome / Samsung):' : 'Chrome / Edge ბრაუზერი:'}
                    </span>
                  </p>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    1. ბრაუზერის ზედა მარჯვენა კუთხეში დააჭირეთ მენიუს (<strong>⋮</strong>).
                  </p>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    2. აირჩიეთ <strong>„აპის ინსტალაცია“</strong> (Install app) ან{' '}
                    <strong>„მთავარ ეკრანზე დამატება“</strong> (Add to Home screen).
                  </p>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    3. მთავარ ეკრანზე გაჩნდება ხატულა <strong>„პორტალი“</strong> და პირდაპირ
                    მოსწავლის გვერდზე შევა.
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#8B1E24] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              გასაგებია
            </button>
          </div>
        </div>
      )}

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
