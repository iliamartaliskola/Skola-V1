import React, { useCallback, useEffect, useState } from 'react';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  ClipboardList,
  ExternalLink,
  FilePlus2,
  FileText,
  GraduationCap,
  KeyRound,
  Loader2,
  LogOut,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { TRANSLATIONS } from '../locales';
import {
  connectGoogleDrive,
  DriveAuthExpiredError,
  DriveFilePreview,
  fetchChancelleryFilePreview,
  getDriveAccessToken,
  initDriveAuth,
  loadChancelleryWorkspace,
} from '../services/driveChancelleryService';
import {
  subscribeAllAssignmentConfirmations,
  subscribeAllStudentAssignments,
  subscribeAllStudentMessages,
  subscribeAllStudentPortalAccounts,
  subscribeAllStudentResetRequests,
  updateStudentPortalAccountMeta,
} from '../services/studentPortalService';
import {
  ChancelleryFolderMap,
  ChancelleryStudentRecord,
  Language,
  StudentAssignment,
  StudentAssignmentConfirmation,
  StudentMessage,
  StudentPortalAccount,
  StudentResetRequest,
} from '../types';
import { formatFirestoreUiError, isFirestorePermissionError } from '../utils/firestoreErrors';
import { AdminGate } from './AdminGate';
import {
  ChancelleryStudentPortalPanel,
  ConfirmRequestPayload,
  StudentPortalAccessModal,
  StudentPortalAdminTab,
} from './ChancelleryStudentPortalPanel';

