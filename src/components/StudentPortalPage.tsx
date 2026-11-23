import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  GraduationCap,
  KeyRound,
  LogOut,
  MailQuestion,
  MessageSquare,
  Presentation,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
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
  confirmStudentAssignment,
  fetchStudentPortalAssignments,
  submitStudentPasswordResetRequest,
} from '../services/studentPortalService';
import { buildDrivePreviewEmbedUrl } from '../services/driveChancelleryService';
import { formatFirestoreUiError } from '../utils/firestoreErrors';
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
  // Active student session strictly in React state (never stored in browser storage)
  const [account, setAccount] = useState<StudentPortalAccount | null>(null);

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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const session = await authenticateStudentPortal(loginUsername, loginPassword);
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

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#1C1917]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur border-b border-[#E5DDD0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-white hover:border-[#8B1E24] text-xs font-semibold text-[#1C1917] transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">მთავარ გვერდზე</span>
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-white border border-[#C58B17]/70 overflow-hidden shrink-0 hidden sm:flex items-center justify-center">
                <img
                  src={IMAGES.schoolCrest}
                  alt="ილია მართლის სკოლა"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider font-semibold text-[#8B1E24] truncate">
                  ილია მართლის სკოლა
                </p>
                <h1 className="font-display text-base sm:text-lg font-bold text-[#1C1917] truncate">
                  მოსწავლის გვერდი
                </h1>
              </div>
            </div>
          </div>

          {account && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void loadAssignments(account)}
                disabled={loadingFeed}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5DDD0] bg-white hover:border-[#8B1E24] text-xs font-medium text-[#57534E] transition-colors"
                title="განახლება"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingFeed ? 'animate-spin' : ''}`} />
                <span className="hidden md:inline">განახლება</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPwdError(null);
                  setShowChangePassword(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-white hover:border-[#8B1E24] text-xs font-semibold text-[#1C1917] transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#8B1E24]" />
                <span className="hidden sm:inline">პაროლის შეცვლა</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>გასვლა</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {!account ? (
          <div className="max-w-md mx-auto">
            <div className="bg-white rounded-2xl border border-[#E5DDD0] shadow-xs overflow-hidden">
              <div className="p-6 sm:p-8 border-b border-[#E5DDD0] bg-[#F4EFE6]/60">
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
                    className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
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
                    className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                      authTab === 'forgot'
                        ? 'bg-white text-[#8B1E24] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    პაროლი დამავიწყდა
                  </button>
                </div>
              </div>

              <div className="p-6 sm:p-8">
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
                        value={loginUsername}
                        onChange={(e) => setLoginUsername(e.target.value)}
                        placeholder="მაგ: nino.beridze"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] focus:bg-white focus:border-[#8B1E24] focus:outline-none text-sm"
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
                          className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] focus:bg-white focus:border-[#8B1E24] focus:outline-none text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPassword((prev) => !prev)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#57534E] hover:text-[#1C1917]"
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

                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full py-3 px-4 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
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
                        value={forgotUsername}
                        onChange={(e) => setForgotUsername(e.target.value)}
                        placeholder="მაგ: nino.beridze"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] focus:bg-white focus:border-[#8B1E24] focus:outline-none text-sm"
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
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CCB9] bg-[#FBF9F5] focus:bg-white focus:border-[#8B1E24] focus:outline-none text-sm resize-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="w-full py-3 px-4 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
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
          <div className="space-y-6">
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
                  className="px-4 py-2 rounded-xl bg-amber-800 hover:bg-amber-900 text-white text-xs font-semibold shrink-0"
                >
                  პაროლის შეცვლა
                </button>
              </div>
            )}

            {/* Student Summary Header */}
            <div className="bg-white rounded-2xl border border-[#E5DDD0] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-display text-2xl font-bold text-[#1C1917]">
                    {account.displayName}
                  </h2>
                  <span className="text-xs font-mono text-[#57534E] bg-[#F4EFE6] px-2.5 py-0.5 rounded-md border border-[#E5DDD0]">
                    @{account.username}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-[#57534E]">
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
                <div className="flex flex-wrap gap-1.5 p-1 bg-[#F4EFE6] rounded-xl border border-[#E5DDD0]">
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
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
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
                <div className="p-5 sm:p-6 border-b border-[#E5DDD0] bg-[#F4EFE6]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => setSelectedAssignmentId(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B1E24] hover:underline self-start"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>ყველა მასალაზე დაბრუნება</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534E]">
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

                <div className="p-5 sm:p-8 space-y-6">
                  <div>
                    <p className="text-xs font-semibold text-[#8B1E24] uppercase tracking-wider mb-1.5">
                      {ASSIGNMENT_TYPE_META[selectedAssignment.assignmentType].label}
                      {formatDateKa(selectedAssignment.createdAt)
                        ? ` · ${formatDateKa(selectedAssignment.createdAt)}`
                        : ''}
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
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
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
                          <FileText className="w-4 h-4 text-[#8B1E24]" />
                          <span>{selectedAssignment.driveFileName || 'მიმაგრებული მასალა'}</span>
                        </div>
                        {selectedAssignment.driveWebViewLink && (
                          <a
                            href={selectedAssignment.driveWebViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D6CCB9] bg-white hover:border-[#8B1E24] text-xs font-semibold text-[#1C1917] transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[#8B1E24]" />
                            <span>გახსნა ცალკე ფანჯარაში</span>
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
                          className="w-full h-[68vh] min-h-[460px] bg-white"
                          allow="autoplay"
                        />
                      </div>
                      <p className="text-[11px] text-[#57534E]">
                        თუ დოკუმენტი პირდაპირ ფანჯარაში არ იტვირთება, გამოიყენეთ ზედა ღილაკი
                        „გახსნა ცალკე ფანჯარაში“.
                      </p>
                    </div>
                  )}

                  {/* Bottom Confirmation Box */}
                  <div className="pt-6 border-t border-[#E5DDD0]">
                    <div className="rounded-2xl border border-[#D6CCB9] bg-[#F4EFE6]/60 p-5 sm:p-6 space-y-4">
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
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CCB9] bg-white focus:border-[#8B1E24] focus:outline-none text-sm resize-none"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={confirmingStatus !== null}
                          onClick={() => void handleConfirmAssignment('acknowledged')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#8B1E24] bg-white hover:bg-[#FDF2F2] text-[#8B1E24] text-xs font-semibold transition-colors disabled:opacity-60"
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
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold transition-colors disabled:opacity-60"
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
              <div className="bg-white rounded-2xl border border-[#E5DDD0] p-12 text-center space-y-2">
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
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredAssignments.map((item) => {
                  const TypeIcon = ASSIGNMENT_TYPE_META[item.assignmentType].icon;
                  const conf = confirmationsMap[item.id];
                  return (
                    <article
                      key={item.id}
                      onClick={() => setSelectedAssignmentId(item.id)}
                      className="bg-white rounded-2xl border border-[#E5DDD0] hover:border-[#8B1E24] p-5 cursor-pointer transition-colors flex flex-col justify-between gap-4"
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
                          <h3 className="font-display text-lg font-bold text-[#1C1917]">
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

      {/* Change Password Modal */}
      {showChangePassword && account && (
        <div className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5DDD0] max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-xl font-bold text-[#1C1917]">პაროლის შეცვლა</h3>
              <button
                type="button"
                onClick={() => setShowChangePassword(false)}
                className="text-xs font-semibold text-[#57534E] hover:text-[#1C1917]"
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
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6CCB9] text-sm focus:border-[#8B1E24] focus:outline-none"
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
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6CCB9] text-sm focus:border-[#8B1E24] focus:outline-none"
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
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6CCB9] text-sm focus:border-[#8B1E24] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowChangePassword(false)}
                  className="px-4 py-2 rounded-xl border border-[#D6CCB9] text-xs font-semibold text-[#57534E]"
                >
                  გაუქმება
                </button>
                <button
                  type="submit"
                  disabled={changingPwd}
                  className="px-4 py-2 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] text-white text-xs font-semibold disabled:opacity-60"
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
