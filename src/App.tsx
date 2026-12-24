import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { AnnouncementBanner } from './components/AnnouncementBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EventsSection } from './components/EventsSection';
import { Footer } from './components/Footer';
import { GalleryAndBlogSection } from './components/GalleryAndBlogSection';
import { Header } from './components/Header';
import { HeroAndSearch, SearchHit } from './components/HeroAndSearch';
import { LibraryAndMaterialsSection } from './components/LibraryAndMaterialsSection';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PartnersAndFormsSection } from './components/PartnersAndFormsSection';
import { PollsSection } from './components/PollsSection';
import { ProgramSection } from './components/ProgramSection';
import { ScrollToTopButton } from './components/ScrollToTopButton';
import {
  INITIAL_BLOG_POSTS,
  INITIAL_BOOKS,
  INITIAL_E_MATERIALS,
  INITIAL_EVENTS,
  INITIAL_GALLERY,
  INITIAL_PARTNERS,
  INITIAL_POLLS,
  INITIAL_PUBLIC_DOCUMENTS,
} from './data/initialContent';
import { auth } from './firebase';
import { pickLocalized, TRANSLATIONS } from './locales';
import {
  checkIsAdminUser,
  DEFAULT_SCHOOL_SETTINGS,
  fetchDeviceVotesForPolls,
  subscribePublicCollection,
  subscribeSchoolSettings,
  voteInPoll,
} from './services/firestoreService';
import {
  BlogPost,
  Book,
  CalendarNote,
  ElectronicMaterial,
  GalleryItem,
  Language,
  Partner,
  Poll,
  PollCounts,
  PublicDocument,
  PublicStudent,
  SchoolEvent,
  SchoolSettings,
  ToastNotice,
} from './types';
import {
  initGoogleAnalytics,
  resolveGaMeasurementId,
  trackPageView,
  trackSiteEvent,
} from './utils/analytics';
import { getCachedDeviceVoterId, getDeviceVoterId } from './utils/deviceId';
import {
  getPageViewPath,
  isKancelariaRoute,
  isMmartveliRoute,
  isStudentAdminRoute,
  PageView,
  parseCurrentRoute,
  routePaths,
} from './utils/routing';
import { syncDocumentSeo } from './utils/seo';

// Code-split, rarely used parts of the app.
const AboutPage = lazy(() => import('./components/AboutPage').then((m) => ({ default: m.AboutPage })));
const AdminDashboardModal = lazy(() => import('./components/AdminDashboardModal').then((m) => ({ default: m.AdminDashboardModal })));
const BlogReaderModal = lazy(() => import('./components/BlogReaderModal').then((m) => ({ default: m.BlogReaderModal })));
const BookReaderModal = lazy(() => import('./components/BookReaderModal').then((m) => ({ default: m.BookReaderModal })));
const BookReservationModal = lazy(() => import('./components/BookReservationModal').then((m) => ({ default: m.BookReservationModal })));
const FullBlogPage = lazy(() => import('./components/FullBlogPage').then((m) => ({ default: m.FullBlogPage })));
const FullGalleryPage = lazy(() => import('./components/FullGalleryPage').then((m) => ({ default: m.FullGalleryPage })));
const FullLibraryPage = lazy(() => import('./components/FullLibraryPage').then((m) => ({ default: m.FullLibraryPage })));
const FullProjectsPage = lazy(() => import('./components/FullProjectsPage').then((m) => ({ default: m.FullProjectsPage })));
const GalleryReaderModal = lazy(() => import('./components/GalleryReaderModal').then((m) => ({ default: m.GalleryReaderModal })));
const KancelariaPage = lazy(() => import('./components/KancelariaPage').then((m) => ({ default: m.KancelariaPage })));
const LegalDocumentPage = lazy(() => import('./components/LegalDocumentPage').then((m) => ({ default: m.LegalDocumentPage })));
const MaterialReaderModal = lazy(() => import('./components/MaterialReaderModal').then((m) => ({ default: m.MaterialReaderModal })));
const ProjectReaderModal = lazy(() => import('./components/ProjectReaderModal').then((m) => ({ default: m.ProjectReaderModal })));
const StudentAdminPage = lazy(() => import('./components/StudentAdminPage').then((m) => ({ default: m.StudentAdminPage })));
const StudentPortalPage = lazy(() => import('./components/StudentPortalPage').then((m) => ({ default: m.StudentPortalPage })));
const StudentsShowcasePage = lazy(() => import('./components/StudentsShowcasePage').then((m) => ({ default: m.StudentsShowcasePage })));

/** Keep a lazy overlay unmounted until first needed, then keep it mounted (preserves exit animations). */
function LazyOnce({ active, children }: { active: boolean; children: React.ReactNode }) {
  const [seen, setSeen] = useState(active);
  if (active && !seen) setSeen(true);
  return seen ? <Suspense fallback={null}>{children}</Suspense> : null;
}

