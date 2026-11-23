import React, { useEffect, useRef, useState } from 'react';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Archive,
  ArrowLeft,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Reply,
  ScrollText,
  Settings,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  Users,
  Vote,
  X,
} from 'lucide-react';
import { IMAGES, INITIAL_ABOUT_FALLBACK } from '../data/initialContent';
import { auth, googleProvider } from '../firebase';
import { TRANSLATIONS } from '../locales';
import {
  adminCreateBlogPost,
  adminCreateBook,
  adminCreateCalendarNote,
  adminCreateEvent,
  adminCreateGalleryItem,
  adminCreateMaterial,
  adminCreatePartner,
  adminCreatePoll,
  adminCreatePublicDocument,
  adminDeleteDoc,
  adminSaveSchoolSettings,
  adminUpdateBlogPost,
  adminUpdateBook,
  adminUpdateCalendarNote,
  adminUpdateEvent,
  adminUpdateGalleryItem,
  adminUpdateMaterial,
  adminUpdatePartner,
  adminUpdatePoll,
  adminUpdatePublicDocument,
  seedInitialContentToFirestore,
  seedInitialPartnersToFirestore,
  seedInitialPollsToFirestore,
  seedInitialPublicDocumentsToFirestore,
  subscribeAdminCollection,
  updateContactMessageStatus,
  updateRegistrationStatus,
  updateReservationStatus,
} from '../services/firestoreService';
import {
  BlogPost,
  Book,
  BookReservation,
  CalendarNote,
  ContactMessage,
  ElectronicMaterial,
  GalleryItem,
  Language,
  MAX_LENGTHS,
  Partner,
  Poll,
  PollCounts,
  PollOption,
  PublicDocument,
  SchoolEvent,
  SchoolSettings,
  StudentRegistration,
} from '../types';
import { isValidGaMeasurementId } from '../utils/analytics';
import {
  copyFirestoreRulesToClipboard,
  PRISMATIC_RULES_CONSOLE_URL,
} from '../utils/firestoreErrors';
import { checkImgbbStatus, uploadImageToImgbb } from '../utils/imgbb';
import { isSafeHref, normalizeLinkUrl, stripHtml } from '../utils/richText';
import { ImageUploadField } from './ImageUploadField';
import { RichTextEditor } from './RichTextEditor';

function formatAdminError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (raw.includes('Missing or insufficient permissions')) {
    return 'წვდომის შეზღუდვა Firestore-ში: გთხოვთ გადაამოწმოთ ადმინისტრატორის ანგარიში ან გამოაქვეყნოთ განახლებული firestore.rules Firebase Console-ში.';
  }
  return raw || fallback;
}

