import React, { useEffect, useRef, useState } from 'react';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  Archive,
  ArrowLeft,
  Boxes,
  Briefcase,
  FilePlus2,
  FileText,
  GraduationCap,
  LogOut,
  Mail,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  StickyNote,
  Users,
  Wallet,
} from 'lucide-react';
import { ADMIN_BOOTSTRAP_EMAIL, auth, db, googleProvider } from '../firebase';
import { TRANSLATIONS } from '../locales';
import { Language, StudentRegistration } from '../types';
import { ChancelleryTab, ChancelleryWorkspace } from './ChancelleryWorkspace';
import { AdminGate } from './AdminGate';

interface KancelariaPageProps {
  isOpen: boolean;
  lang: Language;
  user: User | null;
  isAuthorizedAdmin: boolean;
  onOpenAdminPanel: () => void;
  onOpenStudentAdmin: () => void;
  onBackToSite: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const KANCELARIA_NAV_COPY: Record<
  Language,
  {
    headerTitle: string;
    headerSubtitle: string;
    menuTitle: string;
    collapseMenu: string;
    expandMenu: string;
    groupWorkflow: string;
    groupArchive: string;
    adminPanelBtn: string;
    studentAdminBtn: string;
    backToSiteBtn: string;
    tabDocuments: string;
    tabCorrespondence: string;
    tabInventory: string;
    tabFinance: string;
    tabStudents: string;
    tabNotes: string;
    tabTemplates: string;
    tabFiles: string;
  }
> = {
  ka: {
    headerTitle: 'სკოლის კანცელარია',
    headerSubtitle: 'შიდა საქმისწარმოება და დოკუმენტბრუნვა · Google Drive',
    menuTitle: 'კანცელარიის მენიუ',
    collapseMenu: 'მენიუს შეკეცვა',
    expandMenu: 'მენიუს გაშლა',
    groupWorkflow: 'საქმისწარმოება',
    groupArchive: 'შაბლონები და არქივი',
    adminPanelBtn: 'სამართავი პანელი',
    studentAdminBtn: 'მოსწავლის პორტალი',
    backToSiteBtn: 'საიტზე დაბრუნება',
    tabDocuments: 'შიდა დოკუმენტები',
    tabCorrespondence: 'წერილები (შემოსული / გასული)',
    tabInventory: 'ინვენტარიზაცია',
    tabFinance: 'ფინანსური ჟურნალი',
    tabStudents: 'მოსწავლეები და ჩანაწერები',
    tabNotes: 'ჩანაწერები და ოქმები',
    tabTemplates: 'დოკუმენტების შაბლონები',
    tabFiles: 'Drive ფაილების არქივი',
  },
  es: {
    headerTitle: 'Cancillería Escolar',
    headerSubtitle: 'Gestión documental interna · Google Drive',
    menuTitle: 'Menú de cancillería',
    collapseMenu: 'Contraer menú',
    expandMenu: 'Expandir menú',
    groupWorkflow: 'Gestión interna',
    groupArchive: 'Plantillas y archivo',
    adminPanelBtn: 'Panel de gestión',
    studentAdminBtn: 'Portal del Alumno',
    backToSiteBtn: 'Volver al sitio',
    tabDocuments: 'Documentos internos',
    tabCorrespondence: 'Correspondencia',
    tabInventory: 'Inventario',
    tabFinance: 'Libro financiero',
    tabStudents: 'Alumnado y notas',
    tabNotes: 'Notas y actas',
    tabTemplates: 'Plantillas (1 clic)',
    tabFiles: 'Archivos en Drive',
  },
  eu: {
    headerTitle: 'Eskolako Idazkaritza',
    headerSubtitle: 'Barne dokumentazioa eta kudeaketa · Google Drive',
    menuTitle: 'Idazkaritza menua',
    collapseMenu: 'Menua tolestu',
    expandMenu: 'Menua zabaldu',
    groupWorkflow: 'Barne kudeaketa',
    groupArchive: 'Txantiloiak eta artxiboa',
    adminPanelBtn: 'Kudeaketa panela',
    studentAdminBtn: 'Ikaslearen Ataria',
    backToSiteBtn: 'Webgunera itzuli',
    tabDocuments: 'Barne dokumentuak',
    tabCorrespondence: 'Gutunak (Sarrera / Irteera)',
    tabInventory: 'Inbentarioa',
    tabFinance: 'Finantza erregistroa',
    tabStudents: 'Ikasleak eta oharrak',
    tabNotes: 'Oharrak eta aktak',
    tabTemplates: 'Txantiloiak (klik 1)',
    tabFiles: 'Drive fitxategiak',
  },
};

export const KancelariaPage: React.FC<KancelariaPageProps> = ({
  isOpen,
  lang,
  user,
  isAuthorizedAdmin,
  onOpenAdminPanel,
  onOpenStudentAdmin,
  onBackToSite,
  onSuccess,
  onError,
}) => {
  const t = TRANSLATIONS[lang];
  const copy = KANCELARIA_NAV_COPY[lang];
  const [activeTab, setActiveTab] = useState<ChancelleryTab>('documents');
  const [counts, setCounts] = useState<Record<ChancelleryTab, number>>({
    documents: 0,
    correspondence: 0,
    inventory: 0,
    finance: 0,
    students: 0,
    notes: 0,
    templates: 3,
    files: 0,
  });
  const [registrations, setRegistrations] = useState<StudentRegistration[]>([]);
  const contentScrollRef = useRef<HTMLDivElement>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('kancelaria_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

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

  useEffect(() => {
    if (
      !isOpen ||
      !isAuthorizedAdmin ||
      !user?.emailVerified ||
      user?.email !== ADMIN_BOOTSTRAP_EMAIL
    ) {
      setRegistrations([]);
      return;
    }
    const q = query(collection(db, 'studentRegistrations'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        setRegistrations(
          snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as StudentRegistration),
        );
      },
      () => {
        // Silently ignore if secondary admin doesn't have list rights
      },
    );
    return () => unsub();
  }, [isOpen, isAuthorizedAdmin, user?.email, user?.emailVerified]);

  if (!isOpen) return null;

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('kancelaria_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleSelectTab = (tabKey: ChancelleryTab) => {
    setActiveTab(tabKey);
    contentScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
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

  const navGroups: Array<{
    id: string;
    title: string;
    items: Array<{
      key: ChancelleryTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      count: number;
    }>;
  }> = [
    {
      id: 'workflow',
      title: copy.groupWorkflow,
      items: [
        {
          key: 'documents',
          label: copy.tabDocuments,
          icon: FileText,
          count: counts.documents,
        },
        {
          key: 'correspondence',
          label: copy.tabCorrespondence,
          icon: Mail,
          count: counts.correspondence,
        },
        {
          key: 'inventory',
          label: copy.tabInventory,
          icon: Boxes,
          count: counts.inventory,
        },
        {
          key: 'finance',
          label: copy.tabFinance,
          icon: Wallet,
          count: counts.finance,
        },
        {
          key: 'students',
          label: copy.tabStudents,
          icon: Users,
          count: counts.students,
        },
        {
          key: 'notes',
          label: copy.tabNotes,
          icon: StickyNote,
          count: counts.notes,
        },
      ],
    },
    {
      id: 'archive',
      title: copy.groupArchive,
      items: [
        {
          key: 'templates',
          label: copy.tabTemplates,
          icon: FilePlus2,
          count: counts.templates,
        },
        {
          key: 'files',
          label: copy.tabFiles,
          icon: Archive,
          count: counts.files,
        },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FBF9F5] w-full h-[100dvh] flex flex-col overflow-hidden"
      role="region"
      aria-label={copy.headerTitle}
    >
      {/* Full-Screen Sticky Top Workspace Bar (Identical structure to Admin Panel) */}
      <header className="bg-white border-b border-[#E5DDD0] px-4 sm:px-6 lg:px-8 py-3 shrink-0">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#8B1E24]/10 flex items-center justify-center text-[#8B1E24] shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base sm:text-xl font-semibold text-[#1C1917] truncate">
                  {copy.headerTitle}
                </h1>
                <span className="hidden md:inline-block text-[11px] font-mono px-2 py-0.5 rounded bg-[#F3EDE2] text-[#57534E] border border-[#E5DDD0]">
                  /mmartveli/kancelaria
                </span>
              </div>
              <p className="text-xs text-[#57534E] truncate hidden sm:block">
                {copy.headerSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onOpenStudentAdmin}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-[#1C1917] transition-colors cursor-pointer"
            >
              <GraduationCap className="w-3.5 h-3.5 text-[#8B1E24]" />
              <span>{copy.studentAdminBtn}</span>
            </button>

            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-[#1C1917] transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-[#8B1E24]" />
              <span>{copy.adminPanelBtn}</span>
            </button>

            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#1C1917] rounded-lg text-xs font-medium cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.adminSignOutBtn}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#1C1917] hover:bg-[#8B1E24] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{copy.backToSiteBtn}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Area */}
      {!user ? (
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
          <div className="max-w-md mx-auto my-12 bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center shadow-sm">
            <ShieldCheck className="w-10 h-10 text-[#8B1E24] mx-auto mb-4" />
            <h2 className="font-display text-xl font-semibold text-[#1C1917] mb-2">
              {copy.headerTitle}
            </h2>
            <p className="text-sm text-[#57534E] leading-relaxed mb-6">
              კანცელარიაში შესასვლელად გაიარეთ სკოლის ადმინისტრატორის ავტორიზაცია Google ანგარიშით.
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
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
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
          {/* Collapsible Desktop Sidebar */}
          <aside
            aria-label={copy.menuTitle}
            className={`hidden lg:flex flex-col shrink-0 bg-white border-r border-[#E5DDD0] transition-[width] duration-200 overflow-y-auto overflow-x-hidden ${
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
                  {copy.menuTitle}
                </span>
              )}
              <button
                type="button"
                onClick={toggleSidebar}
                title={sidebarCollapsed ? copy.expandMenu : copy.collapseMenu}
                aria-label={sidebarCollapsed ? copy.expandMenu : copy.collapseMenu}
                className="w-9 h-9 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] text-[#1C1917] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            </div>

            <nav className="flex-1 p-2.5 space-y-4">
              {navGroups.map((group, groupIdx) => (
                <div
                  key={group.id}
                  className={groupIdx > 0 ? 'pt-3 border-t border-[#E5DDD0]' : ''}
                >
                  {!sidebarCollapsed && (
                    <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#78716C]">
                      {group.title}
                    </div>
                  )}
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.key;
                      const badgeTitle = `${item.label} (${item.count})`;

                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => handleSelectTab(item.key)}
                          title={sidebarCollapsed ? badgeTitle : undefined}
                          aria-label={badgeTitle}
                          aria-current={isActive ? 'page' : undefined}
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

                          {sidebarCollapsed ? (
                            <span
                              className={`absolute top-1 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold tabular-nums flex items-center justify-center border-2 ${
                                isActive
                                  ? 'bg-[#6E161B] text-white border-[#8B1E24]'
                                  : 'bg-[#F3EDE2] text-[#57534E] border-white'
                              }`}
                            >
                              {item.count}
                            </span>
                          ) : (
                            <span
                              className={`shrink-0 min-w-[22px] h-5 px-1.5 rounded-full text-[11px] font-semibold tabular-nums inline-flex items-center justify-center ${
                                isActive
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
                  </div>
                </div>
              ))}
            </nav>

            <div className="p-2.5 border-t border-[#E5DDD0] space-y-1">
              <button
                type="button"
                onClick={onOpenStudentAdmin}
                title={sidebarCollapsed ? copy.studentAdminBtn : undefined}
                className={`w-full flex items-center rounded-xl transition-colors cursor-pointer text-[#57534E] hover:bg-[#F3EDE2] hover:text-[#1C1917] ${
                  sidebarCollapsed ? 'justify-center h-11 px-0' : 'gap-2.5 px-3 py-2.5 text-left'
                }`}
              >
                <GraduationCap className="w-4 h-4 shrink-0 text-[#8B1E24]" />
                {!sidebarCollapsed && (
                  <span className="text-xs font-medium truncate">{copy.studentAdminBtn}</span>
                )}
              </button>
              <button
                type="button"
                onClick={onOpenAdminPanel}
                title={sidebarCollapsed ? copy.adminPanelBtn : undefined}
                className={`w-full flex items-center rounded-xl transition-colors cursor-pointer text-[#57534E] hover:bg-[#F3EDE2] hover:text-[#1C1917] ${
                  sidebarCollapsed ? 'justify-center h-11 px-0' : 'gap-2.5 px-3 py-2.5 text-left'
                }`}
              >
                <Settings className="w-4 h-4 shrink-0 text-[#8B1E24]" />
                {!sidebarCollapsed && (
                  <span className="text-xs font-medium truncate">{copy.adminPanelBtn}</span>
                )}
              </button>
            </div>
          </aside>

          {/* Main Scrollable Content Pane */}
          <div
            ref={contentScrollRef}
            className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6"
          >
            <div className="max-w-6xl mx-auto space-y-6 pb-10">
              {/* Mobile & Tablet Tag-Cloud Navigation */}
              <nav
                aria-label={copy.menuTitle}
                className="lg:hidden flex flex-wrap gap-1.5 p-2 bg-white border border-[#E5DDD0] rounded-xl"
              >
                {allNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleSelectTab(item.key)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#8B1E24] text-white shadow-xs'
                          : 'bg-[#FBF9F5] text-[#57534E] hover:bg-[#F3EDE2] hover:text-[#1C1917] border border-[#E5DDD0]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.label}</span>
                      <span
                        className={`min-w-[20px] h-4 px-1.5 rounded-full text-[10px] font-semibold tabular-nums inline-flex items-center justify-center ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#F3EDE2] text-[#57534E]'
                        }`}
                      >
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </nav>

              <ChancelleryWorkspace
                lang={lang}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                hideInlineTabs
                adminEmail={user?.email || undefined}
                studentRegistrations={registrations}
                onCountsChange={setCounts}
                onSuccess={onSuccess}
                onError={onError}
              />
            </div>
          </div>
        </div>
        </AdminGate>
      )}
    </div>
  );
};