function SchoolPlatform() {
  const initialRoute = parseCurrentRoute();
  const [lang, setLang] = useState<Language>('ka');
  const [pageView, setPageView] = useState<PageView>(initialRoute.pageView);
  const [projectsView, setProjectsView] = useState<'list' | 'calendar'>(initialRoute.projectsView);
  const [searchQuery, setSearchQuery] = useState('');
  const [libraryTab, setLibraryTab] = useState<'books' | 'materials'>(() =>
    initialRoute.pageView === 'materials' ? 'materials' : 'books',
  );

  // Auth State
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);

  // School Settings
  const [settings, setSettings] = useState<SchoolSettings>(DEFAULT_SCHOOL_SETTINGS);

  // Firestore Live Collections (with starter fallback when DB is not yet seeded)
  const [dbBooks, setDbBooks] = useState<Book[]>([]);
  const [dbEvents, setDbEvents] = useState<SchoolEvent[]>([]);
  const [dbCalendarNotes, setDbCalendarNotes] = useState<CalendarNote[]>([]);
  const [dbBlogPosts, setDbBlogPosts] = useState<BlogPost[]>([]);
  const [dbMaterials, setDbMaterials] = useState<ElectronicMaterial[]>([]);
  const [dbGallery, setDbGallery] = useState<GalleryItem[]>([]);
  const [dbPublicDocuments, setDbPublicDocuments] = useState<PublicDocument[]>([]);
  const [dbPublicStudents, setDbPublicStudents] = useState<PublicStudent[]>([]);
  const [dbPartners, setDbPartners] = useState<Partner[]>([]);
  const [dbPolls, setDbPolls] = useState<Poll[]>([]);
  const [deviceVoterId, setDeviceVoterId] = useState<string>(() => getCachedDeviceVoterId() || '');
  const [votedChoices, setVotedChoices] = useState<Record<string, number>>(() => {
    try {
      const raw = window.localStorage.getItem('school_voted_polls');
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  // Active Modals / Detail Views
  const [bookToReserve, setBookToReserve] = useState<Book | null>(null);
  const [selectedPost, setSelectedPost] = useState<BlogPost | null>(null);
  const [selectedProject, setSelectedProject] = useState<SchoolEvent | null>(null);
  const [selectedGallery, setSelectedGallery] = useState<GalleryItem | null>(null);
  const [selectedMaterial, setSelectedMaterial] = useState<ElectronicMaterial | null>(null);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [adminOpen, setAdminOpen] = useState(() => initialRoute.isAdmin);
  const [kancelariaOpen, setKancelariaOpen] = useState(() => initialRoute.isKancelaria);
  const [studentAdminOpen, setStudentAdminOpen] = useState(() => initialRoute.isStudentAdmin);

  // Toasts
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const t = TRANSLATIONS[lang];

  const pushToast = useCallback((type: ToastNotice['type'], message: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 5000);
  }, []);

  const handleToastSuccess = useCallback((msg: string) => pushToast('success', msg), [pushToast]);
  const handleToastError = useCallback((msg: string) => pushToast('error', msg), [pushToast]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const ok = await checkIsAdminUser(
          nextUser.uid,
          nextUser.email,
          nextUser.emailVerified,
        );
        setIsAuthorizedAdmin(ok);
      } else {
        setIsAuthorizedAdmin(false);
      }
    });

    const unsubSettings = subscribeSchoolSettings(setSettings);
    const unsubBooks = subscribePublicCollection<Book>('books', setDbBooks);
    const unsubEvents = subscribePublicCollection<SchoolEvent>('events', setDbEvents);
    const unsubCalendarNotes = subscribePublicCollection<CalendarNote>(
      'calendarNotes',
      setDbCalendarNotes,
    );
    const unsubBlog = subscribePublicCollection<BlogPost>('blogPosts', setDbBlogPosts);
    const unsubMaterials = subscribePublicCollection<ElectronicMaterial>('eMaterials', setDbMaterials);
    const unsubGallery = subscribePublicCollection<GalleryItem>('galleryItems', setDbGallery);
    const unsubPublicDocs = subscribePublicCollection<PublicDocument>(
      'publicDocuments',
      setDbPublicDocuments,
    );
    const unsubPublicStudents = subscribePublicCollection<PublicStudent>(
      'publicStudents',
      setDbPublicStudents,
    );
    const unsubPartners = subscribePublicCollection<Partner>('partners', setDbPartners);
    const unsubPolls = subscribePublicCollection<Poll>('polls', setDbPolls);

    return () => {
      unsubAuth();
      unsubSettings();
      unsubBooks();
      unsubEvents();
      unsubCalendarNotes();
      unsubBlog();
      unsubMaterials();
      unsubGallery();
      unsubPublicDocs();
      unsubPublicStudents();
      unsubPartners();
      unsubPolls();
    };
  }, []);

  // Resolve persistent non-PII device voter ID & sync existing server vote ledger records
  useEffect(() => {
    let active = true;
    void getDeviceVoterId().then((id) => {
      if (active) setDeviceVoterId(id);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!deviceVoterId || dbPolls.length === 0) return;
    let active = true;
    void fetchDeviceVotesForPolls(
      dbPolls.map((p) => p.id),
      deviceVoterId,
    ).then((serverVotes) => {
      if (!active || Object.keys(serverVotes).length === 0) return;
      setVotedChoices((prev) => {
        const merged = { ...prev, ...serverVotes };
        try {
          window.localStorage.setItem('school_voted_polls', JSON.stringify(merged));
        } catch {
          // Ignore storage quota issues
        }
        return merged;
      });
    });
    return () => {
      active = false;
    };
  }, [deviceVoterId, dbPolls]);

  const books =
    dbBooks.length > 0 ? dbBooks : INITIAL_BOOKS.map((b) => ({ ...b, isSeedOnly: true }));
  const events = dbEvents.length > 0 ? dbEvents : INITIAL_EVENTS;
  const blogPosts = dbBlogPosts.length > 0 ? dbBlogPosts : INITIAL_BLOG_POSTS;
  const materials = dbMaterials.length > 0 ? dbMaterials : INITIAL_E_MATERIALS;
  const galleryItems = dbGallery.length > 0 ? dbGallery : INITIAL_GALLERY;
  const publicDocuments =
    dbPublicDocuments.length > 0 ? dbPublicDocuments : INITIAL_PUBLIC_DOCUMENTS;
  const publicStudents = dbPublicStudents
    .filter((s) => s.isPublished !== false && Boolean(s.displayName?.trim()))
    .slice()
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'ka'));
  const partners = dbPartners.length > 0 ? dbPartners : INITIAL_PARTNERS;
  const polls: Poll[] =
    dbPolls.length > 0
      ? dbPolls
      : INITIAL_POLLS.map((p) => {
          const votedIdx = votedChoices[p.id];
          if (typeof votedIdx !== 'number') return p;
          const countKeys: Array<keyof PollCounts> = ['o0', 'o1', 'o2', 'o3', 'o4', 'o5'];
          const k = countKeys[votedIdx];
          if (!k) return p;
          return {
            ...p,
            counts: { ...p.counts, [k]: Number(p.counts[k] || 0) + 1 },
            totalVotes: p.totalVotes + 1,
          };
        });

  // Sync route state cleanly whenever location changes (Back/Forward) or collections load
  const syncStateFromLocation = useCallback(
    (isPopNavigation: boolean) => {
      const route = parseCurrentRoute();
      if (route.isKancelaria) {
        setKancelariaOpen(true);
        setAdminOpen(false);
        setStudentAdminOpen(false);
        return;
      }
      if (route.isStudentAdmin) {
        setStudentAdminOpen(true);
        setKancelariaOpen(false);
        setAdminOpen(false);
        return;
      }
      if (route.isAdmin) {
        setAdminOpen(true);
        setKancelariaOpen(false);
        setStudentAdminOpen(false);
        return;
      }
      if (isPopNavigation) {
        setAdminOpen(false);
        setKancelariaOpen(false);
        setStudentAdminOpen(false);
        setPageView(route.pageView);
        setProjectsView(route.projectsView);
        if (route.pageView === 'materials') {
          setLibraryTab('materials');
        } else if (route.pageView === 'library') {
          setLibraryTab('books');
        }
      }

      const matchedPost = route.postId
        ? blogPosts.find((p) => p.id === route.postId) || null
        : null;
      const matchedProject = route.projectId
        ? events.find((ev) => ev.id === route.projectId) || null
        : null;
      const matchedGallery = route.galleryId
        ? galleryItems.find((g) => g.id === route.galleryId) || null
        : null;
      const matchedMaterial = route.materialId
        ? materials.find((m) => m.id === route.materialId) || null
        : null;
      const matchedBook = route.bookId
        ? books.find((b) => b.id === route.bookId) || null
        : null;

      if (route.postId && matchedPost) {
        setSelectedPost(matchedPost);
        setSelectedProject(null);
        setSelectedGallery(null);
        setSelectedMaterial(null);
        setSelectedBook(null);
      } else if (route.projectId && matchedProject) {
        setSelectedProject(matchedProject);
        setSelectedPost(null);
        setSelectedGallery(null);
        setSelectedMaterial(null);
        setSelectedBook(null);
      } else if (route.galleryId && matchedGallery) {
        setSelectedGallery(matchedGallery);
        setSelectedPost(null);
        setSelectedProject(null);
        setSelectedMaterial(null);
        setSelectedBook(null);
      } else if (route.materialId && matchedMaterial) {
        setSelectedMaterial(matchedMaterial);
        setSelectedPost(null);
        setSelectedProject(null);
        setSelectedGallery(null);
        setSelectedBook(null);
      } else if (route.bookId && matchedBook) {
        setSelectedBook(matchedBook);
        setSelectedPost(null);
        setSelectedProject(null);
        setSelectedGallery(null);
        setSelectedMaterial(null);
      } else if (isPopNavigation) {
        setSelectedPost(null);
        setSelectedProject(null);
        setSelectedGallery(null);
        setSelectedMaterial(null);
        setSelectedBook(null);
      }
    },
    [blogPosts, events, galleryItems, materials, books],
  );

  useEffect(() => {
    syncStateFromLocation(false);
  }, [syncStateFromLocation]);

  useEffect(() => {
    const onPopOrHash = () => syncStateFromLocation(true);
    window.addEventListener('popstate', onPopOrHash);
    window.addEventListener('hashchange', onPopOrHash);
    return () => {
      window.removeEventListener('popstate', onPopOrHash);
      window.removeEventListener('hashchange', onPopOrHash);
    };
  }, [syncStateFromLocation]);

  useEffect(() => {
    const isStudentView = pageView === 'student';
    const targetManifest = isStudentView ? '/student-manifest.webmanifest' : '/manifest.webmanifest';
    const manifestLink = document.querySelector('link[rel="manifest"]');
    if (manifestLink && manifestLink.getAttribute('href') !== targetManifest) {
      manifestLink.setAttribute('href', targetManifest);
    }
    const appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (appleTitle) {
      appleTitle.setAttribute('content', isStudentView ? 'პორტალი' : 'ილია მართალი');
    }
  }, [pageView]);

  const gaMeasurementId = resolveGaMeasurementId(settings.gaMeasurementId);

  // Sync dynamic SEO meta tags, OpenGraph, canonical URL, and Schema.org JSON-LD
  useEffect(() => {
    syncDocumentSeo({
      lang,
      settings,
      selectedPost,
      selectedProject,
      selectedGallery,
      selectedMaterial,
      selectedBook,
      adminOpen: adminOpen || kancelariaOpen || studentAdminOpen,
      events,
      pageView,
    });
  }, [
    lang,
    settings,
    selectedPost,
    selectedProject,
    selectedGallery,
    selectedMaterial,
    selectedBook,
    adminOpen,
    kancelariaOpen,
    studentAdminOpen,
    events,
    pageView,
  ]);

  // Initialize Google Analytics 4 & record SPA page_view (excluded in /mmartveli admin, kancelaria & student admin views)
  useEffect(() => {
    if (!gaMeasurementId || adminOpen || kancelariaOpen || studentAdminOpen) return;
    const ready = initGoogleAnalytics(gaMeasurementId);
    if (!ready) return;

    const currentPath = window.location.pathname.startsWith('/mmartveli')
      ? '/'
      : window.location.pathname || '/';
    trackPageView(gaMeasurementId, `${currentPath}?lang=${lang}`, document.title);
  }, [
    gaMeasurementId,
    lang,
    selectedPost,
    selectedProject,
    selectedGallery,
    selectedMaterial,
    selectedBook,
    adminOpen,
    kancelariaOpen,
    studentAdminOpen,
    pageView,
  ]);

  // Track debounced search queries in GA4
  useEffect(() => {
    if (!gaMeasurementId || adminOpen || kancelariaOpen || studentAdminOpen) return;
    const q = searchQuery.trim();
    if (q.length < 2) return;
    const timer = window.setTimeout(() => {
      trackSiteEvent('search', { search_term: q.slice(0, 80) });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [gaMeasurementId, searchQuery, adminOpen, kancelariaOpen, studentAdminOpen]);

  const pushPathIfChanged = (targetPath: string) => {
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (current !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  const openPageView = (nextView: PageView, sectionId?: string) => {
    setSelectedPost(null);
    setSelectedProject(null);
    setSelectedGallery(null);
    setSelectedMaterial(null);
    setSelectedBook(null);

    if (nextView === 'library') {
      setLibraryTab('books');
    } else if (nextView === 'materials') {
      setLibraryTab('materials');
    }

    if (nextView === 'home') {
      if (pageView !== 'home' || window.location.pathname !== '/') {
        setPageView('home');
        pushPathIfChanged(routePaths.home(sectionId));
        if (sectionId) {
          window.setTimeout(() => {
            document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
          }, 60);
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }
      if (sectionId) {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    setPageView(nextView);
    pushPathIfChanged(getPageViewPath(nextView));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProjectsView = (view: 'list' | 'calendar' = 'list') => {
    setSelectedPost(null);
    setSelectedProject(null);
    setSelectedGallery(null);
    setSelectedMaterial(null);
    setSelectedBook(null);
    setProjectsView(view);
    setPageView('projects');
    pushPathIfChanged(routePaths.projects(view));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToSection = (sectionId: string) => {
    openPageView('home', sectionId);
  };

  const handleChangeLang = (nextLang: Language) => {
    setLang(nextLang);
    trackSiteEvent('language_change', { language: nextLang });
  };

  const handleSelectPost = (post: BlogPost | null) => {
    setSelectedPost(post);
    setSelectedProject(null);
    setSelectedGallery(null);
    setSelectedMaterial(null);
    setSelectedBook(null);
    if (post) {
      pushPathIfChanged(routePaths.blogPost(post.id));
    } else {
      pushPathIfChanged(
        pageView === 'home' ? routePaths.home('gallery-blog') : getPageViewPath(pageView),
      );
    }
  };

  const handleSelectProject = (project: SchoolEvent | null) => {
    setSelectedProject(project);
    setSelectedPost(null);
    setSelectedGallery(null);
    setSelectedMaterial(null);
    setSelectedBook(null);
    if (project) {
      pushPathIfChanged(routePaths.project(project.id));
    } else {
      pushPathIfChanged(
        pageView === 'home' ? routePaths.home('events-projects') : getPageViewPath(pageView),
      );
    }
  };

  const handleSelectGallery = (item: GalleryItem | null) => {
    setSelectedGallery(item);
    setSelectedPost(null);
    setSelectedProject(null);
    setSelectedMaterial(null);
    setSelectedBook(null);
    if (item) {
      pushPathIfChanged(routePaths.galleryItem(item.id));
    } else {
      pushPathIfChanged(
        pageView === 'home' ? routePaths.home('gallery-blog') : getPageViewPath(pageView),
      );
    }
  };

  const handleSelectMaterial = (material: ElectronicMaterial | null) => {
    setSelectedMaterial(material);
    setSelectedPost(null);
    setSelectedProject(null);
    setSelectedGallery(null);
    setSelectedBook(null);
    if (material) {
      pushPathIfChanged(routePaths.material(material.id));
    } else {
      pushPathIfChanged(
        pageView === 'home' ? routePaths.home('library-materials') : getPageViewPath(pageView),
      );
    }
  };

  const handleSelectBook = (book: Book | null) => {
    setSelectedBook(book);
    setSelectedPost(null);
    setSelectedProject(null);
    setSelectedGallery(null);
    setSelectedMaterial(null);
    if (book) {
      pushPathIfChanged(routePaths.book(book.id));
    } else {
      pushPathIfChanged(
        pageView === 'home' ? routePaths.home('library-materials') : getPageViewPath(pageView),
      );
    }
  };

  const handleSelectSearchHit = (hit: SearchHit) => {
    trackSiteEvent('select_content', {
      content_type: hit.kind,
      item_id: hit.id,
    });
    if (hit.kind === 'program') {
      scrollToSection('school-program');
    } else if (hit.kind === 'event') {
      if (hit.itemRef) {
        handleSelectProject(hit.itemRef as SchoolEvent);
      } else {
        scrollToSection('events-projects');
      }
    } else if (hit.kind === 'book') {
      if (hit.itemRef) {
        handleSelectBook(hit.itemRef as Book);
      } else {
        setLibraryTab('books');
        scrollToSection('library-materials');
      }
    } else if (hit.kind === 'material') {
      if (hit.itemRef) {
        handleSelectMaterial(hit.itemRef as ElectronicMaterial);
      } else {
        setLibraryTab('materials');
        scrollToSection('library-materials');
      }
    } else if (hit.kind === 'blog' && hit.itemRef) {
      handleSelectPost(hit.itemRef as BlogPost);
    }
  };

  const shareUrlWithFallback = async (
    shareUrl: string,
    title: string,
    copiedMessage: string,
    contentType: string,
    itemId: string,
  ) => {
    trackSiteEvent('share', { content_type: contentType, item_id: itemId });
    if (navigator.share) {
      try {
        await navigator.share({ title, url: shareUrl });
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      pushToast('success', copiedMessage);
    } catch {
      pushToast('info', shareUrl);
    }
  };

  const handleSharePost = (post: BlogPost) =>
    shareUrlWithFallback(
      `${window.location.origin}${routePaths.blogPost(post.id)}`,
      pickLocalized(post as unknown as Record<string, unknown>, 'title', lang),
      t.shareLinkCopied,
      'blog_post',
      post.id,
    );

  const handleShareEvent = (project: SchoolEvent) =>
    shareUrlWithFallback(
      `${window.location.origin}${routePaths.project(project.id)}`,
      pickLocalized(project as unknown as Record<string, unknown>, 'title', lang),
      t.projectShareCopied,
      'project',
      project.id,
    );

  const handleShareGallery = (item: GalleryItem) =>
    shareUrlWithFallback(
      `${window.location.origin}${routePaths.galleryItem(item.id)}`,
      pickLocalized(item as unknown as Record<string, unknown>, 'title', lang),
      t.shareGalleryCopied,
      'gallery',
      item.id,
    );

  const handleShareMaterial = (material: ElectronicMaterial) =>
    shareUrlWithFallback(
      `${window.location.origin}${routePaths.material(material.id)}`,
      pickLocalized(material as unknown as Record<string, unknown>, 'title', lang),
      t.materialShareCopied,
      'material',
      material.id,
    );

  const handleShareBook = (book: Book) =>
    shareUrlWithFallback(
      `${window.location.origin}${routePaths.book(book.id)}`,
      pickLocalized(book as unknown as Record<string, unknown>, 'title', lang),
      t.bookShareCopied,
      'book',
      book.id,
    );

  const handleOpenAdmin = useCallback(() => {
    setKancelariaOpen(false);
    setStudentAdminOpen(false);
    setAdminOpen(true);
    pushPathIfChanged(routePaths.admin());
  }, []);

  const handleOpenKancelaria = useCallback(() => {
    setAdminOpen(false);
    setStudentAdminOpen(false);
    setKancelariaOpen(true);
    pushPathIfChanged(routePaths.kancelaria());
  }, []);

  const handleOpenStudentAdmin = useCallback(() => {
    setAdminOpen(false);
    setKancelariaOpen(false);
    setStudentAdminOpen(true);
    pushPathIfChanged(routePaths.studentAdmin());
  }, []);

  const handleCloseAdmin = useCallback(() => {
    setAdminOpen(false);
    setKancelariaOpen(false);
    setStudentAdminOpen(false);
    if (isMmartveliRoute() || isKancelariaRoute() || isStudentAdminRoute()) {
      window.history.pushState({}, '', '/');
    }
  }, []);

  const handleFullLibraryTabChange = (tab: 'books' | 'materials') => {
    setLibraryTab(tab);
    if (pageView === 'library' || pageView === 'materials') {
      const nextView = tab === 'materials' ? 'materials' : 'library';
      setPageView(nextView);
      pushPathIfChanged(getPageViewPath(nextView));
    }
  };

  const handleVoteInPoll = async (poll: Poll, optionIndex: number) => {
    if (!poll.allowVoting || settings.pollsEnabled === false) return;
    if (typeof votedChoices[poll.id] === 'number') {
      pushToast('info', t.pollAlreadyVotedDeviceError);
      return;
    }

    try {
      const voterId = deviceVoterId || (await getDeviceVoterId());
      if (!deviceVoterId) setDeviceVoterId(voterId);

      let recordedIdx = optionIndex;
      let wasAlreadyVoted = false;

      if (!poll.isSeedOnly && dbPolls.length > 0) {
        const res = await voteInPoll(poll.id, optionIndex, voterId);
        if (res?.alreadyVoted) {
          wasAlreadyVoted = true;
          recordedIdx = res.optionIndex;
        }
      }

      const nextVotes = { ...votedChoices, [poll.id]: recordedIdx };
      setVotedChoices(nextVotes);
      try {
        window.localStorage.setItem('school_voted_polls', JSON.stringify(nextVotes));
      } catch {
        // Ignore storage errors
      }

      if (wasAlreadyVoted) {
        pushToast('info', t.pollAlreadyVotedDeviceError);
        return;
      }

      trackSiteEvent('vote_poll', { poll_id: poll.id, option_index: recordedIdx });
      pushToast('success', t.pollVoteThanks);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Voting failed');
    }
  };

  const handleAnnouncementInternalNav = (href: string): boolean => {
    const clean = href.trim();
    if (clean === '/' || clean === '/#') {
      openPageView('home');
      return true;
    }
    if (clean.startsWith('#') || clean.startsWith('/#')) {
      const sectionId = clean.replace(/^\/?#/, '');
      if (sectionId) {
        scrollToSection(sectionId);
        return true;
      }
    }
    if (clean === '/about') {
      openPageView('about');
      return true;
    }
    if (clean === '/students' || clean === '/moswavleebi') {
      openPageView('students');
      return true;
    }
    if (clean === '/projects') {
      openPageView('projects');
      return true;
    }
    if (clean === '/library') {
      openPageView('library');
      return true;
    }
    if (clean === '/materials') {
      openPageView('materials');
      return true;
    }
    if (clean === '/blog') {
      openPageView('blog');
      return true;
    }
    if (clean === '/gallery') {
      openPageView('gallery');
      return true;
    }
    if (clean === '/moswavle' || clean === '/student') {
      openPageView('student');
      return true;
    }
    if (clean === '/privacypolicy' || clean === '/privacy-policy' || clean === '/privacy') {
      openPageView('privacy');
      return true;
    }
    if (clean === '/termsofservice' || clean === '/terms-of-service' || clean === '/terms') {
      openPageView('terms');
      return true;
    }
    return false;
  };

  const isLibraryOrMaterialsView = pageView === 'library' || pageView === 'materials';
  const isStudentPortalView = pageView === 'student';

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917] overflow-x-hidden">
      {!isStudentPortalView && (
        <AnnouncementBanner
          lang={lang}
          settings={settings}
          onNavigateInternal={handleAnnouncementInternalNav}
        />
      )}

      {!isStudentPortalView && (
        <Header
          lang={lang}
          registrationOpen={settings.registrationOpen}
          onNavigate={scrollToSection}
          onGoHome={() => openPageView('home')}
        />
      )}

      {isLibraryOrMaterialsView ? (
        <main className="flex-1 flex flex-col">
          <Suspense fallback={null}>
          <FullLibraryPage
            lang={lang}
            books={books}
            materials={materials}
            activeTab={pageView === 'materials' ? 'materials' : libraryTab}
            onTabChange={handleFullLibraryTabChange}
            onReserveBook={setBookToReserve}
            onSelectBook={handleSelectBook}
            onShareBook={handleShareBook}
            onSelectMaterial={handleSelectMaterial}
            onShareMaterial={handleShareMaterial}
            onBackHome={() => openPageView('home')}
          />
        </Suspense>
        </main>
      ) : pageView === 'blog' ? (
        <main className="flex-1 flex flex-col">
          <Suspense fallback={null}>
          <FullBlogPage
            lang={lang}
            blogPosts={blogPosts}
            onSelectPost={handleSelectPost}
            onSharePost={handleSharePost}
            onBackHome={() => openPageView('home')}
          />
        </Suspense>
        </main>
      ) : pageView === 'projects' ? (
        <main className="flex-1 flex flex-col">
          <Suspense fallback={null}>
          <FullProjectsPage
            lang={lang}
            events={events}
            calendarNotes={dbCalendarNotes}
            initialViewMode={projectsView}
            onViewModeChange={(mode) => {
              setProjectsView(mode);
              pushPathIfChanged(routePaths.projects(mode));
            }}
            onSelectEvent={handleSelectProject}
            onShareEvent={handleShareEvent}
            onBackHome={() => openPageView('home')}
          />
        </Suspense>
        </main>
      ) : pageView === 'gallery' ? (
        <main className="flex-1 flex flex-col">
          <Suspense fallback={null}>
          <FullGalleryPage
            lang={lang}
            galleryItems={galleryItems}
            onSelectGallery={handleSelectGallery}
            onBackHome={() => openPageView('home')}
          />
        </Suspense>
        </main>
      ) : pageView === 'about' ? (
        <main className="flex-1 flex flex-col">
          <Suspense fallback={null}>
          <AboutPage
            lang={lang}
            settings={settings}
            publicDocuments={publicDocuments}
            galleryItems={galleryItems}
            publicStudents={publicStudents}
            onSelectGallery={handleSelectGallery}
            onOpenFullGallery={() => openPageView('gallery')}
            onOpenStudentsPage={() => openPageView('students')}
            onNavigateToSection={scrollToSection}
            onBackHome={() => openPageView('home')}
          />
        </Suspense>
        </main>
      ) : pageView === 'students' ? (
        <main className="flex-1 flex flex-col">
          <Suspense fallback={null}>
          <StudentsShowcasePage
            lang={lang}
            students={publicStudents}
            onBackAbout={() => openPageView('about')}
            onBackHome={() => openPageView('home')}
          />
        </Suspense>
        </main>
      ) : pageView === 'student' ? (
        <main className="flex-1 flex flex-col">
          <Suspense fallback={null}>
          <StudentPortalPage
            onBackHome={() => openPageView('home')}
            onShowToast={pushToast}
          />
        </Suspense>
        </main>
      ) : pageView === 'privacy' || pageView === 'terms' ? (
        <main className="flex-1 flex flex-col">
          <Suspense fallback={null}>
          <LegalDocumentPage
            lang={lang}
            mode={pageView}
            settings={settings}
            onSwitchMode={(nextMode) => openPageView(nextMode)}
            onBackHome={() => openPageView('home')}
          />
        </Suspense>
        </main>
      ) : (
        <main className="flex-1">
          <HeroAndSearch
            lang={lang}
            onChangeLang={handleChangeLang}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            settings={settings}
            books={books}
            events={events}
            materials={materials}
            blogPosts={blogPosts}
            onNavigate={scrollToSection}
            onSelectSearchHit={handleSelectSearchHit}
          />

          <ProgramSection
            lang={lang}
            searchQuery={searchQuery}
            settings={settings}
            onOpenAbout={() => openPageView('about')}
          />

          <EventsSection
            lang={lang}
            events={events}
            searchQuery={searchQuery}
            onSelectEvent={handleSelectProject}
            onOpenFullProjects={(view) => openProjectsView(view || 'list')}
          />

          <LibraryAndMaterialsSection
            lang={lang}
            books={books}
            materials={materials}
            searchQuery={searchQuery}
            activeTab={libraryTab}
            onTabChange={setLibraryTab}
            onReserveBook={setBookToReserve}
            onSelectBook={handleSelectBook}
            onSelectMaterial={handleSelectMaterial}
            onShareMaterial={handleShareMaterial}
            onOpenFullLibrary={() => openPageView('library')}
            onOpenFullMaterials={() => openPageView('materials')}
          />

          <GalleryAndBlogSection
            lang={lang}
            blogPosts={blogPosts}
            galleryItems={galleryItems}
            searchQuery={searchQuery}
            onSelectPost={handleSelectPost}
            onSharePost={handleSharePost}
            onOpenFullBlog={() => openPageView('blog')}
            onSelectGallery={handleSelectGallery}
            onOpenFullGallery={() => openPageView('gallery')}
          />

          {settings.pollsEnabled !== false && (
            <PollsSection
              lang={lang}
              polls={polls}
              votedChoices={votedChoices}
              onVote={handleVoteInPoll}
            />
          )}

          <PartnersAndFormsSection
            lang={lang}
            partners={partners}
            settings={settings}
            onSuccess={(msg) => pushToast('success', msg)}
            onError={(msg) => pushToast('error', msg)}
          />
        </main>
      )}

      {!isStudentPortalView && (
        <Footer
          lang={lang}
          settings={settings}
          onNavigate={scrollToSection}
          onOpenAbout={() => openPageView('about')}
          onOpenProjects={() => openPageView('projects')}
          onOpenLibrary={() => openPageView('library')}
          onOpenBlog={() => openPageView('blog')}
          onOpenStudentPortal={() => openPageView('student')}
          onOpenPrivacy={() => openPageView('privacy')}
          onOpenTerms={() => openPageView('terms')}
        />
      )}

      <LazyOnce active={!!selectedPost}>
      <BlogReaderModal
        lang={lang}
        post={selectedPost}
        onClose={() => handleSelectPost(null)}
        onShare={handleSharePost}
      />
      </LazyOnce>

      <LazyOnce active={!!selectedProject}>
      <ProjectReaderModal
        lang={lang}
        project={selectedProject}
        onClose={() => handleSelectProject(null)}
        onShare={handleShareEvent}
      />
      </LazyOnce>

      <LazyOnce active={!!selectedGallery}>
      <GalleryReaderModal
        lang={lang}
        item={selectedGallery}
        onClose={() => handleSelectGallery(null)}
        onShare={handleShareGallery}
      />
      </LazyOnce>

      <LazyOnce active={!!selectedMaterial}>
      <MaterialReaderModal
        lang={lang}
        material={selectedMaterial}
        onClose={() => handleSelectMaterial(null)}
        onShare={handleShareMaterial}
      />
      </LazyOnce>

      <LazyOnce active={!!selectedBook}>
      <BookReaderModal
        lang={lang}
        book={selectedBook}
        onClose={() => handleSelectBook(null)}
        onReserve={(b) => setBookToReserve(b)}
        onShare={handleShareBook}
      />
      </LazyOnce>

      <LazyOnce active={!!bookToReserve}>
      <BookReservationModal
        lang={lang}
        book={bookToReserve}
        onClose={() => setBookToReserve(null)}
        onSuccess={(msg) => pushToast('success', msg)}
        onError={(msg) => pushToast('error', msg)}
      />
      </LazyOnce>

      <LazyOnce active={adminOpen}>
      <AdminDashboardModal
        isOpen={adminOpen}
        onClose={handleCloseAdmin}
        onOpenKancelaria={handleOpenKancelaria}
        onOpenStudentAdmin={handleOpenStudentAdmin}
        lang={lang}
        user={user}
        isAuthorizedAdmin={isAuthorizedAdmin}
        settings={settings}
        booksInDb={dbBooks}
        eventsInDb={dbEvents}
        calendarNotesInDb={dbCalendarNotes}
        blogPostsInDb={dbBlogPosts}
        materialsInDb={dbMaterials}
        galleryInDb={dbGallery}
        publicDocumentsInDb={dbPublicDocuments}
        partnersInDb={dbPartners}
        pollsInDb={dbPolls}
        onSuccess={handleToastSuccess}
        onError={handleToastError}
      />
      </LazyOnce>

      <LazyOnce active={kancelariaOpen}>
      <KancelariaPage
        isOpen={kancelariaOpen}
        lang={lang}
        user={user}
        isAuthorizedAdmin={isAuthorizedAdmin}
        onOpenAdminPanel={handleOpenAdmin}
        onOpenStudentAdmin={handleOpenStudentAdmin}
        onBackToSite={handleCloseAdmin}
        onSuccess={handleToastSuccess}
        onError={handleToastError}
      />
      </LazyOnce>

      <LazyOnce active={studentAdminOpen}>
      <StudentAdminPage
        isOpen={studentAdminOpen}
        lang={lang}
        user={user}
        isAuthorizedAdmin={isAuthorizedAdmin}
        onOpenAdminPanel={handleOpenAdmin}
        onOpenKancelaria={handleOpenKancelaria}
        onOpenPublicStudentPortal={() => {
          handleCloseAdmin();
          openPageView('student');
        }}
        onBackToSite={handleCloseAdmin}
        onSuccess={handleToastSuccess}
        onError={handleToastError}
      />
      </LazyOnce>

      <OfflineIndicator lang={lang} />

      <ScrollToTopButton
        lang={lang}
        hidden={
          adminOpen ||
          kancelariaOpen ||
          studentAdminOpen ||
          Boolean(bookToReserve) ||
          Boolean(selectedPost) ||
          Boolean(selectedProject) ||
          Boolean(selectedGallery) ||
          Boolean(selectedMaterial) ||
          Boolean(selectedBook)
        }
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-20 right-4 z-50 space-y-2 max-w-sm w-[calc(100vw-2rem)] sm:w-full"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`rounded-xl px-4 py-3 shadow-lg border flex items-start justify-between gap-3 text-xs sm:text-sm ${
                toast.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-white border-[#E5DDD0] text-[#1C1917]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {toast.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-[#8B1E24] mt-0.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                )}
                <span>{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== toast.id))}
                className="text-[#57534E] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SchoolPlatform />
    </ErrorBoundary>
  );
}