interface AdminDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenKancelaria: () => void;
  onOpenStudentAdmin: () => void;
  lang: Language;
  user: User | null;
  isAuthorizedAdmin: boolean;
  settings: SchoolSettings;
  booksInDb: Book[];
  eventsInDb: SchoolEvent[];
  calendarNotesInDb: CalendarNote[];
  blogPostsInDb: BlogPost[];
  materialsInDb: ElectronicMaterial[];
  galleryInDb: GalleryItem[];
  publicDocumentsInDb: PublicDocument[];
  partnersInDb: Partner[];
  pollsInDb: Poll[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

type AdminTab =
  | 'library'
  | 'events'
  | 'blog'
  | 'community'
  | 'polls'
  | 'registrations'
  | 'messages'
  | 'about'
  | 'partners'
  | 'settings';
type LocalizedField = Record<Language, string>;

const EMPTY_LOC: LocalizedField = { ka: '', es: '', eu: '' };

const LANG_LABEL: Record<Language, string> = {
  ka: 'KA · ქართული',
  es: 'ES · Español',
  eu: 'EU · Euskara',
};

const ADMIN_NAV_TEXT: Record<
  Language,
  {
    menuTitle: string;
    collapseMenu: string;
    expandMenu: string;
    groupContent: string;
    groupRequests: string;
    groupSchool: string;
    groupOffice: string;
    chancelleryBtn: string;
    studentAdminBtn: string;
  }
> = {
  ka: {
    menuTitle: 'სამართავი მენიუ',
    collapseMenu: 'მენიუს შეკეცვა',
    expandMenu: 'მენიუს გაშლა',
    groupContent: 'სასკოლო კონტენტი',
    groupRequests: 'მომართვები და ჯავშნები',
    groupSchool: 'სკოლა და პარამეტრები',
    groupOffice: 'შიდა ოფისი და პორტალი',
    chancelleryBtn: 'კანცელარია',
    studentAdminBtn: 'მოსწავლის პორტალი',
  },
  es: {
    menuTitle: 'Menú de gestión',
    collapseMenu: 'Contraer menú',
    expandMenu: 'Expandir menú',
    groupContent: 'Contenido escolar',
    groupRequests: 'Solicitudes y mensajes',
    groupSchool: 'Escuela y ajustes',
    groupOffice: 'Oficina interna y portal',
    chancelleryBtn: 'Cancillería',
    studentAdminBtn: 'Portal del Alumno',
  },
  eu: {
    menuTitle: 'Kudeaketa menua',
    collapseMenu: 'Menua tolestu',
    expandMenu: 'Menua zabaldu',
    groupContent: 'Eskolako edukia',
    groupRequests: 'Eskaerak eta mezuak',
    groupSchool: 'Eskola eta ezarpenak',
    groupOffice: 'Barne bulegoa eta ataria',
    chancelleryBtn: 'Idazkaritza',
    studentAdminBtn: 'Ikaslearen Ataria',
  },
};

function hasAnyValue(loc: LocalizedField): boolean {
  return Boolean(loc.ka.trim() || loc.es.trim() || loc.eu.trim());
}

function LangDots({ values, activeLang }: { values: LocalizedField; activeLang: Language }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold">
      {(['ka', 'es', 'eu'] as Language[]).map((code) => {
        const filled = values[code].trim().length > 0;
        const isCurrent = activeLang === code;
        return (
          <span
            key={code}
            className={`px-1.5 py-0.5 rounded uppercase ${
              isCurrent
                ? 'bg-[#8B1E24] text-white'
                : filled
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-[#F3EDE2] text-[#78716C]'
            }`}
          >
            {code}
          </span>
        );
      })}
    </span>
  );
}

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({
  isOpen,
  onClose,
  onOpenKancelaria,
  onOpenStudentAdmin,
  lang,
  user,
  isAuthorizedAdmin,
  settings,
  booksInDb,
  eventsInDb,
  calendarNotesInDb,
  blogPostsInDb,
  materialsInDb,
  galleryInDb,
  publicDocumentsInDb,
  partnersInDb,
  pollsInDb,
  onSuccess,
  onError,
}) => {
  const t = TRANSLATIONS[lang];
  const [activeTab, setActiveTab] = useState<AdminTab>('library');
  const [editLang, setEditLang] = useState<Language>('ka');

  const [reservations, setReservations] = useState<BookReservation[]>([]);
  const [registrations, setRegistrations] = useState<StudentRegistration[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [messageFilter, setMessageFilter] = useState<'all' | ContactMessage['status']>('all');
  const [replyingMessageId, setReplyingMessageId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [seeding, setSeeding] = useState(false);
  const contentScrollRef = useRef<HTMLDivElement>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('admin_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('admin_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleSelectTab = (tabKey: AdminTab) => {
    setActiveTab(tabKey);
    contentScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Lock background page scroll while full-screen Admin panel is open so only a single scrollbar renders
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

  // Settings Form Draft
  const [settingsDraft, setSettingsDraft] = useState<SchoolSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsRulesWarning, setSettingsRulesWarning] = useState<
    null | 'banner_and_polls' | 'banner_core' | 'about_only' | 'base_only'
  >(null);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings, isOpen]);

  // Add/Edit Book Form
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [bookTitle, setBookTitle] = useState<LocalizedField>(EMPTY_LOC);
  const [bookDesc, setBookDesc] = useState<LocalizedField>(EMPTY_LOC);
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookAgeGroup, setBookAgeGroup] = useState('6–10 წელი');
  const [bookCategory, setBookCategory] = useState('ზღაპრები');
  const [bookCopies, setBookCopies] = useState('2');
  const [bookAvailableCopies, setBookAvailableCopies] = useState('2');
  const [bookImageUrl, setBookImageUrl] = useState<string>(IMAGES.libraryShowcase);

  // Add/Edit Project (Event) Form
  const [eventsSubTab, setEventsSubTab] = useState<'projects' | 'calendarNotes'>('projects');
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [evTitle, setEvTitle] = useState<LocalizedField>(EMPTY_LOC);
  const [evDesc, setEvDesc] = useState<LocalizedField>(EMPTY_LOC);
  const [evType, setEvType] = useState<'upcoming' | 'completed'>('upcoming');
  const [evDate, setEvDate] = useState('');
  const [evDateIso, setEvDateIso] = useState('');
  const [evLocation, setEvLocation] = useState('Cl. Reyes Católicos, 20, Vitoria-Gasteiz');
  const [evImageUrl, setEvImageUrl] = useState<string>(IMAGES.culturalWorkshop);

  // Add/Edit Calendar Note (Open Category + Optional Rest/Holiday Toggle)
  const [editingCalNoteId, setEditingCalNoteId] = useState<string | null>(null);
  const [calNoteTitle, setCalNoteTitle] = useState<LocalizedField>(EMPTY_LOC);
  const [calNoteBody, setCalNoteBody] = useState<LocalizedField>(EMPTY_LOC);
  const [calNoteDate, setCalNoteDate] = useState('');
  const [calNoteTime, setCalNoteTime] = useState('');
  const [calNoteCategory, setCalNoteCategory] = useState('შეხვედრა / კრება');
  const [calNoteIsHoliday, setCalNoteIsHoliday] = useState(false);

  // Add/Edit Blog Form
  const [editingBlogId, setEditingBlogId] = useState<string | null>(null);
  const [blogTitle, setBlogTitle] = useState<LocalizedField>(EMPTY_LOC);
  const [blogExcerpt, setBlogExcerpt] = useState<LocalizedField>(EMPTY_LOC);
  const [blogContent, setBlogContent] = useState<LocalizedField>(EMPTY_LOC);
  const [blogAuthor, setBlogAuthor] = useState('სკოლის ადმინისტრაცია');
  const [blogDate, setBlogDate] = useState('');
  const [blogImageUrl, setBlogImageUrl] = useState<string>(IMAGES.heroClassroom);

  // Add/Edit E-Material Form
  const [editingMatId, setEditingMatId] = useState<string | null>(null);
  const [matTitle, setMatTitle] = useState<LocalizedField>(EMPTY_LOC);
  const [matDesc, setMatDesc] = useState<LocalizedField>(EMPTY_LOC);
  const [matSubject, setMatSubject] = useState<ElectronicMaterial['subject']>('language');
  const [matFormat, setMatFormat] = useState<ElectronicMaterial['format']>('PDF');
  const [matAge, setMatAge] = useState('6–12 წელი');
  const [matUrl, setMatUrl] = useState('');

  // Add/Edit Gallery Form
  const [editingGalleryId, setEditingGalleryId] = useState<string | null>(null);
  const [galTitle, setGalTitle] = useState<LocalizedField>(EMPTY_LOC);
  const [galCat, setGalCat] = useState<GalleryItem['category']>('school');
  const [galDate, setGalDate] = useState('');
  const [galImages, setGalImages] = useState<string[]>([]);
  const [galManualUrl, setGalManualUrl] = useState('');
  const [galShowInAbout, setGalShowInAbout] = useState(false);
  const [galUploadProgress, setGalUploadProgress] = useState<{ done: number; total: number } | null>(
    null,
  );

  // Add/Edit Public Document Form (About Us)
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [docTitle, setDocTitle] = useState<LocalizedField>(EMPTY_LOC);
  const [docDesc, setDocDesc] = useState<LocalizedField>(EMPTY_LOC);
  const [docType, setDocType] = useState<PublicDocument['docType']>('statute');
  const [docDate, setDocDate] = useState('2026–2027');
  const [docUrl, setDocUrl] = useState('');
  const [savingDoc, setSavingDoc] = useState(false);
  const [seedingDocs, setSeedingDocs] = useState(false);
  const [preserveStarterDocs, setPreserveStarterDocs] = useState(true);

  // Add/Edit Partner Form
  const [editingPartnerId, setEditingPartnerId] = useState<string | null>(null);
  const [partnerName, setPartnerName] = useState<LocalizedField>(EMPTY_LOC);
  const [partnerDesc, setPartnerDesc] = useState<LocalizedField>(EMPTY_LOC);
  const [partnerCategory, setPartnerCategory] = useState('კულტურული პარტნიორი');
  const [partnerUrl, setPartnerUrl] = useState('');
  const [savingPartner, setSavingPartner] = useState(false);
  const [seedingPartners, setSeedingPartners] = useState(false);
  const [preserveStarterPartners, setPreserveStarterPartners] = useState(true);
  const [imgbbReady, setImgbbReady] = useState<boolean | null>(null);

  // Add/Edit Poll Form
  const [editingPollId, setEditingPollId] = useState<string | null>(null);
  const [pollQuestion, setPollQuestion] = useState<LocalizedField>(EMPTY_LOC);
  const [pollDesc, setPollDesc] = useState<LocalizedField>(EMPTY_LOC);
  const [pollOptions, setPollOptions] = useState<LocalizedField[]>([
    { ...EMPTY_LOC },
    { ...EMPTY_LOC },
  ]);
  const [pollClosesAt, setPollClosesAt] = useState('მიმდინარე გამოკითხვა');
  const [pollAllowVoting, setPollAllowVoting] = useState(true);
  const [savingPoll, setSavingPoll] = useState(false);
  const [seedingPolls, setSeedingPolls] = useState(false);
  const [preserveStarterPolls, setPreserveStarterPolls] = useState(true);
  const [togglingPollsSection, setTogglingPollsSection] = useState(false);

  useEffect(() => {
    if (!isOpen || !isAuthorizedAdmin) return;

    let cancelled = false;
    void checkImgbbStatus().then((ready) => {
      if (!cancelled) setImgbbReady(ready);
    });

    const unsubRes = subscribeAdminCollection<BookReservation>(
      'bookReservations',
      'createdAt',
      setReservations,
    );
    const unsubReg = subscribeAdminCollection<StudentRegistration>(
      'studentRegistrations',
      'createdAt',
      setRegistrations,
    );
    const unsubMsg = subscribeAdminCollection<ContactMessage>(
      'contactMessages',
      'createdAt',
      setMessages,
    );

    return () => {
      cancelled = true;
      unsubRes();
      unsubReg();
      unsubMsg();
    };
  }, [isOpen, isAuthorizedAdmin]);

  if (!isOpen) return null;

  const resetBookForm = () => {
    setEditingBookId(null);
    setBookTitle(EMPTY_LOC);
    setBookDesc(EMPTY_LOC);
    setBookAuthor('');
    setBookAgeGroup('6–10 წელი');
    setBookCategory('ზღაპრები');
    setBookCopies('2');
    setBookAvailableCopies('2');
    setBookImageUrl(IMAGES.libraryShowcase);
  };

  const resetEventForm = () => {
    setEditingEventId(null);
    setEvTitle(EMPTY_LOC);
    setEvDesc(EMPTY_LOC);
    setEvType('upcoming');
    setEvDate('');
    setEvDateIso('');
    setEvLocation('Cl. Reyes Católicos, 20, Vitoria-Gasteiz');
    setEvImageUrl(IMAGES.culturalWorkshop);
  };

  const resetCalNoteForm = () => {
    setEditingCalNoteId(null);
    setCalNoteTitle(EMPTY_LOC);
    setCalNoteBody(EMPTY_LOC);
    setCalNoteDate('');
    setCalNoteTime('');
    setCalNoteCategory('შეხვედრა / კრება');
    setCalNoteIsHoliday(false);
  };

  const resetBlogForm = () => {
    setEditingBlogId(null);
    setBlogTitle(EMPTY_LOC);
    setBlogExcerpt(EMPTY_LOC);
    setBlogContent(EMPTY_LOC);
    setBlogAuthor('სკოლის ადმინისტრაცია');
    setBlogDate('');
    setBlogImageUrl(IMAGES.heroClassroom);
  };

  const resetMatForm = () => {
    setEditingMatId(null);
    setMatTitle(EMPTY_LOC);
    setMatDesc(EMPTY_LOC);
    setMatSubject('language');
    setMatFormat('PDF');
    setMatAge('6–12 წელი');
    setMatUrl('');
  };

  const resetGalleryForm = () => {
    setEditingGalleryId(null);
    setGalTitle(EMPTY_LOC);
    setGalCat('school');
    setGalDate('');
    setGalImages([]);
    setGalManualUrl('');
    setGalShowInAbout(false);
  };

  const resetDocForm = () => {
    setEditingDocId(null);
    setDocTitle(EMPTY_LOC);
    setDocDesc(EMPTY_LOC);
    setDocType('statute');
    setDocDate('2026–2027');
    setDocUrl('');
  };

  const resetPartnerForm = () => {
    setEditingPartnerId(null);
    setPartnerName(EMPTY_LOC);
    setPartnerDesc(EMPTY_LOC);
    setPartnerCategory('კულტურული პარტნიორი');
    setPartnerUrl('');
  };

  const resetPollForm = () => {
    setEditingPollId(null);
    setPollQuestion(EMPTY_LOC);
    setPollDesc(EMPTY_LOC);
    setPollOptions([{ ...EMPTY_LOC }, { ...EMPTY_LOC }]);
    setPollClosesAt('მიმდინარე გამოკითხვა');
    setPollAllowVoting(true);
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

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const added = await seedInitialContentToFirestore();
      onSuccess(`${t.adminSeedDone} (${added})`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Seed failed');
    } finally {
      setSeeding(false);
    }
  };

  const handleSeedPartners = async () => {
    setSeedingPartners(true);
    try {
      const added = await seedInitialPartnersToFirestore();
      if (added > 0) {
        onSuccess(`საწყისი პარტნიორები ჩაიტვირთა ბაზაში (${added})`);
      } else {
        onSuccess('საწყისი პარტნიორები უკვე შენახულია ბაზაში');
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Seed partners failed');
    } finally {
      setSeedingPartners(false);
    }
  };

  type SettingLocKey =
    | 'announcementText'
    | 'announcementLinkLabel'
    | 'registrationNotice'
    | 'heroTitle'
    | 'heroSubtitle'
    | 'programLead'
    | 'schedule'
    | 'seoDescription'
    | 'aboutHistory'
    | 'aboutRules'
    | 'aboutAdmissions'
    | 'aboutOther';

  const getSettingLoc = (baseKey: SettingLocKey): string => {
    const suffix = editLang === 'ka' ? 'Ka' : editLang === 'es' ? 'Es' : 'Eu';
    return (settingsDraft[`${baseKey}${suffix}` as keyof SchoolSettings] as string) || '';
  };

  const setSettingLoc = (baseKey: SettingLocKey, val: string) => {
    const suffix = editLang === 'ka' ? 'Ka' : editLang === 'es' ? 'Es' : 'Eu';
    setSettingsDraft((prev) => ({
      ...prev,
      [`${baseKey}${suffix}`]: val,
    }));
  };

  const getSettingLocMap = (baseKey: SettingLocKey): LocalizedField => ({
    ka: (settingsDraft[`${baseKey}Ka` as keyof SchoolSettings] as string) || '',
    es: (settingsDraft[`${baseKey}Es` as keyof SchoolSettings] as string) || '',
    eu: (settingsDraft[`${baseKey}Eu` as keyof SchoolSettings] as string) || '',
  });

  const pendingReservationsCount = reservations.filter((r) => r.status === 'pending').length;
  const newRegistrationsCount = registrations.filter((r) => r.status === 'new').length;
  const unreadMessagesCount = messages.filter((m) => m.status === 'unread').length;

  const buildReplySubject = (m: ContactMessage) => {
    const subj = (m.subject || '').trim();
    if (!subj) return 'Re: წმ. ილია მართლის სკოლა';
    return /^re:/i.test(subj) ? subj : `Re: ${subj}`;
  };

  const buildReplyBody = (m: ContactMessage, customReply?: string) => {
    const replyPart = (customReply || '').trim();
    const greeting = `გამარჯობა ${m.senderName},\n\n`;
    const quote = `\n\n--- ${m.senderName} (${m.email}) ---\n${m.message}`;
    return replyPart ? `${replyPart}${quote}` : `${greeting}${quote}`;
  };

  const buildGmailReplyUrl = (m: ContactMessage, customReply?: string) => {
    const params = new URLSearchParams({
      view: 'cm',
      fs: '1',
      to: m.email,
      su: buildReplySubject(m),
      body: buildReplyBody(m, customReply),
    });
    return `https://mail.google.com/mail/?${params.toString()}`;
  };

  const buildMailtoReplyUrl = (m: ContactMessage, customReply?: string) => {
    const subject = encodeURIComponent(buildReplySubject(m));
    const body = encodeURIComponent(buildReplyBody(m, customReply));
    return `mailto:${encodeURIComponent(m.email)}?subject=${subject}&body=${body}`;
  };

  const markMessageReadOnReply = (m: ContactMessage) => {
    if (m.status === 'unread') {
      updateContactMessageStatus(m.id, 'read').catch(() => {});
    }
  };

  const filteredMessages = messages.filter((m) =>
    messageFilter === 'all' ? true : m.status === messageFilter,
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FBF9F5] w-full h-[100dvh] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
    >
      {/* Full-Screen Sticky Top Workspace Bar */}
      <header className="bg-white border-b border-[#E5DDD0] px-4 sm:px-6 lg:px-8 py-3 shrink-0">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#8B1E24]/10 flex items-center justify-center text-[#8B1E24] shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="admin-modal-title"
                className="font-display text-base sm:text-xl font-semibold text-[#1C1917] truncate"
              >
                {t.adminTitle}
              </h2>
              <p className="text-xs text-[#57534E] truncate hidden sm:block">{t.adminSubtitle}</p>
            </div>
          </div>

          {/* Right Toolbar Controls: Chancellery Quick Link + Editing Language Switcher + Auth + Back to Site */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {isAuthorizedAdmin && (
              <>
                <button
                  type="button"
                  onClick={onOpenKancelaria}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer bg-[#FBF3E0] hover:bg-[#F5E6C4] text-[#8B1E24] border-[#C58B17]/40"
                >
                  <Briefcase className="w-3.5 h-3.5 shrink-0" />
                  <span>{ADMIN_NAV_TEXT[lang].chancelleryBtn}</span>
                  <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
                </button>

                <div className="inline-flex items-center gap-1.5 bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg p-1">
                  <span className="hidden md:inline-flex items-center gap-1 pl-2 pr-1 text-[11px] font-medium text-[#57534E]">
                    <Globe className="w-3.5 h-3.5 text-[#8B1E24]" />
                    {t.editLangLabel}
                  </span>
                  {(['ka', 'es', 'eu'] as Language[]).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setEditLang(code)}
                      className={`min-h-[34px] px-2.5 sm:px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        editLang === code
                          ? 'bg-[#8B1E24] text-white shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {code === 'ka' ? 'ქარ' : code === 'es' ? 'ES' : 'EU'}
                    </button>
                  ))}
                </div>
              </>
            )}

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
              onClick={onClose}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#1C1917] hover:bg-[#8B1E24] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t.backToSiteBtn}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Area */}
      {!user ? (
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
          <div className="max-w-md mx-auto my-12 bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center shadow-sm">
            <ShieldCheck className="w-10 h-10 text-[#8B1E24] mx-auto mb-4" />
            <h3 className="font-display text-xl font-semibold text-[#1C1917] mb-2">
              {t.adminTitle}
            </h3>
            <p className="text-sm text-[#57534E] leading-relaxed mb-6">{t.adminSubtitle}</p>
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
        (() => {
          const navCopy = ADMIN_NAV_TEXT[lang];
          const navGroups: Array<{
            id: string;
            title: string;
            items: Array<{
              key: AdminTab | 'kancelaria' | 'studentAdmin';
              label: string;
              icon: React.ComponentType<{ className?: string }>;
              count: number | null;
              hasAlert?: boolean;
              isExternalRoute?: boolean;
            }>;
          }> = [
            {
              id: 'content',
              title: navCopy.groupContent,
              items: [
                {
                  key: 'library',
                  label: t.adminTabLibrary,
                  icon: BookOpen,
                  count: pendingReservationsCount > 0 ? pendingReservationsCount : booksInDb.length,
                  hasAlert: pendingReservationsCount > 0,
                },
                {
                  key: 'events',
                  label: t.adminTabEvents,
                  icon: Calendar,
                  count: eventsInDb.length + calendarNotesInDb.length,
                },
                {
                  key: 'blog',
                  label: t.adminTabBlog,
                  icon: FileText,
                  count: blogPostsInDb.length + materialsInDb.length,
                },
                {
                  key: 'community',
                  label: t.adminTabCommunity,
                  icon: ImageIcon,
                  count: galleryInDb.length,
                },
                {
                  key: 'polls',
                  label: t.adminTabPolls,
                  icon: Vote,
                  count: pollsInDb.length,
                },
              ],
            },
            {
              id: 'requests',
              title: navCopy.groupRequests,
              items: [
                {
                  key: 'registrations',
                  label: t.adminTabRegistrations,
                  icon: Users,
                  count:
                    newRegistrationsCount > 0 ? newRegistrationsCount : registrations.length,
                  hasAlert: newRegistrationsCount > 0,
                },
                {
                  key: 'messages',
                  label: t.adminTabMessages,
                  icon: Mail,
                  count: unreadMessagesCount > 0 ? unreadMessagesCount : messages.length,
                  hasAlert: unreadMessagesCount > 0,
                },
              ],
            },
            {
              id: 'school',
              title: navCopy.groupSchool,
              items: [
                {
                  key: 'about',
                  label: t.adminTabAbout,
                  icon: ScrollText,
                  count: publicDocumentsInDb.length,
                },
                {
                  key: 'partners',
                  label: t.adminTabPartners,
                  icon: Building2,
                  count: partnersInDb.length,
                },
                {
                  key: 'settings',
                  label: t.adminTabSettings,
                  icon: Settings,
                  count: null,
                },
              ],
            },
            {
              id: 'office',
              title: navCopy.groupOffice,
              items: [
                {
                  key: 'kancelaria',
                  label: navCopy.chancelleryBtn,
                  icon: Briefcase,
                  count: null,
                  isExternalRoute: true,
                },
                {
                  key: 'studentAdmin',
                  label: navCopy.studentAdminBtn,
                  icon: GraduationCap,
                  count: null,
                  isExternalRoute: true,
                },
              ],
            },
          ];

          const allNavItems = navGroups.flatMap((g) => g.items);

          return (
            <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
              {/* Collapsible Desktop Sidebar */}
              <aside
                aria-label={navCopy.menuTitle}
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
                      {navCopy.menuTitle}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={toggleSidebar}
                    title={sidebarCollapsed ? navCopy.expandMenu : navCopy.collapseMenu}
                    aria-label={sidebarCollapsed ? navCopy.expandMenu : navCopy.collapseMenu}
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
                          const badgeTitle =
                            item.count !== null ? `${item.label} (${item.count})` : item.label;

                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => {
                                if (item.key === 'kancelaria') {
                                  onOpenKancelaria();
                                } else if (item.key === 'studentAdmin') {
                                  onOpenStudentAdmin();
                                } else {
                                  handleSelectTab(item.key);
                                }
                              }}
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
                                  <span className="text-xs font-medium truncate">
                                    {item.label}
                                  </span>
                                )}
                              </span>

                              {item.count !== null &&
                                (sidebarCollapsed ? (
                                  <span
                                    className={`absolute top-1 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold tabular-nums flex items-center justify-center border-2 ${
                                      item.hasAlert
                                        ? isActive
                                          ? 'bg-white text-[#8B1E24] border-[#8B1E24]'
                                          : 'bg-[#8B1E24] text-white border-white'
                                        : isActive
                                          ? 'bg-[#6E161B] text-white border-[#8B1E24]'
                                          : 'bg-[#F3EDE2] text-[#57534E] border-white'
                                    }`}
                                  >
                                    {item.count}
                                  </span>
                                ) : (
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
                                ))}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </nav>
              </aside>

              {/* Main Scrollable Content Pane */}
              <div
                ref={contentScrollRef}
                className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6"
              >
                <div className="max-w-6xl mx-auto space-y-6 pb-10">
                  {/* Database Seed Banner if catalog is empty */}
                  {booksInDb.length === 0 && (
                    <div className="bg-[#FBF3E0] border border-[#C58B17]/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <Database className="w-5 h-5 text-[#C58B17] shrink-0" />
                        <p className="text-sm text-[#1C1917]">
                          Firestore კატალოგი ცარიელია — დააჭირეთ ღილაკს საწყისი წიგნების, პროექტებისა და მასალების ბაზაში ასატვირთად.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={seeding}
                        onClick={handleSeed}
                        className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg cursor-pointer shrink-0"
                      >
                        {seeding ? t.loadingText : t.adminSeedBtn}
                      </button>
                    </div>
                  )}

                  {/* Mobile & Tablet Multi-Row Wrap-Chip Navigation (Modern Tag-Cloud Grid) */}
                  <nav
                    aria-label={navCopy.menuTitle}
                    className="lg:hidden flex flex-wrap gap-1.5 p-2 bg-white border border-[#E5DDD0] rounded-xl"
                  >
                    {allNavItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => {
                            if (item.key === 'kancelaria') {
                              onOpenKancelaria();
                            } else if (item.key === 'studentAdmin') {
                              onOpenStudentAdmin();
                            } else {
                              handleSelectTab(item.key);
                            }
                          }}
                          aria-current={isActive ? 'page' : undefined}
                          className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#8B1E24] text-white shadow-xs'
                              : 'bg-[#FBF9F5] text-[#57534E] hover:bg-[#F3EDE2] hover:text-[#1C1917] border border-[#E5DDD0]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span>{item.label}</span>
                          {item.count !== null && (
                            <span
                              className={`min-w-[20px] h-4 px-1.5 rounded-full text-[10px] font-semibold tabular-nums inline-flex items-center justify-center ${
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

              {/* TAB 1: Library & Book Reservations */}
              {activeTab === 'library' && (
                <div className="space-y-8">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#1C1917] mb-3">
                      წიგნის დაჯავშნის მოთხოვნები ({reservations.length})
                    </h3>
                    {reservations.length === 0 ? (
                      <div className="bg-white border border-[#E5DDD0] rounded-xl p-6 text-sm text-[#57534E]">
                        დაჯავშნის მოთხოვნები ჯერ არ შემოსულა.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {reservations.map((res) => (
                          <div
                            key={res.id}
                            className="bg-white border border-[#E5DDD0] rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                                <span className="font-semibold text-[#8B1E24]">
                                  სტატუსი: {res.status}
                                </span>
                                <span>·</span>
                                <span className="tabular-nums">წაღების თარიღი: {res.pickupDate}</span>
                              </div>
                              <h4 className="font-display text-base font-semibold text-[#1C1917]">
                                {res.bookTitle}
                              </h4>
                              <p className="text-xs sm:text-sm text-[#57534E]">
                                მოსწავლე: <strong className="text-[#1C1917]">{res.studentName}</strong> · მშობელი:{' '}
                                <strong className="text-[#1C1917]">{res.parentName}</strong>
                              </p>
                              <p className="text-xs text-[#57534E] tabular-nums">
                                {res.contactPhone} · {res.contactEmail}
                              </p>
                              {res.notes && (
                                <p className="text-xs text-[#57534E] italic">„{res.notes}“</p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  updateReservationStatus(res, 'approved', booksInDb)
                                    .then(() => onSuccess('დაჯავშნა დადასტურდა'))
                                    .catch((e) => onError(String(e)))
                                }
                                className="min-h-[38px] px-3 py-1.5 text-xs font-medium bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#1C1917] rounded-lg cursor-pointer"
                              >
                                დადასტურება
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateReservationStatus(res, 'borrowed', booksInDb)
                                    .then(() => onSuccess('მონიშნულია გაცემულად'))
                                    .catch((e) => onError(String(e)))
                                }
                                className="min-h-[38px] px-3 py-1.5 text-xs font-medium bg-[#8B1E24] text-white hover:bg-[#70161B] rounded-lg cursor-pointer"
                              >
                                გაცემულია
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateReservationStatus(res, 'returned', booksInDb)
                                    .then(() => onSuccess('წიგნი დაბრუნებულია'))
                                    .catch((e) => onError(String(e)))
                                }
                                className="min-h-[38px] px-3 py-1.5 text-xs font-medium bg-emerald-700 text-white hover:bg-emerald-800 rounded-lg cursor-pointer"
                              >
                                დაბრუნებულია
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  adminDeleteDoc('bookReservations', res.id)
                                    .then(() => onSuccess('ჩანაწერი წაიშალა'))
                                    .catch((e) => onError(String(e)))
                                }
                                aria-label="Delete reservation"
                                className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Add / Edit Book Form & Catalog */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6 border-t border-[#E5DDD0]">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const resolvedTitleKa =
                          bookTitle.ka.trim() || bookTitle.es.trim() || bookTitle.eu.trim();
                        if (!resolvedTitleKa) {
                          onError(t.validationRequired);
                          return;
                        }
                        const copies = Math.max(1, parseInt(bookCopies, 10) || 1);
                        const avail = Math.max(
                          0,
                          Math.min(copies, parseInt(bookAvailableCopies, 10) || 0),
                        );
                        try {
                          if (editingBookId) {
                            await adminUpdateBook(editingBookId, {
                              titleKa: resolvedTitleKa,
                              titleEs: bookTitle.es,
                              titleEu: bookTitle.eu,
                              author: bookAuthor,
                              ageGroup: bookAgeGroup,
                              category: bookCategory,
                              descriptionKa: bookDesc.ka,
                              descriptionEs: bookDesc.es,
                              descriptionEu: bookDesc.eu,
                              imageUrl: bookImageUrl.trim() || IMAGES.libraryShowcase,
                              totalCopies: copies,
                              availableCopies: avail,
                              status: avail > 0 ? 'available' : 'borrowed',
                            });
                            onSuccess('წიგნი განახლდა');
                          } else {
                            await adminCreateBook({
                              titleKa: resolvedTitleKa,
                              titleEs: bookTitle.es,
                              titleEu: bookTitle.eu,
                              author: bookAuthor,
                              ageGroup: bookAgeGroup,
                              category: bookCategory,
                              descriptionKa: bookDesc.ka,
                              descriptionEs: bookDesc.es,
                              descriptionEu: bookDesc.eu,
                              imageUrl: bookImageUrl.trim() || IMAGES.libraryShowcase,
                              totalCopies: copies,
                              availableCopies: copies,
                              status: 'available',
                              isPublished: true,
                            });
                            onSuccess('ახალი წიგნი დაემატა ბიბლიოთეკას');
                          }
                          resetBookForm();
                        } catch (err) {
                          onError(err instanceof Error ? err.message : 'Error');
                        }
                      }}
                      className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-xl p-5 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-semibold text-[#1C1917] flex items-center gap-2">
                          <Plus className="w-4 h-4 text-[#8B1E24]" />
                          <span>{editingBookId ? 'წიგნის რედაქტირება' : 'ახალი წიგნის დამატება'}</span>
                        </h4>
                        {editingBookId && (
                          <button
                            type="button"
                            onClick={resetBookForm}
                            className="text-xs text-[#8B1E24] hover:underline cursor-pointer"
                          >
                            {t.cancelBtn}
                          </button>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-medium text-[#57534E]">
                            წიგნის სათაური ({LANG_LABEL[editLang]}) *
                          </label>
                          <LangDots values={bookTitle} activeLang={editLang} />
                        </div>
                        <input
                          type="text"
                          required={!hasAnyValue(bookTitle)}
                          maxLength={MAX_LENGTHS.title}
                          placeholder={`სათაური (${editLang.toUpperCase()})`}
                          value={bookTitle[editLang]}
                          onChange={(e) =>
                            setBookTitle((prev) => ({ ...prev, [editLang]: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                        />
                      </div>

                      <input
                        type="text"
                        required
                        maxLength={MAX_LENGTHS.name}
                        placeholder="ავტორი *"
                        value={bookAuthor}
                        onChange={(e) => setBookAuthor(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                      />

                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          required
                          maxLength={MAX_LENGTHS.ageGroup}
                          placeholder="ასაკი"
                          value={bookAgeGroup}
                          onChange={(e) => setBookAgeGroup(e.target.value)}
                          className="px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                        />
                        <input
                          type="text"
                          required
                          maxLength={MAX_LENGTHS.category}
                          placeholder="კატეგორია"
                          value={bookCategory}
                          onChange={(e) => setBookCategory(e.target.value)}
                          className="px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] text-[#57534E] mb-1">სულ ეგზემპლარი</label>
                          <input
                            type="number"
                            min={1}
                            max={500}
                            required
                            value={bookCopies}
                            onChange={(e) => setBookCopies(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg tabular-nums"
                          />
                        </div>
                        {editingBookId && (
                          <div>
                            <label className="block text-[11px] text-[#57534E] mb-1">თავისუფალი</label>
                            <input
                              type="number"
                              min={0}
                              max={500}
                              required
                              value={bookAvailableCopies}
                              onChange={(e) => setBookAvailableCopies(e.target.value)}
                              className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg tabular-nums"
                            />
                          </div>
                        )}
                      </div>

                      <ImageUploadField
                        lang={lang}
                        label="წიგნის ყდა / სურათი"
                        value={bookImageUrl}
                        onChange={setBookImageUrl}
                        onUploadSuccess={onSuccess}
                        onUploadError={onError}
                      />

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[#57534E]">
                            აღწერა ({LANG_LABEL[editLang]})
                          </span>
                          <LangDots values={bookDesc} activeLang={editLang} />
                        </div>
                        <RichTextEditor
                          uiLang={lang}
                          editorKey={`book-desc-${editingBookId || 'new'}-${editLang}`}
                          value={bookDesc[editLang]}
                          onChange={(html) =>
                            setBookDesc((prev) => ({ ...prev, [editLang]: html }))
                          }
                          placeholder={`წიგნის აღწერა (${editLang.toUpperCase()})`}
                          maxLength={MAX_LENGTHS.bookDesc}
                          minHeightClass="min-h-[110px]"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full min-h-[44px] py-2.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg cursor-pointer"
                      >
                        {editingBookId ? t.saveChangesBtn : 'წიგნის შენახვა'}
                      </button>
                    </form>

                    <div className="lg:col-span-6 space-y-2">
                      <h4 className="font-display text-base font-semibold text-[#1C1917] mb-2">
                        ბიბლიოთეკის წიგნები ბაზაში ({booksInDb.length})
                      </h4>
                      {booksInDb.map((b) => (
                        <div
                          key={b.id}
                          className="bg-white border border-[#E5DDD0] rounded-lg px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#1C1917] truncate">{b.titleKa}</p>
                            <p className="text-xs text-[#57534E] tabular-nums">
                              {b.author} · {b.availableCopies}/{b.totalCopies} თავისუფალი
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={t.editBtn}
                              onClick={() => {
                                setEditingBookId(b.id);
                                setBookTitle({
                                  ka: b.titleKa || '',
                                  es: b.titleEs || '',
                                  eu: b.titleEu || '',
                                });
                                setBookDesc({
                                  ka: b.descriptionKa || '',
                                  es: b.descriptionEs || '',
                                  eu: b.descriptionEu || '',
                                });
                                setBookAuthor(b.author);
                                setBookAgeGroup(b.ageGroup);
                                setBookCategory(b.category);
                                setBookCopies(String(b.totalCopies));
                                setBookAvailableCopies(String(b.availableCopies));
                                setBookImageUrl(b.imageUrl || IMAGES.libraryShowcase);
                              }}
                              className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                adminDeleteDoc('books', b.id)
                                  .then(() => onSuccess('წიგნი წაიშალა'))
                                  .catch((e) => onError(String(e)))
                              }
                              className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Projects & Calendar Notes */}
              {activeTab === 'events' && (
                <div className="space-y-6">
                  <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg">
                    <button
                      type="button"
                      onClick={() => setEventsSubTab('projects')}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        eventsSubTab === 'projects'
                          ? 'bg-white text-[#8B1E24] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      პროექტები და დიდი ღონისძიებები ({eventsInDb.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setEventsSubTab('calendarNotes')}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        eventsSubTab === 'calendarNotes'
                          ? 'bg-white text-[#8B1E24] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      ჩანაწერის დამატება კალენდარში ({calendarNotesInDb.length})
                    </button>
                  </div>

                  {eventsSubTab === 'calendarNotes' ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const resolvedTitleKa =
                            calNoteTitle.ka.trim() ||
                            calNoteTitle.es.trim() ||
                            calNoteTitle.eu.trim();
                          if (!resolvedTitleKa || !calNoteDate) {
                            onError(t.validationRequired);
                            return;
                          }
                          const cleanCat = calNoteCategory.trim();
                          const inferredNoteType: CalendarNote['noteType'] = calNoteIsHoliday
                            ? 'holiday'
                            : /შეხვედრ|კრებ|reuni|bilera|meeting/i.test(cleanCat)
                              ? 'meeting'
                              : 'notice';
                          try {
                            if (editingCalNoteId) {
                              await adminUpdateCalendarNote(editingCalNoteId, {
                                titleKa: resolvedTitleKa,
                                titleEs: calNoteTitle.es,
                                titleEu: calNoteTitle.eu,
                                noteKa: calNoteBody.ka,
                                noteEs: calNoteBody.es,
                                noteEu: calNoteBody.eu,
                                eventDate: calNoteDate,
                                timeLabel: calNoteTime,
                                noteType: inferredNoteType,
                                category: cleanCat,
                              });
                              onSuccess('კალენდრის ჩანაწერი განახლდა');
                            } else {
                              await adminCreateCalendarNote({
                                titleKa: resolvedTitleKa,
                                titleEs: calNoteTitle.es,
                                titleEu: calNoteTitle.eu,
                                noteKa: calNoteBody.ka,
                                noteEs: calNoteBody.es,
                                noteEu: calNoteBody.eu,
                                eventDate: calNoteDate,
                                timeLabel: calNoteTime,
                                noteType: inferredNoteType,
                                category: cleanCat,
                                isPublished: true,
                              });
                              onSuccess('ჩანაწერი დაემატა კალენდარში');
                            }
                            resetCalNoteForm();
                          } catch (err) {
                            onError(err instanceof Error ? err.message : 'Error');
                          }
                        }}
                        className="lg:col-span-6 bg-white border border-[#E5DDD0] rounded-xl p-5 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-display text-base font-semibold text-[#1C1917]">
                            {editingCalNoteId
                              ? 'კალენდრის ჩანაწერის რედაქტირება'
                              : 'ჩანაწერის დამატება კალენდარში'}
                          </h4>
                          {editingCalNoteId && (
                            <button
                              type="button"
                              onClick={resetCalNoteForm}
                              className="text-xs text-[#8B1E24] hover:underline cursor-pointer"
                            >
                              {t.cancelBtn}
                            </button>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-medium text-[#57534E]">
                              სათაური ({LANG_LABEL[editLang]}) *
                            </label>
                            <LangDots values={calNoteTitle} activeLang={editLang} />
                          </div>
                          <input
                            type="text"
                            required={!hasAnyValue(calNoteTitle)}
                            maxLength={MAX_LENGTHS.title}
                            placeholder="მაგ: მშობელთა კრება / შეხვედრა საორგანიზაციო საკითხებზე"
                            value={calNoteTitle[editLang]}
                            onChange={(e) =>
                              setCalNoteTitle((prev) => ({ ...prev, [editLang]: e.target.value }))
                            }
                            className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="block text-xs font-medium text-[#57534E]">
                            კატეგორია (ღია ველი — აირჩიეთ ან ჩაწერეთ სასურველი)
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            placeholder="მაგ: შეხვედრა, მშობელთა კრება, ექსკურსია, დასვენების დღე..."
                            value={calNoteCategory}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCalNoteCategory(val);
                              if (/დასვენებ|არდადეგ|დღესასწ|festiv|vacacion|oporr/i.test(val)) {
                                setCalNoteIsHoliday(true);
                              }
                            }}
                            className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                          />
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { label: 'შეხვედრა / კრება', holiday: false },
                              { label: 'მოკლე შეტყობინება', holiday: false },
                              { label: 'დასვენების დღე', holiday: true },
                              { label: 'ექსკურსია / ღონისძიება', holiday: false },
                            ].map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() => {
                                  setCalNoteCategory(preset.label);
                                  setCalNoteIsHoliday(preset.holiday);
                                }}
                                className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                                  calNoteCategory.trim() === preset.label
                                    ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                                    : 'bg-[#FBF9F5] text-[#57534E] border-[#E5DDD0] hover:bg-[#F3EDE2]'
                                }`}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="date"
                            required
                            aria-label="თარიღი"
                            value={calNoteDate}
                            onChange={(e) => setCalNoteDate(e.target.value)}
                            className="px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                          />

                          <input
                            type="text"
                            maxLength={40}
                            placeholder="დრო (მაგ. 12:30, არასავალდებულო)"
                            value={calNoteTime}
                            onChange={(e) => setCalNoteTime(e.target.value)}
                            className="px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                          />
                        </div>

                        <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#FBF9F5] border border-[#E5DDD0] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={calNoteIsHoliday}
                            onChange={(e) => setCalNoteIsHoliday(e.target.checked)}
                            className="mt-0.5 h-4 w-4 accent-emerald-700 rounded cursor-pointer"
                          />
                          <span className="text-xs text-[#1C1917] leading-relaxed">
                            <span className="font-semibold">დასვენების / არასასწავლო დღე</span> — მონიშვნის შემთხვევაში, კვირა დღესაც რომ დაემთხვეს, კალენდარში აღარ გამოჩნდება როგორც სასწავლო დღე.
                          </span>
                        </label>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-medium text-[#57534E]">
                              მოკლე მესიჯი / დეტალები ({LANG_LABEL[editLang]})
                            </label>
                            <LangDots values={calNoteBody} activeLang={editLang} />
                          </div>
                          <textarea
                            rows={4}
                            maxLength={1500}
                            placeholder="მაგ: მშობლებთან ერთად განვიხილავთ საგაზაფხულო ღონისძიების დეტალებს..."
                            value={calNoteBody[editLang]}
                            onChange={(e) =>
                              setCalNoteBody((prev) => ({ ...prev, [editLang]: e.target.value }))
                            }
                            className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                          />
                        </div>

                        <button
                          type="submit"
                          className="w-full min-h-[44px] py-2.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg cursor-pointer"
                        >
                          {editingCalNoteId ? t.saveChangesBtn : 'კალენდარში დამატება'}
                        </button>
                      </form>

                      <div className="lg:col-span-5 space-y-2">
                        <h4 className="font-display text-base font-semibold text-[#1C1917]">
                          დამატებული ჩანაწერები ({calendarNotesInDb.length})
                        </h4>
                        {calendarNotesInDb.length === 0 ? (
                          <div className="bg-white border border-[#E5DDD0] rounded-lg p-6 text-xs text-[#57534E] text-center">
                            კალენდარში ჩანაწერები ჯერ არ არის დამატებული.
                          </div>
                        ) : (
                          calendarNotesInDb.map((note) => (
                            <div
                              key={note.id}
                              className="bg-white border border-[#E5DDD0] rounded-lg px-4 py-3 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#1C1917] truncate">
                                  {note.titleKa}
                                </p>
                                <p className="text-xs text-[#57534E] tabular-nums flex flex-wrap items-center gap-1.5">
                                  <span>{note.eventDate}</span>
                                  {note.timeLabel && <span>· {note.timeLabel}</span>}
                                  <span>
                                    ·{' '}
                                    {note.category?.trim()
                                      ? note.category.trim()
                                      : note.noteType === 'meeting'
                                        ? 'შეხვედრა / კრება'
                                        : note.noteType === 'holiday'
                                          ? 'დასვენების დღე'
                                          : 'შეტყობინება'}
                                  </span>
                                  {note.noteType === 'holiday' && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold">
                                      არასასწავლო
                                    </span>
                                  )}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  aria-label={t.editBtn}
                                  onClick={() => {
                                    setEditingCalNoteId(note.id);
                                    setCalNoteTitle({
                                      ka: note.titleKa || '',
                                      es: note.titleEs || '',
                                      eu: note.titleEu || '',
                                    });
                                    setCalNoteBody({
                                      ka: note.noteKa || '',
                                      es: note.noteEs || '',
                                      eu: note.noteEu || '',
                                    });
                                    setCalNoteDate(note.eventDate);
                                    setCalNoteTime(note.timeLabel || '');
                                    setCalNoteCategory(
                                      note.category?.trim() ||
                                        (note.noteType === 'holiday'
                                          ? 'დასვენების დღე'
                                          : note.noteType === 'meeting'
                                            ? 'შეხვედრა / კრება'
                                            : 'მოკლე შეტყობინება'),
                                    );
                                    setCalNoteIsHoliday(note.noteType === 'holiday');
                                  }}
                                  className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    adminDeleteDoc('calendarNotes', note.id)
                                      .then(() => onSuccess('ჩანაწერი წაიშალა'))
                                      .catch((e) => onError(String(e)))
                                  }
                                  className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const resolvedTitleKa =
                        evTitle.ka.trim() || evTitle.es.trim() || evTitle.eu.trim();
                      const resolvedDescKa =
                        evDesc.ka.trim() || evDesc.es.trim() || evDesc.eu.trim();
                      if (!resolvedTitleKa || !resolvedDescKa) {
                        onError(t.validationRequired);
                        return;
                      }
                      try {
                        if (editingEventId) {
                          await adminUpdateEvent(editingEventId, {
                            titleKa: resolvedTitleKa,
                            titleEs: evTitle.es,
                            titleEu: evTitle.eu,
                            descriptionKa: resolvedDescKa,
                            descriptionEs: evDesc.es,
                            descriptionEu: evDesc.eu,
                            eventType: evType,
                            dateLabel: evDate,
                            eventDate: evDateIso,
                            location: evLocation,
                            imageUrl: evImageUrl.trim() || IMAGES.culturalWorkshop,
                          });
                          onSuccess('პროექტი განახლდა');
                        } else {
                          await adminCreateEvent({
                            titleKa: resolvedTitleKa,
                            titleEs: evTitle.es,
                            titleEu: evTitle.eu,
                            descriptionKa: resolvedDescKa,
                            descriptionEs: evDesc.es,
                            descriptionEu: evDesc.eu,
                            eventType: evType,
                            dateLabel: evDate,
                            eventDate: evDateIso,
                            location: evLocation,
                            imageUrl: evImageUrl.trim() || IMAGES.culturalWorkshop,
                            isPublished: true,
                          });
                          onSuccess('პროექტი დაემატა');
                        }
                        resetEventForm();
                      } catch (err) {
                        onError(err instanceof Error ? err.message : 'Error');
                      }
                    }}
                    className="lg:col-span-6 bg-white border border-[#E5DDD0] rounded-xl p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-base font-semibold text-[#1C1917]">
                        {editingEventId ? 'პროექტის რედაქტირება' : 'ახალი პროექტის დამატება'}
                      </h4>
                      {editingEventId && (
                        <button
                          type="button"
                          onClick={resetEventForm}
                          className="text-xs text-[#8B1E24] hover:underline cursor-pointer"
                        >
                          {t.cancelBtn}
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-[#57534E]">
                          პროექტის სათაური ({LANG_LABEL[editLang]}) *
                        </label>
                        <LangDots values={evTitle} activeLang={editLang} />
                      </div>
                      <input
                        type="text"
                        required={!hasAnyValue(evTitle)}
                        maxLength={MAX_LENGTHS.title}
                        placeholder={`სათაური (${editLang.toUpperCase()})`}
                        value={evTitle[editLang]}
                        onChange={(e) =>
                          setEvTitle((prev) => ({ ...prev, [editLang]: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <select
                        value={evType}
                        onChange={(e) => setEvType(e.target.value as 'upcoming' | 'completed')}
                        className="px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      >
                        <option value="upcoming">დაგეგმილი პროექტი</option>
                        <option value="completed">ჩატარებული პროექტი</option>
                      </select>
                      <input
                        type="text"
                        required
                        maxLength={MAX_LENGTHS.dateLabel}
                        placeholder="თარიღის ტექსტი (მაგ. 25 მაისი · 12:00) *"
                        value={evDate}
                        onChange={(e) => setEvDate(e.target.value)}
                        className="px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />
                      <input
                        type="date"
                        aria-label="კალენდრის თარიღი"
                        title="კალენდრის ზუსტი თარიღი (არასავალდებულო)"
                        value={evDateIso}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEvDateIso(val);
                          if (val && !evDate.trim()) {
                            const [yy, mm, dd] = val.split('-').map(Number);
                            const kaMonths = [
                              'იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი',
                              'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი',
                            ];
                            if (yy && mm && dd && kaMonths[mm - 1]) {
                              setEvDate(`${dd} ${kaMonths[mm - 1]}, ${yy}`);
                            }
                          }
                        }}
                        className="px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />
                    </div>

                    <input
                      type="text"
                      required
                      maxLength={MAX_LENGTHS.location}
                      placeholder="ლოკაცია *"
                      value={evLocation}
                      onChange={(e) => setEvLocation(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                    />

                    <ImageUploadField
                      lang={lang}
                      label="პროექტის სურათი"
                      value={evImageUrl}
                      onChange={setEvImageUrl}
                      onUploadSuccess={onSuccess}
                      onUploadError={onError}
                    />

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#57534E]">
                          პროექტის აღწერა ({LANG_LABEL[editLang]}) *
                        </span>
                        <LangDots values={evDesc} activeLang={editLang} />
                      </div>
                        <RichTextEditor
                          uiLang={lang}
                          editorKey={`event-desc-${editingEventId || 'new'}-${editLang}`}
                          value={evDesc[editLang]}
                          onChange={(html) =>
                            setEvDesc((prev) => ({ ...prev, [editLang]: html }))
                          }
                          placeholder={`პროექტის სრული აღწერა (${editLang.toUpperCase()})`}
                          maxLength={MAX_LENGTHS.eventDesc}
                          defaultHeight={240}
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full min-h-[44px] py-2.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg cursor-pointer"
                      >
                        {editingEventId ? t.saveChangesBtn : 'გამოქვეყნება'}
                      </button>
                    </form>

                    <div className="lg:col-span-5 space-y-2">
                    <h4 className="font-display text-base font-semibold text-[#1C1917]">
                      გამოქვეყნებული პროექტები ({eventsInDb.length})
                    </h4>
                    {eventsInDb.map((ev) => (
                      <div
                        key={ev.id}
                        className="bg-white border border-[#E5DDD0] rounded-lg px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#1C1917] truncate">{ev.titleKa}</p>
                          <p className="text-xs text-[#57534E]">
                            {ev.eventType === 'upcoming' ? t.eventUpcomingLabel : t.eventCompletedLabel} ·{' '}
                            {ev.dateLabel}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={t.editBtn}
                            onClick={() => {
                              setEditingEventId(ev.id);
                              setEvTitle({
                                ka: ev.titleKa || '',
                                es: ev.titleEs || '',
                                eu: ev.titleEu || '',
                              });
                              setEvDesc({
                                ka: ev.descriptionKa || '',
                                es: ev.descriptionEs || '',
                                eu: ev.descriptionEu || '',
                              });
                              setEvType(ev.eventType);
                              setEvDate(ev.dateLabel);
                              setEvDateIso(ev.eventDate || '');
                              setEvLocation(ev.location);
                              setEvImageUrl(ev.imageUrl || IMAGES.culturalWorkshop);
                            }}
                            className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              adminDeleteDoc('events', ev.id)
                                .then(() => onSuccess('პროექტი წაიშალა'))
                                .catch((e) => onError(String(e)))
                            }
                            className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  </div>
                  )}
                </div>
              )}

              {/* TAB 3: Blog & E-Materials */}
              {activeTab === 'blog' && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
                  {/* Left: Blog Posts */}
                  <div className="xl:col-span-7 space-y-4">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const resolvedTitleKa =
                          blogTitle.ka.trim() || blogTitle.es.trim() || blogTitle.eu.trim();
                        const resolvedExcerptKa =
                          blogExcerpt.ka.trim() || blogExcerpt.es.trim() || blogExcerpt.eu.trim();
                        const resolvedContentKa =
                          blogContent.ka.trim() || blogContent.es.trim() || blogContent.eu.trim();

                        if (!resolvedTitleKa || !resolvedExcerptKa || !resolvedContentKa) {
                          onError(t.validationRequired);
                          return;
                        }
                        try {
                          if (editingBlogId) {
                            await adminUpdateBlogPost(editingBlogId, {
                              titleKa: resolvedTitleKa,
                              titleEs: blogTitle.es,
                              titleEu: blogTitle.eu,
                              excerptKa: resolvedExcerptKa,
                              excerptEs: blogExcerpt.es,
                              excerptEu: blogExcerpt.eu,
                              contentKa: resolvedContentKa,
                              contentEs: blogContent.es,
                              contentEu: blogContent.eu,
                              author: blogAuthor,
                              publishedDate: blogDate,
                              imageUrl: blogImageUrl.trim() || IMAGES.heroClassroom,
                            });
                            onSuccess('ბლოგის სტატია განახლდა');
                          } else {
                            await adminCreateBlogPost({
                              titleKa: resolvedTitleKa,
                              titleEs: blogTitle.es,
                              titleEu: blogTitle.eu,
                              excerptKa: resolvedExcerptKa,
                              excerptEs: blogExcerpt.es,
                              excerptEu: blogExcerpt.eu,
                              contentKa: resolvedContentKa,
                              contentEs: blogContent.es,
                              contentEu: blogContent.eu,
                              author: blogAuthor,
                              publishedDate: blogDate,
                              imageUrl: blogImageUrl.trim() || IMAGES.heroClassroom,
                              isPublished: true,
                            });
                            onSuccess('ბლოგის სტატია გამოქვეყნდა');
                          }
                          resetBlogForm();
                        } catch (err) {
                          onError(err instanceof Error ? err.message : 'Error');
                        }
                      }}
                      className="bg-white border border-[#E5DDD0] rounded-xl p-5 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-semibold text-[#1C1917]">
                          {editingBlogId ? 'სტატიის რედაქტირება' : 'ახალი ბლოგის სტატია'}
                        </h4>
                        {editingBlogId && (
                          <button
                            type="button"
                            onClick={resetBlogForm}
                            className="text-xs text-[#8B1E24] hover:underline cursor-pointer"
                          >
                            {t.cancelBtn}
                          </button>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-medium text-[#57534E]">
                            სტატიის სათაური ({LANG_LABEL[editLang]}) *
                          </label>
                          <LangDots values={blogTitle} activeLang={editLang} />
                        </div>
                        <input
                          type="text"
                          required={!hasAnyValue(blogTitle)}
                          maxLength={MAX_LENGTHS.blogTitle}
                          placeholder={`სათაური (${editLang.toUpperCase()})`}
                          value={blogTitle[editLang]}
                          onChange={(e) =>
                            setBlogTitle((prev) => ({ ...prev, [editLang]: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          required
                          maxLength={MAX_LENGTHS.author}
                          placeholder="ავტორი *"
                          value={blogAuthor}
                          onChange={(e) => setBlogAuthor(e.target.value)}
                          className="px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        />
                        <input
                          type="text"
                          required
                          maxLength={MAX_LENGTHS.shortDate}
                          placeholder="თარიღი *"
                          value={blogDate}
                          onChange={(e) => setBlogDate(e.target.value)}
                          className="px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        />
                      </div>

                      <ImageUploadField
                        lang={lang}
                        label="სტატიის მთავარი სურათი"
                        value={blogImageUrl}
                        onChange={setBlogImageUrl}
                        onUploadSuccess={onSuccess}
                        onUploadError={onError}
                      />

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[#57534E]">
                            მოკლე ანოტაცია ({LANG_LABEL[editLang]}) *
                          </span>
                          <LangDots values={blogExcerpt} activeLang={editLang} />
                        </div>
                        <RichTextEditor
                          uiLang={lang}
                          editorKey={`blog-excerpt-${editingBlogId || 'new'}-${editLang}`}
                          value={blogExcerpt[editLang]}
                          onChange={(html) =>
                            setBlogExcerpt((prev) => ({ ...prev, [editLang]: html }))
                          }
                          placeholder={`მოკლე ანოტაცია (${editLang.toUpperCase()})`}
                          maxLength={MAX_LENGTHS.excerpt}
                          minHeightClass="min-h-[95px]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[#57534E]">
                            სტატიის სრული ტექსტი ({LANG_LABEL[editLang]}) *
                          </span>
                          <LangDots values={blogContent} activeLang={editLang} />
                        </div>
                        <RichTextEditor
                          uiLang={lang}
                          editorKey={`blog-content-${editingBlogId || 'new'}-${editLang}`}
                          value={blogContent[editLang]}
                          onChange={(html) =>
                            setBlogContent((prev) => ({ ...prev, [editLang]: html }))
                          }
                          placeholder={`სტატიის სრული ტექსტი (${editLang.toUpperCase()})`}
                          maxLength={MAX_LENGTHS.blogContent}
                          defaultHeight={300}
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full min-h-[44px] py-2.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg cursor-pointer"
                      >
                        {editingBlogId ? t.saveChangesBtn : 'სტატიის გამოქვეყნება'}
                      </button>
                    </form>

                    {blogPostsInDb.map((p) => (
                      <div
                        key={p.id}
                        className="bg-white border border-[#E5DDD0] rounded-lg px-4 py-3 flex items-center justify-between gap-2"
                      >
                        <span className="text-sm font-medium text-[#1C1917] truncate">{p.titleKa}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={t.editBtn}
                            onClick={() => {
                              setEditingBlogId(p.id);
                              setBlogTitle({
                                ka: p.titleKa || '',
                                es: p.titleEs || '',
                                eu: p.titleEu || '',
                              });
                              setBlogExcerpt({
                                ka: p.excerptKa || '',
                                es: p.excerptEs || '',
                                eu: p.excerptEu || '',
                              });
                              setBlogContent({
                                ka: p.contentKa || '',
                                es: p.contentEs || '',
                                eu: p.contentEu || '',
                              });
                              setBlogAuthor(p.author);
                              setBlogDate(p.publishedDate);
                              setBlogImageUrl(p.imageUrl || IMAGES.heroClassroom);
                            }}
                            className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              adminDeleteDoc('blogPosts', p.id)
                                .then(() => onSuccess('სტატია წაიშალა'))
                                .catch((e) => onError(String(e)))
                            }
                            className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Right: E-Materials */}
                  <div className="xl:col-span-5 space-y-4">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const resolvedTitleKa =
                          matTitle.ka.trim() || matTitle.es.trim() || matTitle.eu.trim();
                        const resolvedDescKa =
                          matDesc.ka.trim() || matDesc.es.trim() || matDesc.eu.trim();
                        if (!resolvedTitleKa || !resolvedDescKa) {
                          onError(t.validationRequired);
                          return;
                        }
                        try {
                          if (editingMatId) {
                            await adminUpdateMaterial(editingMatId, {
                              titleKa: resolvedTitleKa,
                              titleEs: matTitle.es,
                              titleEu: matTitle.eu,
                              descriptionKa: resolvedDescKa,
                              descriptionEs: matDesc.es,
                              descriptionEu: matDesc.eu,
                              subject: matSubject,
                              format: matFormat,
                              ageGroup: matAge,
                              resourceUrl: matUrl,
                            });
                            onSuccess('ელ-მასალა განახლდა');
                          } else {
                            await adminCreateMaterial({
                              titleKa: resolvedTitleKa,
                              titleEs: matTitle.es,
                              titleEu: matTitle.eu,
                              descriptionKa: resolvedDescKa,
                              descriptionEs: matDesc.es,
                              descriptionEu: matDesc.eu,
                              subject: matSubject,
                              format: matFormat,
                              ageGroup: matAge,
                              resourceUrl: matUrl,
                              isPublished: true,
                            });
                            onSuccess('ელ-მასალა დაემატა');
                          }
                          resetMatForm();
                        } catch (err) {
                          onError(err instanceof Error ? err.message : 'Error');
                        }
                      }}
                      className="bg-white border border-[#E5DDD0] rounded-xl p-5 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-semibold text-[#1C1917]">
                          {editingMatId ? 'ელ-მასალის რედაქტირება' : 'ახალი ელექტრონული მასალა'}
                        </h4>
                        {editingMatId && (
                          <button
                            type="button"
                            onClick={resetMatForm}
                            className="text-xs text-[#8B1E24] hover:underline cursor-pointer"
                          >
                            {t.cancelBtn}
                          </button>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-medium text-[#57534E]">
                            მასალის სათაური ({LANG_LABEL[editLang]}) *
                          </label>
                          <LangDots values={matTitle} activeLang={editLang} />
                        </div>
                        <input
                          type="text"
                          required={!hasAnyValue(matTitle)}
                          maxLength={MAX_LENGTHS.title}
                          placeholder={`სათაური (${editLang.toUpperCase()})`}
                          value={matTitle[editLang]}
                          onChange={(e) =>
                            setMatTitle((prev) => ({ ...prev, [editLang]: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={matSubject}
                          onChange={(e) =>
                            setMatSubject(e.target.value as ElectronicMaterial['subject'])
                          }
                          className="px-2 py-2.5 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        >
                          <option value="language">ქართული ენა</option>
                          <option value="history">ისტორია</option>
                          <option value="geography">გეოგრაფია</option>
                          <option value="culture">კულტურა</option>
                        </select>
                        <select
                          value={matFormat}
                          onChange={(e) =>
                            setMatFormat(e.target.value as ElectronicMaterial['format'])
                          }
                          className="px-2 py-2.5 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        >
                          <option value="PDF">PDF</option>
                          <option value="Worksheet">Worksheet</option>
                          <option value="Video">Video</option>
                          <option value="Audio">Audio</option>
                        </select>
                        <input
                          type="text"
                          required
                          maxLength={MAX_LENGTHS.ageGroup}
                          value={matAge}
                          onChange={(e) => setMatAge(e.target.value)}
                          className="px-2.5 py-2.5 text-xs bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        />
                      </div>

                      <input
                        type="url"
                        required
                        maxLength={MAX_LENGTHS.url}
                        placeholder="რესურსის ბმული (https://...) *"
                        value={matUrl}
                        onChange={(e) => setMatUrl(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                      />

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[#57534E]">
                            აღწერა ({LANG_LABEL[editLang]}) *
                          </span>
                          <LangDots values={matDesc} activeLang={editLang} />
                        </div>
                        <RichTextEditor
                          uiLang={lang}
                          editorKey={`mat-desc-${editingMatId || 'new'}-${editLang}`}
                          value={matDesc[editLang]}
                          onChange={(html) =>
                            setMatDesc((prev) => ({ ...prev, [editLang]: html }))
                          }
                          placeholder={`მოკლე აღწერა (${editLang.toUpperCase()})`}
                          maxLength={MAX_LENGTHS.materialDesc}
                          minHeightClass="min-h-[110px]"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full min-h-[44px] py-2.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg cursor-pointer"
                      >
                        {editingMatId ? t.saveChangesBtn : 'მასალის დამატება'}
                      </button>
                    </form>

                    {materialsInDb.map((m) => (
                      <div
                        key={m.id}
                        className="bg-white border border-[#E5DDD0] rounded-lg px-4 py-3 flex items-center justify-between gap-2"
                      >
                        <span className="text-sm font-medium text-[#1C1917] truncate">
                          {m.format} · {m.titleKa}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={t.editBtn}
                            onClick={() => {
                              setEditingMatId(m.id);
                              setMatTitle({
                                ka: m.titleKa || '',
                                es: m.titleEs || '',
                                eu: m.titleEu || '',
                              });
                              setMatDesc({
                                ka: m.descriptionKa || '',
                                es: m.descriptionEs || '',
                                eu: m.descriptionEu || '',
                              });
                              setMatSubject(m.subject);
                              setMatFormat(m.format);
                              setMatAge(m.ageGroup);
                              setMatUrl(m.resourceUrl);
                            }}
                            className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              adminDeleteDoc('eMaterials', m.id)
                                .then(() => onSuccess('მასალა წაიშალა'))
                                .catch((e) => onError(String(e)))
                            }
                            className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: Student Registrations */}
              {activeTab === 'registrations' && (
                <div className="space-y-4">
                  <div className="bg-white border border-[#E5DDD0] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#1C1917]">
                        მოსწავლეთა მიღების სტატუსი:{' '}
                        <span className={settings.registrationOpen ? 'text-emerald-700' : 'text-[#8B1E24]'}>
                          {settings.registrationOpen ? 'ჩართულია (ღიაა)' : 'გამორთულია (დახურულია)'}
                        </span>
                      </p>
                      <p className="text-xs text-[#57534E]">
                        წლიური რეგისტრაციის ჩართვა/გამორთვა შეგიძლიათ „პარამეტრები და ტექსტები“ განყოფილებიდან.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('settings')}
                      className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#1C1917] rounded-lg cursor-pointer"
                    >
                      {t.adminTabSettings}
                    </button>
                  </div>

                  <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                    მოსწავლეთა რეგისტრაციის განაცხადები ({registrations.length})
                  </h3>
                  {registrations.length === 0 ? (
                    <div className="bg-white border border-[#E5DDD0] rounded-xl p-6 text-sm text-[#57534E]">
                      რეგისტრაციის განაცხადები ჯერ არ არის.
                    </div>
                  ) : (
                    registrations.map((reg) => (
                      <div
                        key={reg.id}
                        className="bg-white border border-[#E5DDD0] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs text-[#57534E]">
                            <span className="font-semibold text-[#8B1E24]">სტატუსი: {reg.status}</span>
                            <span>·</span>
                            <span className="tabular-nums">ასაკი: {reg.age} წელი</span>
                            <span>·</span>
                            <span>დონე: {reg.georgianLevel}</span>
                          </div>
                          <h4 className="font-display text-base font-semibold text-[#1C1917]">
                            {reg.studentName}
                          </h4>
                          <p className="text-xs text-[#57534E]">
                            მშობელი: {reg.parentName} · {reg.phone} · {reg.email}
                          </p>
                          {reg.notes && <p className="text-xs text-[#57534E] italic">„{reg.notes}“</p>}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateRegistrationStatus(reg.id, 'reviewed')
                                .then(() => onSuccess('სტატუსი განახლდა'))
                                .catch((e) => onError(String(e)))
                            }
                            className="min-h-[38px] px-3 py-1.5 text-xs font-medium bg-[#F3EDE2] text-[#1C1917] rounded-lg cursor-pointer"
                          >
                            განხილულია
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateRegistrationStatus(reg.id, 'enrolled')
                                .then(() => onSuccess('მოსწავლე ჩაირიცხა'))
                                .catch((e) => onError(String(e)))
                            }
                            className="inline-flex items-center gap-1 min-h-[38px] px-3 py-1.5 text-xs font-medium bg-emerald-700 text-white rounded-lg cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>ჩარიცხულია</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              adminDeleteDoc('studentRegistrations', reg.id)
                                .then(() => onSuccess('განაცხადი წაიშალა'))
                                .catch((e) => onError(String(e)))
                            }
                            className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB 5: Incoming Contact Messages (Dedicated Menu + Reply Tools) */}
              {activeTab === 'messages' && (
                <div className="space-y-5">
                  <div className="bg-[#FBF3E0] border border-[#C58B17]/40 rounded-xl p-4 flex items-start gap-3">
                    <Reply className="w-5 h-5 text-[#8B1E24] shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm text-[#1C1917] leading-relaxed">
                      {t.messagesReplyGuide}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h4 className="font-display text-lg font-semibold text-[#1C1917]">
                      საკონტაქტო წერილები ({messages.length})
                    </h4>

                    <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg">
                      {(
                        [
                          { key: 'all', label: `${t.messagesFilterAll} (${messages.length})` },
                          {
                            key: 'unread',
                            label: `${t.messagesFilterUnread} (${messages.filter((m) => m.status === 'unread').length})`,
                          },
                          {
                            key: 'read',
                            label: `${t.messagesFilterRead} (${messages.filter((m) => m.status === 'read').length})`,
                          },
                          {
                            key: 'archived',
                            label: `${t.messagesFilterArchived} (${messages.filter((m) => m.status === 'archived').length})`,
                          },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setMessageFilter(tab.key)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            messageFilter === tab.key
                              ? 'bg-white text-[#8B1E24] shadow-xs'
                              : 'text-[#57534E] hover:text-[#1C1917]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredMessages.length === 0 ? (
                    <div className="bg-white border border-[#E5DDD0] rounded-xl p-8 text-center text-sm text-[#57534E]">
                      {t.messagesEmpty}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredMessages.map((m) => {
                        const isComposerOpen = replyingMessageId === m.id;
                        const draftText = replyDrafts[m.id] || '';
                        const gmailHref = buildGmailReplyUrl(m, draftText);
                        const mailtoHref = buildMailtoReplyUrl(m, draftText);

                        return (
                          <div
                            key={m.id}
                            className={`bg-white border rounded-xl p-4 sm:p-5 space-y-4 ${
                              m.status === 'unread' ? 'border-[#8B1E24]/45' : 'border-[#E5DDD0]'
                            }`}
                          >
                            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                              <div className="space-y-1.5 min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                                  <span
                                    className={`font-semibold uppercase px-2 py-0.5 rounded ${
                                      m.status === 'unread'
                                        ? 'bg-[#8B1E24]/10 text-[#8B1E24]'
                                        : m.status === 'read'
                                          ? 'bg-emerald-50 text-emerald-800'
                                          : 'bg-[#F3EDE2] text-[#57534E]'
                                    }`}
                                  >
                                    {m.status === 'unread'
                                      ? t.messagesFilterUnread
                                      : m.status === 'read'
                                        ? t.messagesFilterRead
                                        : t.messagesFilterArchived}
                                  </span>
                                  <span className="font-medium text-[#1C1917]">{m.senderName}</span>
                                  <span aria-hidden="true">·</span>
                                  <a
                                    href={mailtoHref}
                                    onClick={() => markMessageReadOnReply(m)}
                                    className="text-[#8B1E24] hover:underline break-all"
                                  >
                                    {m.email}
                                  </a>
                                  {m.phone && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <a
                                        href={`tel:${m.phone.replace(/\s+/g, '')}`}
                                        className="tabular-nums hover:text-[#1C1917]"
                                      >
                                        {m.phone}
                                      </a>
                                    </>
                                  )}
                                </div>

                                <h5 className="font-display text-base font-semibold text-[#1C1917]">
                                  {m.subject}
                                </h5>
                                <p className="text-sm text-[#57534E] leading-relaxed whitespace-pre-line">
                                  {m.message}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReplyingMessageId((prev) => (prev === m.id ? null : m.id))
                                  }
                                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                                    isComposerOpen
                                      ? 'bg-[#1C1917] text-white'
                                      : 'bg-[#8B1E24] hover:bg-[#70161B] text-white'
                                  }`}
                                >
                                  <Reply className="w-3.5 h-3.5" />
                                  <span>{t.replyComposerBtn}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await navigator.clipboard.writeText(m.email);
                                      onSuccess(`${t.emailCopiedMsg} ${m.email}`);
                                    } catch {
                                      onError(m.email);
                                    }
                                  }}
                                  title={t.copyEmailBtn}
                                  aria-label={`${t.copyEmailBtn}: ${m.email}`}
                                  className="w-9 h-9 flex items-center justify-center rounded-lg border border-[#E5DDD0] bg-white text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>

                                {m.status === 'unread' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateContactMessageStatus(m.id, 'read')
                                        .then(() => onSuccess('წერილი მონიშნულია წაკითხულად'))
                                        .catch((e) => onError(String(e)))
                                    }
                                    className="min-h-[38px] px-3 py-1.5 text-xs font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 rounded-lg cursor-pointer"
                                  >
                                    {t.markReadBtn}
                                  </button>
                                )}

                                {m.status !== 'archived' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateContactMessageStatus(m.id, 'archived')
                                        .then(() => onSuccess('წერილი გადატანილია არქივში'))
                                        .catch((e) => onError(String(e)))
                                    }
                                    title={t.archiveMessageBtn}
                                    aria-label={t.archiveMessageBtn}
                                    className="w-9 h-9 flex items-center justify-center text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                                  >
                                    <Archive className="w-4 h-4" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    adminDeleteDoc('contactMessages', m.id)
                                      .then(() => onSuccess('წერილი წაიშალა'))
                                      .catch((e) => onError(String(e)))
                                  }
                                  aria-label="Delete message"
                                  className="w-9 h-9 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {isComposerOpen && (
                              <div className="pt-3 border-t border-[#E5DDD0] space-y-3 bg-[#FBF9F5] rounded-lg p-3.5">
                                <div className="flex items-start justify-between gap-2 text-xs text-[#57534E]">
                                  <span>
                                    ადრესატი: <strong className="text-[#1C1917]">{m.email}</strong> · თემა:{' '}
                                    <strong className="text-[#1C1917]">{buildReplySubject(m)}</strong>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setReplyingMessageId(null)}
                                    title={t.closeBtn}
                                    aria-label={t.closeBtn}
                                    className="w-7 h-7 rounded-md flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] hover:bg-white transition-colors cursor-pointer shrink-0"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>

                                <textarea
                                  rows={4}
                                  value={draftText}
                                  onChange={(e) =>
                                    setReplyDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))
                                  }
                                  placeholder={t.replyPlaceholder}
                                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24] resize-y"
                                />

                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setReplyingMessageId(null)}
                                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-[#F3EDE2] hover:bg-[#EAE1D2] rounded-lg transition-colors cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    <span>{t.closeBtn}</span>
                                  </button>

                                  <div className="flex flex-wrap items-center gap-2">
                                    <a
                                      href={gmailHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => markMessageReadOnReply(m)}
                                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg transition-colors"
                                    >
                                      <span>{t.replyGmailBtn}</span>
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                    <a
                                      href={mailtoHref}
                                      onClick={() => markMessageReadOnReply(m)}
                                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-medium text-[#1C1917] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors"
                                    >
                                      <Mail className="w-3.5 h-3.5 text-[#8B1E24]" />
                                      <span>{t.replyMailAppBtn}</span>
                                    </a>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 6: Photo Gallery Management */}
              {activeTab === 'community' && (
                <div className="space-y-6">
                  <div>
                    {/* Gallery Management */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const resolvedTitleKa =
                            galTitle.ka.trim() || galTitle.es.trim() || galTitle.eu.trim();
                          const cleanImages = galImages
                            .map((u) => u.trim())
                            .filter(Boolean)
                            .slice(0, MAX_LENGTHS.maxGalleryImages);
                          if (!resolvedTitleKa || !galDate.trim() || cleanImages.length === 0) {
                            onError(
                              cleanImages.length === 0
                                ? 'გთხოვთ ატვირთოთ ან დაამატოთ მინიმუმ ერთი ფოტო.'
                                : t.validationRequired,
                            );
                            return;
                          }
                          try {
                            if (editingGalleryId) {
                              await adminUpdateGalleryItem(editingGalleryId, {
                                titleKa: resolvedTitleKa,
                                titleEs: galTitle.es,
                                titleEu: galTitle.eu,
                                category: galCat,
                                dateLabel: galDate,
                                imageUrl: cleanImages[0],
                                images: cleanImages,
                                showInAbout: galShowInAbout,
                              });
                              onSuccess('ფოტოალბომი განახლდა');
                            } else {
                              await adminCreateGalleryItem({
                                titleKa: resolvedTitleKa,
                                titleEs: galTitle.es,
                                titleEu: galTitle.eu,
                                category: galCat,
                                dateLabel: galDate,
                                imageUrl: cleanImages[0],
                                images: cleanImages,
                                showInAbout: galShowInAbout,
                                isPublished: true,
                              });
                              onSuccess('ფოტოალბომი დაემატა გალერეას');
                            }
                            resetGalleryForm();
                          } catch (err) {
                            onError(err instanceof Error ? err.message : 'Error');
                          }
                        }}
                        className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-xl p-5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-display text-base font-semibold text-[#1C1917]">
                            {editingGalleryId
                              ? 'ალბომის / ფოტოების რედაქტირება'
                              : `ფოტოგალერეის შევსება (${galleryInDb.length})`}
                          </h4>
                          {editingGalleryId && (
                            <button
                              type="button"
                              onClick={resetGalleryForm}
                              className="text-xs text-[#8B1E24] hover:underline cursor-pointer"
                            >
                              {t.cancelBtn}
                            </button>
                          )}
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-[#57534E]">
                              ალბომის / ფოტოების სათაური ({LANG_LABEL[editLang]}) *
                            </span>
                            <LangDots values={galTitle} activeLang={editLang} />
                          </div>
                          <input
                            type="text"
                            required={!hasAnyValue(galTitle)}
                            maxLength={MAX_LENGTHS.title}
                            placeholder={`სათაური (${editLang.toUpperCase()})`}
                            value={galTitle[editLang]}
                            onChange={(e) =>
                              setGalTitle((prev) => ({ ...prev, [editLang]: e.target.value }))
                            }
                            className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={galCat}
                            onChange={(e) => setGalCat(e.target.value as GalleryItem['category'])}
                            className="px-3 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                          >
                            <option value="school">სასწავლო პროცესი</option>
                            <option value="events">ღონისძიებები</option>
                            <option value="library">ბიბლიოთეკა</option>
                            <option value="community">თემი</option>
                          </select>
                          <input
                            type="text"
                            required
                            maxLength={MAX_LENGTHS.shortDate}
                            placeholder="თარიღი *"
                            value={galDate}
                            onChange={(e) => setGalDate(e.target.value)}
                            className="px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                          />
                        </div>

                        {/* Multi-Photo Uploader */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[#57534E]">
                              ფოტოები ({galImages.length} / {MAX_LENGTHS.maxGalleryImages}) *
                            </span>
                            <span className="text-[11px] text-[#57534E]">
                              შეგიძლიათ აირჩიოთ რამდენიმე ფოტო ერთდროულად
                            </span>
                          </div>

                          <div className="bg-[#FBF9F5] border border-[#E5DDD0] rounded-xl p-3 space-y-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <label
                                htmlFor="gallery-multi-upload"
                                className={`inline-flex items-center justify-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                                  galUploadProgress
                                    ? 'bg-[#EAE1D2] text-[#57534E] cursor-wait'
                                    : 'bg-[#8B1E24] hover:bg-[#70161B] text-white'
                                }`}
                              >
                                {galUploadProgress ? (
                                  <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>
                                      იტვირთება ({galUploadProgress.done}/{galUploadProgress.total})
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Upload className="w-4 h-4" />
                                    <span>რამდენიმე ფოტოს ატვირთვა</span>
                                  </>
                                )}
                              </label>
                              <input
                                id="gallery-multi-upload"
                                type="file"
                                accept="image/*"
                                multiple
                                disabled={
                                  Boolean(galUploadProgress) ||
                                  galImages.length >= MAX_LENGTHS.maxGalleryImages
                                }
                                onChange={async (e) => {
                                  const files = Array.from(e.target.files || []);
                                  e.target.value = '';
                                  if (files.length === 0) return;

                                  const remaining =
                                    MAX_LENGTHS.maxGalleryImages - galImages.length;
                                  const batch = files.slice(0, Math.max(0, remaining));
                                  if (batch.length === 0) {
                                    onError(
                                      `მაქსიმუმ ${MAX_LENGTHS.maxGalleryImages} ფოტოს დამატება შეიძლება`,
                                    );
                                    return;
                                  }

                                  setGalUploadProgress({ done: 0, total: batch.length });
                                  const addedUrls: string[] = [];
                                  try {
                                    for (let i = 0; i < batch.length; i++) {
                                      const url = await uploadImageToImgbb(batch[i]);
                                      addedUrls.push(url);
                                      setGalUploadProgress({ done: i + 1, total: batch.length });
                                    }
                                    setGalImages((prev) => {
                                      const seen = new Set(prev);
                                      const merged = [...prev];
                                      for (const u of addedUrls) {
                                        if (!seen.has(u) && merged.length < MAX_LENGTHS.maxGalleryImages) {
                                          seen.add(u);
                                          merged.push(u);
                                        }
                                      }
                                      return merged;
                                    });
                                    onSuccess(`აიტვირთა ${addedUrls.length} ფოტო ImgBB-ზე!`);
                                    setImgbbReady(true);
                                  } catch (err) {
                                    if (addedUrls.length > 0) {
                                      setGalImages((prev) => [...prev, ...addedUrls]);
                                    }
                                    onError(
                                      err instanceof Error ? err.message : t.uploadErrorMsg,
                                    );
                                  } finally {
                                    setGalUploadProgress(null);
                                  }
                                }}
                                className="sr-only"
                              />
                              {imgbbReady === false && (
                                <span className="text-[11px] text-[#8B1E24]">
                                  {t.imgbbMissingKeyHint}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                maxLength={MAX_LENGTHS.url}
                                placeholder="ან ჩასვით ფოტოს ბმული (https://...)"
                                value={galManualUrl}
                                onChange={(e) => setGalManualUrl(e.target.value)}
                                className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const clean = galManualUrl.trim();
                                  if (!clean) return;
                                  if (galImages.length >= MAX_LENGTHS.maxGalleryImages) {
                                    onError(
                                      `მაქსიმუმ ${MAX_LENGTHS.maxGalleryImages} ფოტოს დამატება შეიძლება`,
                                    );
                                    return;
                                  }
                                  if (!galImages.includes(clean)) {
                                    setGalImages((prev) => [...prev, clean]);
                                  }
                                  setGalManualUrl('');
                                }}
                                className="min-h-[38px] px-3 py-2 text-xs font-semibold text-[#8B1E24] bg-white border border-[#E5DDD0] hover:border-[#8B1E24] rounded-lg cursor-pointer shrink-0"
                              >
                                დამატება
                              </button>
                            </div>

                            {galImages.length > 0 && (
                              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
                                {galImages.map((url, idx) => (
                                  <div
                                    key={`${url}-${idx}`}
                                    className="relative group aspect-[4/3] rounded-lg overflow-hidden border border-[#E5DDD0] bg-[#F3EDE2]"
                                  >
                                    <img
                                      src={url}
                                      alt={`Gallery ${idx + 1}`}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                    {idx === 0 ? (
                                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#8B1E24] text-white text-[10px] font-semibold">
                                        მთავარი
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setGalImages((prev) => {
                                            const next = prev.filter((_, i) => i !== idx);
                                            return [url, ...next];
                                          })
                                        }
                                        className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] hover:bg-[#8B1E24] cursor-pointer"
                                      >
                                        მთავარად
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      aria-label="Remove photo"
                                      onClick={() =>
                                        setGalImages((prev) => prev.filter((_, i) => i !== idx))
                                      }
                                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 hover:bg-[#8B1E24] text-white flex items-center justify-center cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <label className="flex items-start gap-2.5 text-xs text-[#1C1917] bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg p-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={galShowInAbout}
                            onChange={(e) => setGalShowInAbout(e.target.checked)}
                            className="w-4 h-4 mt-0.5 accent-[#8B1E24] shrink-0"
                          />
                          <span>{t.galleryShowInAboutLabel}</span>
                        </label>

                        <button
                          type="submit"
                          disabled={Boolean(galUploadProgress)}
                          className="w-full min-h-[44px] py-2.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg cursor-pointer"
                        >
                          {editingGalleryId ? t.saveChangesBtn : 'ალბომის / ფოტოების დამატება'}
                        </button>
                      </form>

                      <div className="lg:col-span-5 space-y-2.5">
                        {galleryInDb.map((item) => {
                          const photoCount =
                            Array.isArray(item.images) && item.images.length > 0
                              ? item.images.length
                              : 1;
                          return (
                            <div
                              key={item.id}
                              className="bg-white border border-[#E5DDD0] rounded-lg px-4 py-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <span className="text-xs font-medium text-[#1C1917] truncate block">
                                  {item.titleKa} ({item.dateLabel})
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#57534E]">
                                  <Layers className="w-3 h-3 text-[#C58B17]" />
                                  <span>{photoCount} ფოტო</span>
                                  {item.showInAbout && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-medium text-[#8B1E24]">
                                        {t.galleryAboutTag}
                                      </span>
                                    </>
                                  )}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  aria-label={t.editBtn}
                                  onClick={() => {
                                    setEditingGalleryId(item.id);
                                    setGalTitle({
                                      ka: item.titleKa || '',
                                      es: item.titleEs || '',
                                      eu: item.titleEu || '',
                                    });
                                    setGalCat(item.category);
                                    setGalDate(item.dateLabel);
                                    setGalImages(
                                      Array.isArray(item.images) && item.images.length > 0
                                        ? item.images
                                        : item.imageUrl
                                          ? [item.imageUrl]
                                          : [],
                                    );
                                    setGalShowInAbout(Boolean(item.showInAbout));
                                    setGalManualUrl('');
                                  }}
                                  className="w-9 h-9 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    adminDeleteDoc('galleryItems', item.id)
                                      .then(() => {
                                        if (editingGalleryId === item.id) resetGalleryForm();
                                        onSuccess('ფოტოალბომი წაიშალა');
                                      })
                                      .catch((e) => onError(String(e)))
                                  }
                                  className="w-9 h-9 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 7: About Us Page Content & Public Documents */}
              {activeTab === 'about' && (
                <div className="space-y-8">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setSavingSettings(true);
                      try {
                        const result = await adminSaveSchoolSettings(settingsDraft);
                        if (result.scope === 'full' || result.scope === 'about_only') {
                          setSettingsRulesWarning(result.scope === 'full' ? null : result.scope);
                          onSuccess('„ჩვენს შესახებ“ გვერდის ტექსტები შენახულია');
                        } else {
                          setSettingsRulesWarning(result.scope);
                          onError(
                            '„ჩვენს შესახებ“ ველების შესანახად საჭიროა Firebase Console-ში განახლებული firestore.rules-ის გამოქვეყნება.',
                          );
                        }
                      } catch (err) {
                        onError(formatAdminError(err, 'Error saving about texts'));
                      } finally {
                        setSavingSettings(false);
                      }
                    }}
                    className="bg-white border border-[#E5DDD0] rounded-xl p-5 sm:p-6 space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                          „ჩვენს შესახებ“ გვერდის ტექსტები ({LANG_LABEL[editLang]})
                        </h3>
                        <p className="text-xs text-[#57534E] mt-1">
                          ცარიელი ველი იყენებს სტანდარტულ წინასწარ შევსებულ ინფორმაციას. ფოტოების დასამატებლად ფოტოგალერეის ტაბში მონიშნეთ „გამოჩნდეს ჩვენს შესახებ გვერდზეც“.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('community')}
                        className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#1C1917] rounded-lg cursor-pointer"
                      >
                        {t.adminTabCommunity}
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#57534E]">
                          01. სკოლის დაარსება და ისტორია ({LANG_LABEL[editLang]})
                        </span>
                        <LangDots values={getSettingLocMap('aboutHistory')} activeLang={editLang} />
                      </div>
                      <RichTextEditor
                        uiLang={lang}
                        editorKey={`about-history-${editLang}`}
                        value={getSettingLoc('aboutHistory')}
                        onChange={(html) => setSettingLoc('aboutHistory', html)}
                        placeholder={
                          editLang === 'ka'
                            ? INITIAL_ABOUT_FALLBACK.aboutHistoryKa
                            : editLang === 'es'
                              ? INITIAL_ABOUT_FALLBACK.aboutHistoryEs
                              : INITIAL_ABOUT_FALLBACK.aboutHistoryEu
                        }
                        maxLength={MAX_LENGTHS.aboutRichText}
                        minHeightClass="min-h-[150px]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#57534E]">
                          02. შინაგანაწესი და სკოლის წესები ({LANG_LABEL[editLang]})
                        </span>
                        <LangDots values={getSettingLocMap('aboutRules')} activeLang={editLang} />
                      </div>
                      <RichTextEditor
                        uiLang={lang}
                        editorKey={`about-rules-${editLang}`}
                        value={getSettingLoc('aboutRules')}
                        onChange={(html) => setSettingLoc('aboutRules', html)}
                        placeholder={
                          editLang === 'ka'
                            ? INITIAL_ABOUT_FALLBACK.aboutRulesKa
                            : editLang === 'es'
                              ? INITIAL_ABOUT_FALLBACK.aboutRulesEs
                              : INITIAL_ABOUT_FALLBACK.aboutRulesEu
                        }
                        maxLength={MAX_LENGTHS.aboutRichText}
                        minHeightClass="min-h-[140px]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#57534E]">
                          03. მიღების წესი და პირობები ({LANG_LABEL[editLang]})
                        </span>
                        <LangDots
                          values={getSettingLocMap('aboutAdmissions')}
                          activeLang={editLang}
                        />
                      </div>
                      <RichTextEditor
                        uiLang={lang}
                        editorKey={`about-admissions-${editLang}`}
                        value={getSettingLoc('aboutAdmissions')}
                        onChange={(html) => setSettingLoc('aboutAdmissions', html)}
                        placeholder={
                          editLang === 'ka'
                            ? INITIAL_ABOUT_FALLBACK.aboutAdmissionsKa
                            : editLang === 'es'
                              ? INITIAL_ABOUT_FALLBACK.aboutAdmissionsEs
                              : INITIAL_ABOUT_FALLBACK.aboutAdmissionsEu
                        }
                        maxLength={MAX_LENGTHS.aboutRichText}
                        minHeightClass="min-h-[140px]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#57534E]">
                          04. საჯარო დოკუმენტების შესავალი / სხვა ინფორმაცია ({LANG_LABEL[editLang]})
                        </span>
                        <LangDots values={getSettingLocMap('aboutOther')} activeLang={editLang} />
                      </div>
                      <RichTextEditor
                        uiLang={lang}
                        editorKey={`about-other-${editLang}`}
                        value={getSettingLoc('aboutOther')}
                        onChange={(html) => setSettingLoc('aboutOther', html)}
                        placeholder={
                          editLang === 'ka'
                            ? INITIAL_ABOUT_FALLBACK.aboutOtherKa
                            : editLang === 'es'
                              ? INITIAL_ABOUT_FALLBACK.aboutOtherEs
                              : INITIAL_ABOUT_FALLBACK.aboutOtherEu
                        }
                        maxLength={MAX_LENGTHS.aboutRichText}
                        minHeightClass="min-h-[110px]"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="min-h-[44px] px-6 py-2.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg cursor-pointer"
                      >
                        {savingSettings ? t.loadingText : t.saveChangesBtn}
                      </button>
                    </div>
                  </form>

                  {/* Public Documents Manager */}
                  {publicDocumentsInDb.length === 0 && (
                    <div className="bg-[#FBF3E0] border border-[#C58B17]/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <Database className="w-5 h-5 text-[#C58B17] shrink-0" />
                        <p className="text-xs sm:text-sm text-[#1C1917]">
                          ამჟამად საიტზე ნაჩვენებია 3 საწყისი საჯარო დოკუმენტი. შეგიძლიათ ჩატვირთოთ ისინი ბაზაში რედაქტირებისთვის ან პირდაპირ დაამატოთ ახალი დოკუმენტები.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={seedingDocs}
                        onClick={async () => {
                          setSeedingDocs(true);
                          try {
                            const added = await seedInitialPublicDocumentsToFirestore();
                            onSuccess(`საწყისი დოკუმენტები ჩაიტვირთა ბაზაში (${added})`);
                          } catch (err) {
                            onError(
                              err instanceof Error ? err.message : 'Seed documents failed',
                            );
                          } finally {
                            setSeedingDocs(false);
                          }
                        }}
                        className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg cursor-pointer shrink-0"
                      >
                        {seedingDocs ? t.loadingText : 'საწყისი 3 დოკუმენტის ჩატვირთვა'}
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const resolvedTitleKa =
                          docTitle.ka.trim() || docTitle.es.trim() || docTitle.eu.trim();
                        const cleanDate = docDate.trim();
                        const rawUrl = docUrl.trim();
                        if (!resolvedTitleKa || !cleanDate || !rawUrl) {
                          onError(t.validationRequired);
                          return;
                        }
                        const normalized = normalizeLinkUrl(rawUrl);
                        if (!isSafeHref(rawUrl) && !rawUrl.startsWith('www.')) {
                          onError('გთხოვთ მიუთითოთ სწორი დოკუმენტის ბმული (https://...)');
                          return;
                        }
                        const safeDocUrl = normalized.slice(0, MAX_LENGTHS.url);
                        setSavingDoc(true);
                        try {
                          if (editingDocId) {
                            await adminUpdatePublicDocument(editingDocId, {
                              titleKa: resolvedTitleKa,
                              titleEs: docTitle.es,
                              titleEu: docTitle.eu,
                              descriptionKa: docDesc.ka,
                              descriptionEs: docDesc.es,
                              descriptionEu: docDesc.eu,
                              docType,
                              dateLabel: cleanDate,
                              documentUrl: safeDocUrl,
                            });
                            onSuccess('დოკუმენტი განახლდა');
                          } else {
                            if (publicDocumentsInDb.length === 0 && preserveStarterDocs) {
                              await seedInitialPublicDocumentsToFirestore();
                            }
                            await adminCreatePublicDocument({
                              titleKa: resolvedTitleKa,
                              titleEs: docTitle.es,
                              titleEu: docTitle.eu,
                              descriptionKa: docDesc.ka,
                              descriptionEs: docDesc.es,
                              descriptionEu: docDesc.eu,
                              docType,
                              dateLabel: cleanDate,
                              documentUrl: safeDocUrl,
                              isPublished: true,
                            });
                            onSuccess('საჯარო დოკუმენტი დაემატა');
                          }
                          resetDocForm();
                        } catch (err) {
                          onError(err instanceof Error ? err.message : 'Error saving document');
                        } finally {
                          setSavingDoc(false);
                        }
                      }}
                      className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-xl p-5 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-semibold text-[#1C1917] flex items-center gap-2">
                          <Plus className="w-4 h-4 text-[#8B1E24]" />
                          <span>
                            {editingDocId
                              ? 'საჯარო დოკუმენტის რედაქტირება'
                              : `ახალი საჯარო დოკუმენტის დამატება (${publicDocumentsInDb.length})`}
                          </span>
                        </h4>
                        {editingDocId && (
                          <button
                            type="button"
                            onClick={resetDocForm}
                            className="text-xs text-[#8B1E24] hover:underline cursor-pointer"
                          >
                            {t.cancelBtn}
                          </button>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[#57534E]">
                            დოკუმენტის სათაური ({LANG_LABEL[editLang]}) *
                          </span>
                          <LangDots values={docTitle} activeLang={editLang} />
                        </div>
                        <input
                          type="text"
                          required={!hasAnyValue(docTitle)}
                          maxLength={MAX_LENGTHS.docTitle}
                          placeholder={`სათაური (${editLang.toUpperCase()})`}
                          value={docTitle[editLang]}
                          onChange={(e) =>
                            setDocTitle((prev) => ({ ...prev, [editLang]: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <span className="text-xs font-medium text-[#57534E]">დოკუმენტის ტიპი</span>
                          <select
                            value={docType}
                            onChange={(e) =>
                              setDocType(e.target.value as PublicDocument['docType'])
                            }
                            className="w-full px-3 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                          >
                            <option value="statute">{t.docTypeStatute}</option>
                            <option value="rules">{t.docTypeRules}</option>
                            <option value="admissions">{t.docTypeAdmissions}</option>
                            <option value="report">{t.docTypeReport}</option>
                            <option value="other">{t.docTypeOther}</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <span className="text-xs font-medium text-[#57534E]">
                            წელი / თარიღი *
                          </span>
                          <input
                            type="text"
                            required
                            maxLength={MAX_LENGTHS.dateLabel}
                            placeholder="მაგ: 2026–2027"
                            value={docDate}
                            onChange={(e) => setDocDate(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <span className="text-xs font-medium text-[#57534E]">
                          დოკუმენტის ბმული (PDF / Google Drive / URL) *
                        </span>
                        <input
                          type="text"
                          required
                          maxLength={MAX_LENGTHS.url}
                          placeholder="https://..."
                          value={docUrl}
                          onChange={(e) => setDocUrl(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[#57534E]">
                            მოკლე აღწერა ({LANG_LABEL[editLang]})
                          </span>
                          <LangDots values={docDesc} activeLang={editLang} />
                        </div>
                        <RichTextEditor
                          uiLang={lang}
                          editorKey={`doc-desc-${editingDocId || 'new'}-${editLang}`}
                          value={docDesc[editLang]}
                          onChange={(html) =>
                            setDocDesc((prev) => ({ ...prev, [editLang]: html }))
                          }
                          placeholder={`დოკუმენტის აღწერა (${editLang.toUpperCase()})`}
                          maxLength={MAX_LENGTHS.docDesc}
                          minHeightClass="min-h-[100px]"
                        />
                      </div>

                      {!editingDocId && publicDocumentsInDb.length === 0 && (
                        <label className="flex items-start gap-2.5 text-xs text-[#57534E] bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg p-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={preserveStarterDocs}
                            onChange={(e) => setPreserveStarterDocs(e.target.checked)}
                            className="w-4 h-4 mt-0.5 accent-[#8B1E24] shrink-0"
                          />
                          <span>
                            ახალი დოკუმენტის დამატებასთან ერთად ბაზაში შეინახოს არსებული 3 საწყისი დოკუმენტიც.
                          </span>
                        </label>
                      )}

                      <button
                        type="submit"
                        disabled={savingDoc}
                        className="w-full min-h-[44px] py-2.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg cursor-pointer"
                      >
                        {savingDoc
                          ? t.loadingText
                          : editingDocId
                            ? t.saveChangesBtn
                            : 'დოკუმენტის დამატება'}
                      </button>
                    </form>

                    <div className="lg:col-span-5 space-y-2.5">
                      <h4 className="font-display text-base font-semibold text-[#1C1917] mb-2">
                        საჯარო დოკუმენტები ({publicDocumentsInDb.length})
                      </h4>
                      {publicDocumentsInDb.length === 0 ? (
                        <div className="bg-white border border-[#E5DDD0] rounded-xl p-5 text-xs text-[#57534E]">
                          ბაზაში საჯარო დოკუმენტები ჯერ არ არის ატვირთული (საიტზე ნაჩვენებია 3 საწყისი დოკუმენტი). შეგიძლიათ დაამატოთ მარცხენა ფორმით.
                        </div>
                      ) : (
                        publicDocumentsInDb.map((d) => (
                          <div
                            key={d.id}
                            className="bg-white border border-[#E5DDD0] rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-[#C58B17] truncate">
                                {d.docType} · {d.dateLabel}
                              </p>
                              <p className="text-sm font-medium text-[#1C1917] truncate">
                                {d.titleKa}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                aria-label={t.editBtn}
                                onClick={() => {
                                  setEditingDocId(d.id);
                                  setDocTitle({
                                    ka: d.titleKa || '',
                                    es: d.titleEs || '',
                                    eu: d.titleEu || '',
                                  });
                                  setDocDesc({
                                    ka: d.descriptionKa || '',
                                    es: d.descriptionEs || '',
                                    eu: d.descriptionEu || '',
                                  });
                                  setDocType(d.docType);
                                  setDocDate(d.dateLabel);
                                  setDocUrl(d.documentUrl);
                                }}
                                className="w-9 h-9 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                aria-label="Delete document"
                                onClick={() =>
                                  adminDeleteDoc('publicDocuments', d.id)
                                    .then(() => {
                                      if (editingDocId === d.id) resetDocForm();
                                      onSuccess('დოკუმენტი წაიშალა');
                                    })
                                    .catch((e) => onError(String(e)))
                                }
                                className="w-9 h-9 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 8: Partners Management (Unlimited Partners) */}
              {activeTab === 'partners' && (
                <div className="space-y-6">
                  {partnersInDb.length === 0 && (
                    <div className="bg-[#FBF3E0] border border-[#C58B17]/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <Database className="w-5 h-5 text-[#C58B17] shrink-0" />
                        <p className="text-xs sm:text-sm text-[#1C1917]">
                          ამჟამად საიტზე ნაჩვენებია 3 საწყისი პარტნიორი. შეგიძლიათ ჩატვირთოთ ისინი ბაზაში ან პირდაპირ დაამატოთ ახალი პარტნიორები შეუზღუდავი რაოდენობით.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={seedingPartners}
                        onClick={handleSeedPartners}
                        className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg cursor-pointer shrink-0"
                      >
                        {seedingPartners ? t.loadingText : 'საწყისი 3 პარტნიორის ჩატვირთვა'}
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const resolvedNameKa =
                          partnerName.ka.trim() || partnerName.es.trim() || partnerName.eu.trim();
                        const descCandidates = [partnerDesc.ka, partnerDesc.es, partnerDesc.eu];
                        const nonEmptyDesc = descCandidates.find(
                          (html) => stripHtml(html).trim().length > 0,
                        );
                        const resolvedDescKa = (nonEmptyDesc || '').trim();
                        const resolvedCategory = partnerCategory.trim() || 'კულტურული პარტნიორი';

                        if (!resolvedNameKa || !resolvedDescKa) {
                          onError(t.validationRequired);
                          return;
                        }

                        const rawUrl = partnerUrl.trim();
                        let safeWebsiteUrl = '';
                        if (rawUrl) {
                          const normalized = normalizeLinkUrl(rawUrl);
                          if (!isSafeHref(rawUrl) && !rawUrl.startsWith('www.')) {
                            onError('გთხოვთ მიუთითოთ სწორი ვებგვერდის ბმული (https://...)');
                            return;
                          }
                          if (!/^https?:\/\//i.test(normalized)) {
                            onError('გთხოვთ მიუთითოთ სწორი ვებგვერდის ბმული (https://...)');
                            return;
                          }
                          safeWebsiteUrl = normalized.slice(0, MAX_LENGTHS.websiteUrl);
                        }

                        setSavingPartner(true);
                        try {
                          if (editingPartnerId) {
                            await adminUpdatePartner(editingPartnerId, {
                              nameKa: resolvedNameKa,
                              nameEs: partnerName.es,
                              nameEu: partnerName.eu,
                              descriptionKa: resolvedDescKa,
                              descriptionEs: partnerDesc.es,
                              descriptionEu: partnerDesc.eu,
                              category: resolvedCategory,
                              websiteUrl: safeWebsiteUrl,
                            });
                            onSuccess('პარტნიორი განახლდა');
                          } else {
                            if (partnersInDb.length === 0 && preserveStarterPartners) {
                              await seedInitialPartnersToFirestore();
                            }
                            await adminCreatePartner({
                              nameKa: resolvedNameKa,
                              nameEs: partnerName.es,
                              nameEu: partnerName.eu,
                              descriptionKa: resolvedDescKa,
                              descriptionEs: partnerDesc.es,
                              descriptionEu: partnerDesc.eu,
                              category: resolvedCategory,
                              websiteUrl: safeWebsiteUrl,
                              isPublished: true,
                            });
                            onSuccess('პარტნიორი დაემატა');
                          }
                          resetPartnerForm();
                        } catch (err) {
                          onError(err instanceof Error ? err.message : 'Error saving partner');
                        } finally {
                          setSavingPartner(false);
                        }
                      }}
                      className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-xl p-5 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-semibold text-[#1C1917] flex items-center gap-2">
                          <Plus className="w-4 h-4 text-[#8B1E24]" />
                          <span>
                            {editingPartnerId
                              ? 'პარტნიორის რედაქტირება'
                              : `ახალი პარტნიორის დამატება (${partnersInDb.length})`}
                          </span>
                        </h4>
                        {editingPartnerId && (
                          <button
                            type="button"
                            onClick={resetPartnerForm}
                            className="text-xs text-[#8B1E24] hover:underline cursor-pointer"
                          >
                            {t.cancelBtn}
                          </button>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[#57534E]">
                            ორგანიზაციის სახელი ({LANG_LABEL[editLang]}) *
                          </span>
                          <LangDots values={partnerName} activeLang={editLang} />
                        </div>
                        <input
                          type="text"
                          required={!hasAnyValue(partnerName)}
                          maxLength={MAX_LENGTHS.title}
                          placeholder={`სახელი (${editLang.toUpperCase()})`}
                          value={partnerName[editLang]}
                          onChange={(e) =>
                            setPartnerName((prev) => ({ ...prev, [editLang]: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <span className="text-xs font-medium text-[#57534E]">კატეგორია *</span>
                          <input
                            type="text"
                            required
                            maxLength={MAX_LENGTHS.category}
                            placeholder="კატეგორია *"
                            value={partnerCategory}
                            onChange={(e) => setPartnerCategory(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-xs font-medium text-[#57534E]">
                            ვებგვერდი (არასავალდებულო)
                          </span>
                          <input
                            type="text"
                            maxLength={MAX_LENGTHS.websiteUrl}
                            placeholder="https://example.org ან example.org"
                            value={partnerUrl}
                            onChange={(e) => setPartnerUrl(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[#57534E]">
                            აღწერა ({LANG_LABEL[editLang]}) *
                          </span>
                          <LangDots values={partnerDesc} activeLang={editLang} />
                        </div>
                        <RichTextEditor
                          uiLang={lang}
                          editorKey={`partner-desc-${editingPartnerId || 'new'}-${editLang}`}
                          value={partnerDesc[editLang]}
                          onChange={(html) =>
                            setPartnerDesc((prev) => ({ ...prev, [editLang]: html }))
                          }
                          placeholder={`პარტნიორის აღწერა (${editLang.toUpperCase()})`}
                          maxLength={MAX_LENGTHS.partnerDesc}
                          minHeightClass="min-h-[140px]"
                        />
                      </div>

                      {!editingPartnerId && partnersInDb.length === 0 && (
                        <label className="flex items-start gap-2.5 text-xs text-[#57534E] bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg p-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={preserveStarterPartners}
                            onChange={(e) => setPreserveStarterPartners(e.target.checked)}
                            className="w-4 h-4 mt-0.5 accent-[#8B1E24] shrink-0"
                          />
                          <span>
                            ახალი პარტნიორის დამატებასთან ერთად ბაზაში შეინახოს არსებული 3 საწყისი პარტნიორიც (რათა საიტზე ჯამში 4 პარტნიორი გამოჩნდეს).
                          </span>
                        </label>
                      )}

                      <button
                        type="submit"
                        disabled={savingPartner}
                        className="w-full min-h-[44px] py-2.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg cursor-pointer"
                      >
                        {savingPartner
                          ? t.loadingText
                          : editingPartnerId
                            ? t.saveChangesBtn
                            : 'პარტნიორის დამატება'}
                      </button>
                    </form>

                    <div className="lg:col-span-5 space-y-2.5">
                      <h4 className="font-display text-base font-semibold text-[#1C1917] mb-2">
                        დამატებული პარტნიორები ({partnersInDb.length})
                      </h4>
                      {partnersInDb.length === 0 ? (
                        <div className="bg-white border border-[#E5DDD0] rounded-xl p-5 text-xs text-[#57534E]">
                          ბაზაში პარტნიორები ჯერ არ არის დამატებული (საიტზე ნაჩვენებია 3 საწყისი პარტნიორი). შეგიძლიათ დაამატოთ შეუზღუდავი რაოდენობის პარტნიორი მარცხენა ფორმით.
                        </div>
                      ) : (
                        partnersInDb.map((p) => (
                          <div
                            key={p.id}
                            className="bg-white border border-[#E5DDD0] rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-[#C58B17] truncate">
                                {p.category}
                              </p>
                              <p className="text-sm font-medium text-[#1C1917] truncate">
                                {p.nameKa}
                              </p>
                              {p.websiteUrl && (
                                <p className="text-[11px] text-[#57534E] truncate">
                                  {p.websiteUrl}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                aria-label={t.editBtn}
                                onClick={() => {
                                  setEditingPartnerId(p.id);
                                  setPartnerName({
                                    ka: p.nameKa || '',
                                    es: p.nameEs || '',
                                    eu: p.nameEu || '',
                                  });
                                  setPartnerDesc({
                                    ka: p.descriptionKa || '',
                                    es: p.descriptionEs || '',
                                    eu: p.descriptionEu || '',
                                  });
                                  setPartnerCategory(p.category);
                                  setPartnerUrl(p.websiteUrl || '');
                                }}
                                className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                aria-label="Delete partner"
                                onClick={() =>
                                  adminDeleteDoc('partners', p.id)
                                    .then(() => {
                                      if (editingPartnerId === p.id) resetPartnerForm();
                                      onSuccess('პარტნიორი წაიშალა');
                                    })
                                    .catch((e) => onError(String(e)))
                                }
                                className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: Polls Management */}
              {activeTab === 'polls' && (
                <div className="space-y-6">
                  {/* Homepage Polls Section Enable/Disable Switch */}
                  <div className="bg-white border border-[#E5DDD0] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display text-base sm:text-lg font-semibold text-[#1C1917]">
                        მთავარ გვერდზე გამოკითხვების სექციის ჩართვა / გამორთვა
                      </h3>
                      <p className="text-xs text-[#57534E] mt-1">
                        გამორთვის შემთხვევაში გამოკითხვების სექცია საიტზე იმალება და ხმის მიცემა იბლოკება (დაცულია Firestore წესებითაც).
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-3 min-h-[44px] cursor-pointer bg-[#F3EDE2] px-4 py-2 rounded-lg border border-[#E5DDD0]">
                      <input
                        type="checkbox"
                        disabled={togglingPollsSection}
                        checked={settingsDraft.pollsEnabled !== false}
                        onChange={async (e) => {
                          const nextEnabled = e.target.checked;
                          const nextSettings: SchoolSettings = {
                            ...settingsDraft,
                            pollsEnabled: nextEnabled,
                          };
                          setSettingsDraft(nextSettings);
                          setTogglingPollsSection(true);
                          try {
                            const result = await adminSaveSchoolSettings(nextSettings);
                            if (
                              result.scope === 'full' ||
                              result.scope === 'banner_and_polls' ||
                              result.scope === 'banner_core'
                            ) {
                              setSettingsRulesWarning(result.scope === 'full' ? null : result.scope);
                              onSuccess(
                                nextEnabled
                                  ? 'გამოკითხვების სექცია ჩაირთო'
                                  : 'გამოკითხვების სექცია გამოირთო',
                              );
                            } else {
                              setSettingsRulesWarning(result.scope);
                              onError(
                                'გამოკითხვების ჩართვა/გამორთვის შესანახად საჭიროა Firebase Console-ში განახლებული firestore.rules-ის გამოქვეყნება.',
                              );
                            }
                          } catch (err) {
                            onError(formatAdminError(err, 'Error updating setting'));
                          } finally {
                            setTogglingPollsSection(false);
                          }
                        }}
                        className="w-4 h-4 accent-[#8B1E24]"
                      />
                      <span className="text-xs sm:text-sm font-semibold text-[#1C1917]">
                        {settingsDraft.pollsEnabled !== false
                          ? 'სექცია ჩართულია'
                          : 'სექცია გამორთულია'}
                      </span>
                    </label>
                  </div>

                  {pollsInDb.length === 0 && (
                    <div className="bg-[#FBF3E0] border border-[#C58B17]/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                      <p className="text-xs sm:text-sm text-[#1C1917]">
                        ბაზაში გამოკითხვები ჯერ არ არის შენახული (საიტზე ნაჩვენებია 2 საწყისი ნიმუში). შეგიძლიათ ატვირთოთ ნიმუშები Firestore-ში რეალური ხმის მიცემისთვის ან შექმნათ ახალი გამოკითხვა ქვემოთ.
                      </p>
                      <button
                        type="button"
                        disabled={seedingPolls}
                        onClick={async () => {
                          setSeedingPolls(true);
                          try {
                            const added = await seedInitialPollsToFirestore();
                            onSuccess(
                              added > 0
                                ? `საწყისი გამოკითხვები ჩაიტვირთა (${added})`
                                : 'გამოკითხვები უკვე შენახულია',
                            );
                          } catch (err) {
                            onError(err instanceof Error ? err.message : 'Seed failed');
                          } finally {
                            setSeedingPolls(false);
                          }
                        }}
                        className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg cursor-pointer shrink-0"
                      >
                        {seedingPolls ? t.loadingText : 'საწყისი გამოკითხვების შენახვა ბაზაში'}
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const resolvedQuestionKa = (
                          pollQuestion.ka ||
                          pollQuestion.es ||
                          pollQuestion.eu
                        ).trim();
                        if (!resolvedQuestionKa) {
                          onError('გთხოვთ მიუთითოთ გამოკითხვის კითხვა');
                          return;
                        }
                        const normalizedOpts: PollOption[] = pollOptions
                          .map((loc) => ({
                            labelKa: (loc.ka || loc.es || loc.eu || '').trim(),
                            labelEs: (loc.es || '').trim(),
                            labelEu: (loc.eu || '').trim(),
                          }))
                          .filter((o) => o.labelKa.length > 0);
                        if (normalizedOpts.length < 2) {
                          onError('გამოკითხვას სჭირდება მინიმუმ 2 სავარაუდო პასუხი');
                          return;
                        }

                        setSavingPoll(true);
                        try {
                          if (editingPollId) {
                            await adminUpdatePoll(editingPollId, {
                              questionKa: resolvedQuestionKa,
                              questionEs: pollQuestion.es,
                              questionEu: pollQuestion.eu,
                              descriptionKa: pollDesc.ka,
                              descriptionEs: pollDesc.es,
                              descriptionEu: pollDesc.eu,
                              options: normalizedOpts,
                              closesAtLabel: pollClosesAt,
                              allowVoting: pollAllowVoting,
                            });
                            onSuccess('გამოკითხვა განახლდა');
                          } else {
                            if (preserveStarterPolls && pollsInDb.length === 0) {
                              await seedInitialPollsToFirestore();
                            }
                            await adminCreatePoll({
                              questionKa: resolvedQuestionKa,
                              questionEs: pollQuestion.es,
                              questionEu: pollQuestion.eu,
                              descriptionKa: pollDesc.ka,
                              descriptionEs: pollDesc.es,
                              descriptionEu: pollDesc.eu,
                              options: normalizedOpts,
                              closesAtLabel: pollClosesAt,
                              allowVoting: pollAllowVoting,
                              isPublished: true,
                            });
                            onSuccess('ახალი გამოკითხვა დაემატა');
                          }
                          resetPollForm();
                        } catch (err) {
                          onError(err instanceof Error ? err.message : 'Error saving poll');
                        } finally {
                          setSavingPoll(false);
                        }
                      }}
                      className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-xl p-5 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-semibold text-[#1C1917] flex items-center gap-2">
                          <Plus className="w-4 h-4 text-[#8B1E24]" />
                          <span>
                            {editingPollId
                              ? 'გამოკითხვის რედაქტირება'
                              : `ახალი გამოკითხვის შექმნა (${pollsInDb.length})`}
                          </span>
                        </h4>
                        {editingPollId && (
                          <button
                            type="button"
                            onClick={resetPollForm}
                            className="text-xs text-[#8B1E24] hover:underline cursor-pointer"
                          >
                            {t.cancelBtn}
                          </button>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[#57534E]">
                            კითხვა ({LANG_LABEL[editLang]}) *
                          </span>
                          <LangDots values={pollQuestion} activeLang={editLang} />
                        </div>
                        <input
                          type="text"
                          required={!hasAnyValue(pollQuestion)}
                          maxLength={MAX_LENGTHS.pollQuestion}
                          placeholder={`მაგ: რომელი აქტივობა დავამატოთ? (${editLang.toUpperCase()})`}
                          value={pollQuestion[editLang]}
                          onChange={(e) =>
                            setPollQuestion((prev) => ({ ...prev, [editLang]: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[#57534E]">
                            მოკლე განმარტება ({LANG_LABEL[editLang]}) — არასავალდებულო
                          </span>
                          <LangDots values={pollDesc} activeLang={editLang} />
                        </div>
                        <textarea
                          rows={2}
                          maxLength={MAX_LENGTHS.pollDesc}
                          placeholder={`დამატებითი კონტექსტი მშობლებისთვის (${editLang.toUpperCase()})`}
                          value={pollDesc[editLang]}
                          onChange={(e) =>
                            setPollDesc((prev) => ({ ...prev, [editLang]: e.target.value }))
                          }
                          className="w-full px-3.5 py-2 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                        />
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#1C1917]">
                            პასუხის ვარიანტები ({pollOptions.length}/6 · {LANG_LABEL[editLang]})
                          </span>
                          {pollOptions.length < 6 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPollOptions((prev) => [...prev, { ...EMPTY_LOC }])
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#8B1E24] bg-[#F3EDE2] hover:bg-[#EAE1D2] rounded-md cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>ვარიანტის დამატება</span>
                            </button>
                          )}
                        </div>

                        <div className="space-y-2">
                          {pollOptions.map((opt, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <span className="w-6 text-xs font-semibold text-[#78716C] tabular-nums text-center shrink-0">
                                {idx + 1}.
                              </span>
                              <div className="flex-1 space-y-1">
                                <input
                                  type="text"
                                  required={idx < 2 && !hasAnyValue(opt)}
                                  maxLength={MAX_LENGTHS.pollOption}
                                  placeholder={`ვარიანტი ${idx + 1} (${editLang.toUpperCase()})`}
                                  value={opt[editLang]}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setPollOptions((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, [editLang]: val } : item,
                                      ),
                                    );
                                  }}
                                  className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                                />
                              </div>
                              <LangDots values={opt} activeLang={editLang} />
                              {pollOptions.length > 2 && (
                                <button
                                  type="button"
                                  aria-label="Remove option"
                                  onClick={() =>
                                    setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="w-9 h-9 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div className="space-y-1">
                          <span className="text-xs font-medium text-[#57534E]">
                            ვადა / წარწერა (მაგ: მაისი 2026)
                          </span>
                          <input
                            type="text"
                            maxLength={MAX_LENGTHS.dateLabel}
                            placeholder="მიმდინარე გამოკითხვა"
                            value={pollClosesAt}
                            onChange={(e) => setPollClosesAt(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                          />
                        </div>

                        <label className="flex items-center gap-2.5 text-xs font-medium text-[#1C1917] bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg px-3.5 py-2.5 cursor-pointer self-end min-h-[42px]">
                          <input
                            type="checkbox"
                            checked={pollAllowVoting}
                            onChange={(e) => setPollAllowVoting(e.target.checked)}
                            className="w-4 h-4 accent-[#8B1E24]"
                          />
                          <span>ხმის მიცემა ღიაა</span>
                        </label>
                      </div>

                      {!editingPollId && pollsInDb.length === 0 && (
                        <label className="flex items-start gap-2.5 text-xs text-[#57534E] bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg p-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={preserveStarterPolls}
                            onChange={(e) => setPreserveStarterPolls(e.target.checked)}
                            className="w-4 h-4 mt-0.5 accent-[#8B1E24] shrink-0"
                          />
                          <span>
                            ახალი გამოკითხვის დამატებასთან ერთად ბაზაში შეინახოს არსებული 2 საწყისი გამოკითხვაც.
                          </span>
                        </label>
                      )}

                      <button
                        type="submit"
                        disabled={savingPoll}
                        className="w-full min-h-[44px] py-2.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg cursor-pointer"
                      >
                        {savingPoll
                          ? t.loadingText
                          : editingPollId
                            ? t.saveChangesBtn
                            : 'გამოკითხვის გამოქვეყნება'}
                      </button>
                    </form>

                    <div className="lg:col-span-5 space-y-3">
                      <h4 className="font-display text-base font-semibold text-[#1C1917]">
                        აქტიური და დასრულებული გამოკითხვები ({pollsInDb.length})
                      </h4>
                      {pollsInDb.length === 0 ? (
                        <div className="bg-white border border-[#E5DDD0] rounded-xl p-5 text-xs text-[#57534E]">
                          ბაზაში გამოკითხვები ჯერ არ არის შენახული. გამოიყენეთ მარცხენა ფორმა ან „საწყისი გამოკითხვების შენახვა ბაზაში“.
                        </div>
                      ) : (
                        pollsInDb.map((poll) => {
                          const countKeys: Array<keyof PollCounts> = [
                            'o0',
                            'o1',
                            'o2',
                            'o3',
                            'o4',
                            'o5',
                          ];
                          return (
                            <div
                              key={poll.id}
                              className="bg-white border border-[#E5DDD0] rounded-xl p-4 space-y-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2 mb-1">
                                    <span
                                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                        poll.allowVoting
                                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                          : 'bg-[#F3EDE2] text-[#57534E]'
                                      }`}
                                    >
                                      {poll.allowVoting ? 'ღიაა' : 'დახურულია'}
                                    </span>
                                    <span className="text-[11px] font-semibold text-[#8B1E24] tabular-nums">
                                      სულ: {poll.totalVotes || 0} ხმა
                                    </span>
                                  </div>
                                  <p className="text-sm font-semibold text-[#1C1917] leading-snug">
                                    {poll.questionKa}
                                  </p>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    title={poll.allowVoting ? 'ხმის მიცემის დახურვა' : 'ხმის მიცემის გახსნა'}
                                    onClick={() =>
                                      adminUpdatePoll(poll.id, { allowVoting: !poll.allowVoting })
                                        .then(() =>
                                          onSuccess(
                                            poll.allowVoting
                                              ? 'გამოკითხვა დაიხურა'
                                              : 'გამოკითხვა გაიხსნა',
                                          ),
                                        )
                                        .catch((e) => onError(String(e)))
                                    }
                                    className="w-9 h-9 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                                  >
                                    {poll.allowVoting ? (
                                      <Lock className="w-4 h-4" />
                                    ) : (
                                      <Unlock className="w-4 h-4" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={t.editBtn}
                                    onClick={() => {
                                      setEditingPollId(poll.id);
                                      setPollQuestion({
                                        ka: poll.questionKa || '',
                                        es: poll.questionEs || '',
                                        eu: poll.questionEu || '',
                                      });
                                      setPollDesc({
                                        ka: poll.descriptionKa || '',
                                        es: poll.descriptionEs || '',
                                        eu: poll.descriptionEu || '',
                                      });
                                      setPollOptions(
                                        (poll.options || []).map((o) => ({
                                          ka: o.labelKa || '',
                                          es: o.labelEs || '',
                                          eu: o.labelEu || '',
                                        })),
                                      );
                                      setPollClosesAt(poll.closesAtLabel || '');
                                      setPollAllowVoting(Boolean(poll.allowVoting));
                                    }}
                                    className="w-9 h-9 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Delete poll"
                                    onClick={() =>
                                      adminDeleteDoc('polls', poll.id)
                                        .then(() => {
                                          if (editingPollId === poll.id) resetPollForm();
                                          onSuccess('გამოკითხვა წაიშალა');
                                        })
                                        .catch((e) => onError(String(e)))
                                    }
                                    className="w-9 h-9 flex items-center justify-center text-[#57534E] hover:text-[#8B1E24] cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              <div className="space-y-1.5 pt-1 border-t border-[#E5DDD0]">
                                {(poll.options || []).map((opt, idx) => {
                                  const cnt = Number(poll.counts?.[countKeys[idx]] || 0);
                                  const pct =
                                    poll.totalVotes > 0
                                      ? Math.round((cnt / poll.totalVotes) * 100)
                                      : 0;
                                  return (
                                    <div
                                      key={idx}
                                      className="flex items-center justify-between gap-2 text-xs text-[#57534E]"
                                    >
                                      <span className="truncate">{opt.labelKa}</span>
                                      <span className="tabular-nums font-semibold text-[#1C1917] shrink-0">
                                        {cnt} ({pct}%)
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 6: School Settings, Annual Registration Toggle & Site Texts */}
              {activeTab === 'settings' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSavingSettings(true);
                    try {
                      const result = await adminSaveSchoolSettings(settingsDraft);
                      if (result.scope === 'full') {
                        setSettingsRulesWarning(null);
                        onSuccess('სკოლის პარამეტრები და ტექსტები შენახულია');
                      } else if (
                        result.scope === 'banner_and_polls' ||
                        result.scope === 'banner_core'
                      ) {
                        setSettingsRulesWarning(result.scope);
                        onSuccess('ძირითადი პარამეტრები და განცხადების ბანერი შენახულია');
                      } else {
                        setSettingsRulesWarning(result.scope);
                        onError(
                          'ძირითადი პარამეტრები შენახულია, თუმცა ბანერისა და გამოკითხვების ველებს სჭირდება განახლებული firestore.rules Firebase Console-ში.',
                        );
                      }
                    } catch (err) {
                      onError(formatAdminError(err, 'Error saving settings'));
                    } finally {
                      setSavingSettings(false);
                    }
                  }}
                  className="space-y-6"
                >
                  {settingsRulesWarning && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
                      <p className="leading-relaxed">
                        Firestore წესები ჯერ არ არის განახლებული უახლესი ველებისთვის (ბანერი / გამოკითხვები / ჩვენს შესახებ). ძირითადი პარამეტრები შენახულია; სრული შენახვისთვის დააკოპირეთ და გამოაქვეყნეთ{' '}
                        <code className="px-1 py-0.5 bg-amber-100 rounded">firestore.rules</code> Firebase Console-ში.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void copyFirestoreRulesToClipboard().then((ok) => {
                              if (ok) {
                                onSuccess('firestore.rules კოდი დაკოპირდა — ჩასვით Firebase Rules-ში და დააჭირეთ Publish');
                              } else {
                                onError('ბუფერში კოპირება ვერ მოხერხდა');
                              }
                            })
                          }
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-lg font-semibold bg-white hover:bg-amber-100 border border-amber-300 text-amber-950 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>წესების კოპირება</span>
                        </button>
                        <a
                          href={PRISMATIC_RULES_CONSOLE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-lg font-semibold bg-[#8B1E24] hover:bg-[#70161B] text-white"
                        >
                          <span>Firebase Rules-ის გახსნა</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Top Announcement Strip Banner */}
                  <div className="bg-white border border-[#E5DDD0] rounded-xl p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[#8B1E24]/10 text-[#8B1E24] flex items-center justify-center shrink-0 mt-0.5">
                          <Megaphone className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                            საიტის თავზე განცხადების ბანერი (ზოლი)
                          </h3>
                          <p className="text-xs text-[#57534E] mt-1">
                            მნიშვნელოვანი ან საგანგებო განცხადებისთვის საიტის სულ ზედა ნაწილში (მაგ: „იხილეთ სკოლის საგანგებო განაცხადი — გადადი ბმულზე &gt;“).
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <label className="inline-flex items-center gap-3 min-h-[44px] cursor-pointer bg-[#F3EDE2] px-4 py-2 rounded-lg border border-[#E5DDD0]">
                          <input
                            type="checkbox"
                            checked={Boolean(settingsDraft.announcementEnabled)}
                            onChange={(e) =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                announcementEnabled: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 accent-[#8B1E24]"
                          />
                          <span className="text-xs sm:text-sm font-semibold text-[#1C1917]">
                            {settingsDraft.announcementEnabled
                              ? 'ბანერი ჩართულია'
                              : 'ბანერი გამორთულია'}
                          </span>
                        </label>

                        <button
                          type="button"
                          disabled={savingSettings}
                          onClick={async () => {
                            setSavingSettings(true);
                            try {
                              const result = await adminSaveSchoolSettings(settingsDraft);
                              if (
                                result.scope === 'full' ||
                                result.scope === 'banner_and_polls' ||
                                result.scope === 'banner_core'
                              ) {
                                setSettingsRulesWarning(
                                  result.scope === 'full' ? null : result.scope,
                                );
                                onSuccess('განცხადების ბანერი შენახულია');
                              } else {
                                setSettingsRulesWarning(result.scope);
                                onError(
                                  'განცხადების ბანერის შესანახად საჭიროა Firebase Console-ში განახლებული firestore.rules-ის გამოქვეყნება.',
                                );
                              }
                            } catch (err) {
                              onError(formatAdminError(err, 'Error saving banner'));
                            } finally {
                              setSavingSettings(false);
                            }
                          }}
                          className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {savingSettings ? t.loadingText : t.saveChangesBtn}
                        </button>
                      </div>
                    </div>

                    {(() => {
                      const rawLabel = getSettingLoc('announcementLinkLabel');
                      const rawUrl = settingsDraft.announcementUrl || '';
                      const combinedLinkValue = rawLabel ? `${rawLabel}|${rawUrl}` : rawUrl;

                      const handleCombinedLinkChange = (raw: string) => {
                        const suffix = editLang === 'ka' ? 'Ka' : editLang === 'es' ? 'Es' : 'Eu';
                        const labelKey = `announcementLinkLabel${suffix}` as keyof SchoolSettings;
                        const pipeIdx = raw.indexOf('|');
                        if (pipeIdx !== -1) {
                          setSettingsDraft((prev) => ({
                            ...prev,
                            [labelKey]: raw.slice(0, pipeIdx),
                            announcementUrl: raw.slice(pipeIdx + 1),
                          }));
                        } else {
                          setSettingsDraft((prev) => ({
                            ...prev,
                            [labelKey]: '',
                            announcementUrl: raw,
                          }));
                        }
                      };

                      return (
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
                          <div className="md:col-span-7 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-medium text-[#57534E]">
                                განცხადების ტექსტი ({LANG_LABEL[editLang]})
                              </label>
                              <LangDots
                                values={getSettingLocMap('announcementText')}
                                activeLang={editLang}
                              />
                            </div>
                            <input
                              type="text"
                              maxLength={MAX_LENGTHS.announcementText}
                              placeholder="მაგ: იხილეთ სკოლის საგანგებო განაცხადი"
                              value={getSettingLoc('announcementText')}
                              onChange={(e) => setSettingLoc('announcementText', e.target.value)}
                              className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                            />
                          </div>

                          <div className="md:col-span-5 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-medium text-[#57534E]">
                                ბმული (URL ან /blog, /about)
                              </label>
                              <span className="text-[11px] text-[#78716C]">
                                წარწერა | ბმული (არასავალდ.)
                              </span>
                            </div>
                            <input
                              type="text"
                              maxLength={300}
                              placeholder="/blog ან https://... (ან: დეტალები | /blog)"
                              value={combinedLinkValue}
                              onChange={(e) => handleCombinedLinkChange(e.target.value)}
                              className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                            />
                          </div>
                        </div>
                      );
                    })()}

                    {settingsDraft.announcementEnabled && !getSettingLoc('announcementText').trim() && (
                      <p className="text-xs text-[#8B1E24] bg-red-50/70 border border-red-200 rounded-lg px-3.5 py-2">
                        შეიყვანეთ განცხადების ტექსტი, რათა ბანერი გამოჩნდეს საიტის თავზე.
                      </p>
                    )}

                    {getSettingLoc('announcementText').trim() && (
                      <div className="rounded-lg bg-[#8B1E24] text-white px-4 py-2 text-xs flex flex-wrap items-center gap-2">
                        <Megaphone className="w-3.5 h-3.5 text-[#F6D58E] shrink-0" />
                        <span className="font-medium">{getSettingLoc('announcementText')}</span>
                        {(settingsDraft.announcementUrl || '').trim() && (
                          <span className="font-semibold text-[#FDE68A] underline underline-offset-4">
                            {getSettingLoc('announcementLinkLabel').trim() || t.announcementDefaultLink} &gt;
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Annual Student Registration & Homepage Polls Switches */}
                  <div className="bg-white border border-[#E5DDD0] rounded-xl p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5DDD0]">
                      <div>
                        <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                          მთავარ გვერდზე გამოკითხვების სექცია
                        </h3>
                        <p className="text-xs text-[#57534E] mt-1">
                          ჩართეთ ან გამორთეთ „გამოკითხვების“ ბლოკი მთავარ გვერდზე.
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-3 min-h-[44px] cursor-pointer bg-[#F3EDE2] px-4 py-2 rounded-lg border border-[#E5DDD0]">
                        <input
                          type="checkbox"
                          checked={settingsDraft.pollsEnabled !== false}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              pollsEnabled: e.target.checked,
                            }))
                          }
                          className="w-4 h-4 accent-[#8B1E24]"
                        />
                        <span className="text-xs sm:text-sm font-semibold text-[#1C1917]">
                          {settingsDraft.pollsEnabled !== false
                            ? 'გამოკითხვები ჩართულია'
                            : 'გამოკითხვები გამორთულია'}
                        </span>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                          მოსწავლეთა წლიური რეგისტრაციის ჩართვა / გამორთვა
                        </h3>
                        <p className="text-xs text-[#57534E] mt-1">
                          როდესაც გამორთულია, საიტზე რეგისტრაციის ფორმა იმალება და მშობლებს უჩვენებს დახურვის შეტყობინებას (დაცულია Firestore წესებითაც).
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-3 min-h-[44px] cursor-pointer bg-[#F3EDE2] px-4 py-2 rounded-lg border border-[#E5DDD0]">
                        <input
                          type="checkbox"
                          checked={settingsDraft.registrationOpen}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              registrationOpen: e.target.checked,
                            }))
                          }
                          className="w-4 h-4 accent-[#8B1E24]"
                        />
                        <span className="text-xs sm:text-sm font-semibold text-[#1C1917]">
                          {settingsDraft.registrationOpen
                            ? 'რეგისტრაცია ჩართულია'
                            : 'რეგისტრაცია გამორთულია'}
                        </span>
                      </label>
                    </div>

                    <div className="space-y-1.5 pt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#57534E]">
                          დახურული რეგისტრაციის შეტყობინება ({LANG_LABEL[editLang]})
                        </span>
                        <LangDots
                          values={getSettingLocMap('registrationNotice')}
                          activeLang={editLang}
                        />
                      </div>
                      <RichTextEditor
                        uiLang={lang}
                        editorKey={`settings-reg-notice-${editLang}`}
                        value={getSettingLoc('registrationNotice')}
                        onChange={(html) => setSettingLoc('registrationNotice', html)}
                        placeholder={t.registrationClosedDefaultMsg}
                        maxLength={MAX_LENGTHS.registrationNotice}
                        minHeightClass="min-h-[100px]"
                      />
                    </div>
                  </div>

                  {/* Editable Site Copy (Controlled by Toolbar editLang) */}
                  <div className="bg-white border border-[#E5DDD0] rounded-xl p-5 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                        მთავარი გვერდის ტექსტები ({LANG_LABEL[editLang]})
                      </h3>
                      <span className="text-xs text-[#57534E]">
                        ცარიელი ველი იყენებს სტანდარტულ თარგმანს
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-medium text-[#57534E]">
                            მთავარი სათაური ({editLang.toUpperCase()})
                          </label>
                          <LangDots values={getSettingLocMap('heroTitle')} activeLang={editLang} />
                        </div>
                        <input
                          type="text"
                          maxLength={200}
                          placeholder={t.heroTitle}
                          value={getSettingLoc('heroTitle')}
                          onChange={(e) => setSettingLoc('heroTitle', e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-medium text-[#57534E]">
                            გრაფიკი ({editLang.toUpperCase()})
                          </label>
                          <LangDots values={getSettingLocMap('schedule')} activeLang={editLang} />
                        </div>
                        <input
                          type="text"
                          maxLength={120}
                          placeholder={t.heroScheduleLabel}
                          value={getSettingLoc('schedule')}
                          onChange={(e) => setSettingLoc('schedule', e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#57534E]">
                          მთავარი გვერდის ქვესათაური / აღწერა ({LANG_LABEL[editLang]})
                        </span>
                        <LangDots values={getSettingLocMap('heroSubtitle')} activeLang={editLang} />
                      </div>
                      <RichTextEditor
                        uiLang={lang}
                        editorKey={`settings-hero-sub-${editLang}`}
                        value={getSettingLoc('heroSubtitle')}
                        onChange={(html) => setSettingLoc('heroSubtitle', html)}
                        placeholder={t.heroSubtitle}
                        maxLength={MAX_LENGTHS.heroSubtitle}
                        minHeightClass="min-h-[120px]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#57534E]">
                          სასწავლო პროგრამის შესავალი ({LANG_LABEL[editLang]})
                        </span>
                        <LangDots values={getSettingLocMap('programLead')} activeLang={editLang} />
                      </div>
                      <RichTextEditor
                        uiLang={lang}
                        editorKey={`settings-prog-lead-${editLang}`}
                        value={getSettingLoc('programLead')}
                        onChange={(html) => setSettingLoc('programLead', html)}
                        placeholder={t.programSectionLead}
                        maxLength={MAX_LENGTHS.programLead}
                        minHeightClass="min-h-[110px]"
                      />
                    </div>
                  </div>

                  {/* SEO & Google Analytics 4 */}
                  <div className="bg-white border border-[#E5DDD0] rounded-xl p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                          SEO ოპტიმიზაცია და Google Analytics (GA4)
                        </h3>
                        <p className="text-xs text-[#57534E] mt-1">
                          საძიებო სისტემებისთვის (Google) განკუთვნილი აღწერა და ვიზიტორების ანალიტიკა.
                        </p>
                      </div>
                      {(() => {
                        const rawGa = (settingsDraft.gaMeasurementId || '').trim();
                        const validGa = isValidGaMeasurementId(rawGa);
                        if (!rawGa) {
                          return (
                            <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#F3EDE2] text-[#57534E]">
                              GA4 არ არის მითითებული
                            </span>
                          );
                        }
                        return validGa ? (
                          <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                            GA4 ჩართულია
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-red-50 text-[#8B1E24] border border-red-200">
                            ფორმატი: G-XXXXXXXXXX
                          </span>
                        );
                      })()}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                      <div className="md:col-span-5 space-y-1.5">
                        <label
                          htmlFor="ga-measurement-id-input"
                          className="block text-xs font-medium text-[#57534E]"
                        >
                          Google Analytics 4 Measurement ID
                        </label>
                        <input
                          id="ga-measurement-id-input"
                          type="text"
                          maxLength={MAX_LENGTHS.gaId}
                          placeholder="G-XXXXXXXXXX"
                          value={settingsDraft.gaMeasurementId || ''}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              gaMeasurementId: e.target.value.toUpperCase(),
                            }))
                          }
                          className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                        />
                        <p className="text-[11px] text-[#57534E] leading-relaxed">
                          Google Analytics → Admin → Data Streams → Web → Measurement ID (მაგ. G-AB12CD34EF). ადმინ-პანელის ვიზიტები სტატისტიკაში არ აღირიცხება.
                        </p>
                      </div>

                      <div className="md:col-span-7 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="seo-description-input"
                            className="text-xs font-medium text-[#57534E]"
                          >
                            SEO Meta აღწერა ({LANG_LABEL[editLang]})
                          </label>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] tabular-nums text-[#57534E]">
                              {getSettingLoc('seoDescription').length}/160
                            </span>
                            <LangDots
                              values={getSettingLocMap('seoDescription')}
                              activeLang={editLang}
                            />
                          </div>
                        </div>
                        <textarea
                          id="seo-description-input"
                          rows={3}
                          maxLength={MAX_LENGTHS.seoDesc}
                          placeholder="მოკლე აღწერა Google-ის ძიების შედეგებისა და სოციალური ბმულებისთვის (ცარიელი = სტანდარტული)"
                          value={getSettingLoc('seoDescription')}
                          onChange={(e) => setSettingLoc('seoDescription', e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24] resize-y"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Contact Info & Social Links */}
                  <div className="bg-white border border-[#E5DDD0] rounded-xl p-5 sm:p-6 space-y-4">
                    <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                      საკონტაქტო ინფორმაცია და სოციალური ქსელები
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#57534E] mb-1">
                          მისამართი
                        </label>
                        <input
                          type="text"
                          maxLength={200}
                          value={settingsDraft.address || ''}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({ ...prev, address: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#57534E] mb-1">
                          ტელეფონი
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={settingsDraft.phone || ''}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({ ...prev, phone: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#57534E] mb-1">
                          ელ. ფოსტა
                        </label>
                        <input
                          type="email"
                          maxLength={120}
                          value={settingsDraft.email || ''}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({ ...prev, email: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#57534E] mb-1">
                          Facebook URL
                        </label>
                        <input
                          type="url"
                          maxLength={300}
                          value={settingsDraft.facebookUrl || ''}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({ ...prev, facebookUrl: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#57534E] mb-1">
                          YouTube URL
                        </label>
                        <input
                          type="url"
                          maxLength={300}
                          value={settingsDraft.youtubeUrl || ''}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({ ...prev, youtubeUrl: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="min-h-[44px] px-6 py-3 text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {savingSettings ? t.loadingText : t.saveChangesBtn}
                    </button>
                  </div>
                </form>
              )}
                </div>
              </div>
            </div>
          );
        })()
      )}
    </div>
  );
};