interface StudentAdminPageProps {
  isOpen: boolean;
  lang: Language;
  user: User | null;
  isAuthorizedAdmin: boolean;
  onOpenAdminPanel: () => void;
  onOpenKancelaria: () => void;
  onOpenPublicStudentPortal: () => void;
  onBackToSite: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export const StudentAdminPage: React.FC<StudentAdminPageProps> = ({
  isOpen,
  lang,
  user,
  isAuthorizedAdmin,
  onOpenAdminPanel,
  onOpenKancelaria,
  onOpenPublicStudentPortal,
  onBackToSite,
  onSuccess,
  onError,
}) => {
  const t = TRANSLATIONS[lang];
  const [activeTab, setActiveTab] = useState<StudentPortalAdminTab>('assignments');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('student_admin_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  // Firestore State
  const [portalAccounts, setPortalAccounts] = useState<StudentPortalAccount[]>([]);
  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [confirmations, setConfirmations] = useState<StudentAssignmentConfirmation[]>([]);
  const [resetRequests, setResetRequests] = useState<StudentResetRequest[]>([]);
  const [studentMessages, setStudentMessages] = useState<StudentMessage[]>([]);
  const [rulesPermissionBlocked, setRulesPermissionBlocked] = useState(false);

  // Optional Drive State (only needed for attaching/creating Drive docs/slides)
  const [driveConnected, setDriveConnected] = useState(false);
  const [connectingDrive, setConnectingDrive] = useState(false);
  const [folders, setFolders] = useState<ChancelleryFolderMap | null>(null);
  const [chancelleryStudents, setChancelleryStudents] = useState<ChancelleryStudentRecord[]>([]);

  // Modals
  const [portalModalStudent, setPortalModalStudent] = useState<ChancelleryStudentRecord | null>(
    null,
  );
  const [confirmAction, setConfirmAction] = useState<ConfirmRequestPayload | null>(null);
  const [executingConfirm, setExecutingConfirm] = useState(false);

  // File Preview State
  const [previewTarget, setPreviewTarget] = useState<{
    id: string;
    name: string;
    mimeType: string;
    webViewLink?: string;
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<DriveFilePreview | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [isOpen]);

  // Firestore Live Subscriptions for Teacher Student Portal Management
  useEffect(() => {
    if (!isOpen || !isAuthorizedAdmin) return;

    const handleSubErr = (err: unknown) => {
      if (isFirestorePermissionError(err)) {
        setRulesPermissionBlocked(true);
      }
    };

    const unsubAcc = subscribeAllStudentPortalAccounts((items) => {
      setPortalAccounts(items);
    }, handleSubErr);
    const unsubAssign = subscribeAllStudentAssignments((items) => {
      setAssignments(items);
    }, handleSubErr);
    const unsubConf = subscribeAllAssignmentConfirmations((items) => {
      setConfirmations(items);
    }, handleSubErr);
    const unsubReset = subscribeAllStudentResetRequests((items) => {
      setResetRequests(items);
    }, handleSubErr);
    const unsubMsgs = subscribeAllStudentMessages((items) => {
      setStudentMessages(items);
    }, handleSubErr);

    return () => {
      unsubAcc();
      unsubAssign();
      unsubConf();
      unsubReset();
      unsubMsgs();
    };
  }, [isOpen, isAuthorizedAdmin]);

  // Check if Drive token is already active in this browser session
  const loadDriveIfReady = useCallback(async (tokenOverride?: string) => {
    const token = tokenOverride || getDriveAccessToken();
    if (!token) {
      setDriveConnected(false);
      return;
    }
    try {
      const ws = await loadChancelleryWorkspace(token);
      setFolders(ws.folders);
      setChancelleryStudents(ws.registry.students || []);
      setDriveConnected(true);
    } catch {
      setDriveConnected(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || !isAuthorizedAdmin) return;
    const existingToken = getDriveAccessToken();
    if (existingToken) {
      void loadDriveIfReady(existingToken);
    }
    const unsub = initDriveAuth(
      (_u, token) => {
        void loadDriveIfReady(token);
      },
      () => {
        setDriveConnected(false);
      },
    );
    return () => unsub();
  }, [isOpen, isAuthorizedAdmin, loadDriveIfReady]);

  if (!isOpen) return null;

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('student_admin_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Google sign-in failed');
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const handleConnectDrive = async () => {
    setConnectingDrive(true);
    try {
      const { accessToken } = await connectGoogleDrive(user?.email || undefined);
      await loadDriveIfReady(accessToken);
      onSuccess('Google Drive დაკავშირებულია ჯგუფების მასალებისთვის');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Google Drive-თან დაკავშირება ვერ მოხერხდა');
    } finally {
      setConnectingDrive(false);
    }
  };

  const handleHandleDriveError = (err: unknown): boolean => {
    if (err instanceof DriveAuthExpiredError) {
      setDriveConnected(false);
      onError('Google Drive სესია ამოიწურა — დააჭირეთ „Google Drive-ის დაკავშირება“');
      return true;
    }
    return false;
  };

  const handleQuickGroupSync = async (acc: StudentPortalAccount, newGroup: string) => {
    try {
      await updateStudentPortalAccountMeta(acc.id, {
        displayName: acc.displayName,
        groupName: newGroup,
        isActive: acc.isActive,
      });
      onSuccess(`${acc.displayName} — ჯგუფი განახლდა`);
    } catch (err) {
      if (isFirestorePermissionError(err)) setRulesPermissionBlocked(true);
      onError(formatFirestoreUiError(err, 'ჯგუფის განახლება ვერ მოხერხდა'));
    }
  };

  const handleToggleAccountActive = async (acc: StudentPortalAccount) => {
    try {
      await updateStudentPortalAccountMeta(acc.id, {
        displayName: acc.displayName,
        groupName: acc.groupName,
        isActive: !acc.isActive,
      });
      onSuccess(acc.isActive ? 'ანგარიში დროებით გაითიშა' : 'ანგარიში გააქტიურდა');
    } catch (err) {
      if (isFirestorePermissionError(err)) setRulesPermissionBlocked(true);
      onError(formatFirestoreUiError(err, 'ანგარიშის სტატუსის შეცვლა ვერ მოხერხდა'));
    }
  };

  const handleClosePreview = () => {
    if (previewData?.kind === 'pdf' || previewData?.kind === 'image') {
      URL.revokeObjectURL(previewData.blobUrl);
    } else if (previewData?.kind === 'doc_pdf_and_text') {
      URL.revokeObjectURL(previewData.pdfBlobUrl);
    }
    setPreviewTarget(null);
    setPreviewData(null);
    setPreviewError(null);
  };

  const handleOpenFilePreview = async (file: {
    id: string;
    name: string;
    mimeType: string;
    webViewLink?: string;
  }) => {
    setPreviewTarget(file);
    setPreviewData(null);
    setPreviewError(null);
    const token = getDriveAccessToken();
    if (!token) {
      setPreviewError(
        'ფაილის აპლიკაციაში სანახავად დააკავშირეთ Google Drive ან გახსენით პირდაპირ Drive-ში.',
      );
      return;
    }
    setPreviewLoading(true);
    try {
      const data = await fetchChancelleryFilePreview(token, file);
      setPreviewData(data);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'ფაილის ჩატვირთვა ვერ მოხერხდა');
    } finally {
      setPreviewLoading(false);
    }
  };

  const pendingResetsCount = resetRequests.filter((r) => r.status === 'pending').length;
  const unreadMessagesCount = studentMessages.filter((m) => m.status === 'unread').length;

  const navItems: Array<{
    key: StudentPortalAdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count: number;
    hasAlert?: boolean;
  }> = [
    {
      key: 'assignments',
      label: 'დავალებები და მასალები',
      icon: ClipboardList,
      count: assignments.length,
    },
    {
      key: 'messages',
      label: 'მოსწავლის წერილები',
      icon: MessageSquare,
      count: unreadMessagesCount > 0 ? unreadMessagesCount : studentMessages.length,
      hasAlert: unreadMessagesCount > 0,
    },
    {
      key: 'compose',
      label: 'ახალი მასალის შექმნა',
      icon: FilePlus2,
      count: 0,
    },
    {
      key: 'groups',
      label: 'ჯგუფები და მოსწავლეები',
      icon: Users,
      count: portalAccounts.length,
    },
    {
      key: 'resets',
      label: 'პაროლის აღდგენა',
      icon: KeyRound,
      count: pendingResetsCount,
      hasAlert: pendingResetsCount > 0,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FBF9F5] w-full h-[100dvh] flex flex-col overflow-hidden"
      role="region"
      aria-label="მოსწავლის პორტალის მართვა"
    >
      {/* Top Bar */}
      <header className="bg-white border-b border-[#E5DDD0] px-3.5 sm:px-6 lg:px-8 py-2.5 sm:py-3 shrink-0 pt-[max(0.625rem,env(safe-area-inset-top))]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#8B1E24]/10 flex items-center justify-center text-[#8B1E24] shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-base sm:text-xl font-semibold text-[#1C1917] truncate">
                    მოსწავლის პორტალის მართვა
                  </h1>
                  <span className="hidden md:inline-block text-[11px] font-mono px-2 py-0.5 rounded bg-[#F3EDE2] text-[#57534E] border border-[#E5DDD0]">
                    /mmartveli/moswavle
                  </span>
                </div>
                <p className="text-xs text-[#57534E] truncate hidden sm:block">
                  საშინაო დავალებები, პრეზენტაციები, ჯგუფები და მოსწავლეთა უკუკავშირი
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onBackToSite}
              className="sm:hidden inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1C1917] hover:bg-[#8B1E24] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>საიტი</span>
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0 sm:flex-wrap">
            <button
              type="button"
              onClick={onOpenPublicStudentPortal}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] text-[#1C1917] cursor-pointer whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#8B1E24]" />
              <span>მოსწავლის ხედი</span>
            </button>

            <button
              type="button"
              onClick={onOpenKancelaria}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-[#1C1917] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Briefcase className="w-3.5 h-3.5 text-[#8B1E24]" />
              <span>კანცელარია</span>
            </button>

            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-[#1C1917] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5 text-[#8B1E24]" />
              <span>სამართავი პანელი</span>
            </button>

            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#1C1917] rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.adminSignOutBtn}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onBackToSite}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1C1917] hover:bg-[#8B1E24] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>საიტზე დაბრუნება</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Auth / Workspace */}
      {!user ? (
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="max-w-md mx-auto my-12 bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center shadow-sm">
            <ShieldCheck className="w-10 h-10 text-[#8B1E24] mx-auto mb-4" />
            <h2 className="font-display text-xl font-semibold text-[#1C1917] mb-2">
              მოსწავლის პორტალის მართვა
            </h2>
            <p className="text-sm text-[#57534E] leading-relaxed mb-6">
              მასწავლებლის სამართავ სივრცეში შესასვლელად გაიარეთ ავტორიზაცია სკოლის Google
              ანგარიშით.
            </p>
            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full min-h-[44px] py-3 px-5 text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg transition-colors cursor-pointer"
            >
              {t.adminSignInBtn}
            </button>
          </div>
        </div>
      ) : !isAuthorizedAdmin ? (
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="max-w-lg mx-auto my-12 bg-white border border-red-200 rounded-2xl p-8 text-center">
            <p className="text-sm font-medium text-[#8B1E24] mb-4">{t.adminUnauthorized}</p>
            <p className="text-xs text-[#57534E] mb-6">{user.email}</p>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] px-5 py-2.5 text-sm font-medium bg-[#F3EDE2] rounded-lg text-[#1C1917] cursor-pointer"
            >
              {t.adminSignOutBtn}
            </button>
          </div>
        </div>
      ) : (
        <AdminGate user={user}>
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* Desktop Sidebar */}
          <aside
            aria-label="პორტალის მენიუ"
            className={`hidden lg:flex flex-col shrink-0 bg-white border-r border-[#E5DDD0] transition-[width] duration-200 overflow-y-auto ${
              sidebarCollapsed ? 'w-[76px]' : 'w-64'
            }`}
          >
            <div
              className={`flex items-center border-b border-[#E5DDD0] px-3 py-3 shrink-0 ${
                sidebarCollapsed ? 'justify-center' : 'justify-between'
              }`}
            >
              {!sidebarCollapsed && (
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C] pl-1.5">
                  სასწავლო პორტალი
                </span>
              )}
              <button
                type="button"
                onClick={toggleSidebar}
                className="w-9 h-9 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-[#1C1917] flex items-center justify-center cursor-pointer shrink-0"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            </div>

            <nav className="flex-1 p-2.5 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={`relative w-full flex items-center rounded-xl transition-colors cursor-pointer ${
                      sidebarCollapsed
                        ? 'justify-center h-11 px-0'
                        : 'justify-between gap-2.5 px-3 py-2.5 text-left'
                    } ${
                      isActive
                        ? 'bg-[#8B1E24] text-white shadow-xs'
                        : 'text-[#57534E] hover:bg-[#F3EDE2] hover:text-[#1C1917]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      {!sidebarCollapsed && (
                        <span className="text-xs font-medium truncate">{item.label}</span>
                      )}
                    </span>
                    {!sidebarCollapsed && item.key !== 'compose' && (
                      <span
                        className={`shrink-0 min-w-[22px] h-5 px-1.5 rounded-full text-[11px] font-semibold tabular-nums inline-flex items-center justify-center ${
                          item.hasAlert
                            ? isActive
                              ? 'bg-white text-[#8B1E24]'
                              : 'bg-[#8B1E24] text-white'
                            : isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-[#F3EDE2] text-[#57534E]'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="p-2.5 border-t border-[#E5DDD0] space-y-1">
              <button
                type="button"
                onClick={onOpenKancelaria}
                className={`w-full flex items-center rounded-xl transition-colors cursor-pointer text-[#57534E] hover:bg-[#F3EDE2] hover:text-[#1C1917] ${
                  sidebarCollapsed ? 'justify-center h-11 px-0' : 'gap-2.5 px-3 py-2 text-left'
                }`}
              >
                <Briefcase className="w-4 h-4 shrink-0 text-[#8B1E24]" />
                {!sidebarCollapsed && (
                  <span className="text-xs font-medium truncate">კანცელარიაში გადასვლა</span>
                )}
              </button>
              <button
                type="button"
                onClick={onOpenAdminPanel}
                className={`w-full flex items-center rounded-xl transition-colors cursor-pointer text-[#57534E] hover:bg-[#F3EDE2] hover:text-[#1C1917] ${
                  sidebarCollapsed ? 'justify-center h-11 px-0' : 'gap-2.5 px-3 py-2 text-left'
                }`}
              >
                <Settings className="w-4 h-4 shrink-0 text-[#8B1E24]" />
                {!sidebarCollapsed && (
                  <span className="text-xs font-medium truncate">სამართავი პანელი</span>
                )}
              </button>
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
            <div className="max-w-6xl mx-auto space-y-5 pb-10">
              {/* Mobile & Tablet Navigation */}
              <nav className="lg:hidden grid grid-cols-2 sm:grid-cols-4 gap-2 p-2 bg-white border border-[#E5DDD0] rounded-xl">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveTab(item.key)}
                      className={`inline-flex items-center justify-between gap-1.5 min-h-[44px] px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#8B1E24] text-white'
                          : 'bg-[#FBF9F5] text-[#57534E] border border-[#E5DDD0]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.key !== 'compose' && (
                        <span
                          className={`shrink-0 min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold inline-flex items-center justify-center ${
                            item.hasAlert
                              ? isActive
                                ? 'bg-white text-[#8B1E24]'
                                : 'bg-[#8B1E24] text-white'
                              : isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-[#F3EDE2] text-[#57534E]'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <ChancelleryStudentPortalPanel
                activeTab={activeTab}
                onTabChange={setActiveTab}
                folders={folders}
                driveConnected={driveConnected}
                connectingDrive={connectingDrive}
                onConnectDrive={handleConnectDrive}
                students={chancelleryStudents}
                portalAccounts={portalAccounts}
                assignments={assignments}
                confirmations={confirmations}
                resetRequests={resetRequests}
                studentMessages={studentMessages}
                rulesPermissionBlocked={rulesPermissionBlocked}
                onOpenStudentAccessModal={(st) => setPortalModalStudent(st)}
                onQuickGroupSync={handleQuickGroupSync}
                onToggleAccountActive={handleToggleAccountActive}
                onOpenFilePreview={handleOpenFilePreview}
                onRefreshDriveFiles={async () => {
                  await loadDriveIfReady();
                }}
                onHandleDriveError={handleHandleDriveError}
                onRequestConfirm={setConfirmAction}
                onSuccess={onSuccess}
                onError={onError}
              />
            </div>
          </div>
        </div>
        </AdminGate>
      )}

      {/* Confirmation Dialog */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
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
                <h5 className="font-display text-base font-semibold text-[#1C1917]">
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
                className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold bg-[#F3EDE2] text-[#1C1917] cursor-pointer"
              >
                გაუქმება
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
                    onError(formatFirestoreUiError(err, 'ოპერაცია ვერ შესრულდა'));
                    setConfirmAction(null);
                  } finally {
                    setExecutingConfirm(false);
                  }
                }}
                className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {executingConfirm && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{confirmAction.confirmLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Drive File Preview Overlay */}
      {previewTarget && (
        <div
          className="fixed inset-0 z-[75] bg-white w-full h-[100dvh] flex flex-col overflow-hidden"
          role="dialog"
          aria-modal="true"
        >
          <div className="px-4 sm:px-6 py-3 border-b border-[#E5DDD0] bg-[#FBF9F5] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="min-w-0 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-lg bg-[#8B1E24]/10 text-[#8B1E24] flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <h5 className="font-display text-sm sm:text-base font-semibold text-[#1C1917] truncate">
                {previewTarget.name}
              </h5>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {previewTarget.webViewLink && (
                <a
                  href={previewTarget.webViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#8B1E24] text-white text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>გახსნა Drive-ში</span>
                </a>
              )}
              <button
                type="button"
                onClick={handleClosePreview}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1C1917] text-white text-xs font-semibold cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>დახურვა</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-auto bg-[#FBF9F5]/40">
            {previewLoading ? (
              <div className="py-24 text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-[#8B1E24] mx-auto" />
                <p className="text-xs sm:text-sm text-[#57534E]">იტვირთება...</p>
              </div>
            ) : previewError ? (
              <div className="max-w-lg mx-auto my-12 bg-white border border-[#E5DDD0] rounded-xl p-6 text-center space-y-3">
                <p className="text-xs sm:text-sm text-[#57534E]">{previewError}</p>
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
            ) : previewData?.kind === 'doc_pdf_and_text' ? (
              <iframe
                title={previewTarget.name}
                src={previewData.pdfBlobUrl}
                className="w-full h-full min-h-[calc(100dvh-76px)] border-0 bg-white"
              />
            ) : previewData?.kind === 'pdf' ? (
              <iframe
                title={previewTarget.name}
                src={previewData.blobUrl}
                className="w-full h-full min-h-[calc(100dvh-76px)] border-0 bg-white"
              />
            ) : previewData?.kind === 'image' ? (
              <div className="min-h-[calc(100dvh-76px)] flex items-center justify-center p-4">
                <img
                  src={previewData.blobUrl}
                  alt={previewTarget.name}
                  className="max-h-[calc(100dvh-110px)] max-w-full object-contain rounded-lg"
                />
              </div>
            ) : previewData?.kind === 'text' ? (
              <div className="max-w-4xl mx-auto my-6 px-4">
                <pre className="bg-white border border-[#E5DDD0] rounded-xl p-6 text-xs sm:text-sm whitespace-pre-wrap">
                  {previewData.content}
                </pre>
              </div>
            ) : previewData?.kind === 'table' ? (
              <div className="p-4 sm:p-6">
                <div className="bg-white border border-[#E5DDD0] rounded-xl overflow-x-auto">
                  <table className="min-w-full text-left text-xs">
                    <thead className="bg-[#F3EDE2]">
                      <tr>
                        {previewData.headers.map((col, i) => (
                          <th key={i} className="px-4 py-2.5 border-b border-[#E5DDD0]">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DDD0]">
                      {previewData.rows.map((r, ri) => (
                        <tr key={ri}>
                          {previewData.headers.map((_, ci) => (
                            <td key={ci} className="px-4 py-2">
                              {r[ci] || ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : previewData?.kind === 'unsupported' ? (
              <div className="max-w-lg mx-auto my-12 bg-white border border-[#E5DDD0] rounded-xl p-6 text-center space-y-3">
                <p className="text-xs sm:text-sm text-[#57534E]">{previewData.reason}</p>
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
            ) : null}
          </div>
        </div>
      )}

      {/* Student Portal Access Modal */}
      {portalModalStudent && (
        <StudentPortalAccessModal
          student={portalModalStudent}
          existingAccount={portalAccounts.find(
            (a) =>
              a.id === portalModalStudent.portalAccountId ||
              a.username === portalModalStudent.portalUsername,
          )}
          onClose={() => setPortalModalStudent(null)}
          onProvisioned={async () => {
            // Firestore listener updates portalAccounts automatically
          }}
          onSuccess={onSuccess}
          onError={onError}
        />
      )}
    </div>
  );
};
