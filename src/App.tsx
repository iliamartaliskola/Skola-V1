import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { BookReservationModal } from './components/BookReservationModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EventsSection } from './components/EventsSection';
import { Footer } from './components/Footer';
import { GalleryAndBlogSection } from './components/GalleryAndBlogSection';
import { Header } from './components/Header';
import { HeroAndSearch, SearchHit } from './components/HeroAndSearch';
import { LibraryAndMaterialsSection } from './components/LibraryAndMaterialsSection';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PartnersAndFormsSection } from './components/PartnersAndFormsSection';
import { ProgramSection } from './components/ProgramSection';
import {
  INITIAL_BLOG_POSTS,
  INITIAL_BOOKS,
  INITIAL_E_MATERIALS,
  INITIAL_EVENTS,
  INITIAL_GALLERY,
  INITIAL_PARTNERS,
} from './data/initialContent';
import { auth } from './firebase';
import { pickLocalized, TRANSLATIONS } from './locales';
import {
  checkIsAdminUser,
  DEFAULT_SCHOOL_SETTINGS,
  subscribePublicCollection,
  subscribeSchoolSettings,
} from './services/firestoreService';
import {
  BlogPost,
  Book,
  ElectronicMaterial,
  GalleryItem,
  Language,
  Partner,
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
import { syncDocumentSeo } from './utils/seo';

function isMmartveliRoute(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return path.endsWith('/mmartveli') || window.location.hash.toLowerCase() === '#mmartveli';
}

function SchoolPlatform() {
  const [lang, setLang] = useState<Language>('ka');
  const [searchQuery, setSearchQuery] = useState('');
  const [libraryTab, setLibraryTab] = useState<'books' | 'materials'>('books');

  // Auth State
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);

  // School Settings
  const [settings, setSettings] = useState<SchoolSettings>(DEFAULT_SCHOOL_SETTINGS);

  // Firestore Live Collections (with starter fallback when DB is not yet seeded)
  const [dbBooks, setDbBooks] = useState<Book[]>([]);
  const [dbEvents, setDbEvents] = useState<SchoolEvent[]>([]);
  const [dbBlogPosts, setDbBlogPosts] = useState<BlogPost[]>([]);
  const [dbMaterials, setDbMaterials] = useState<ElectronicMaterial[]>([]);
  const [dbGallery, setDbGallery] = useState<GalleryItem[]>([]);
  const [dbPartners, setDbPartners] = useState<Partner[]>([]);

  // Active Modals
  const [bookToReserve, setBookToReserve] = useState<Book | null>(null);
  const [selectedPost, setSelectedPost] = useState<BlogPost | null>(null);
  const [adminOpen, setAdminOpen] = useState(() => isMmartveliRoute());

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

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const syncAdminRoute = () => {
      if (isMmartveliRoute()) {
        setAdminOpen(true);
      }
    };
    window.addEventListener('popstate', syncAdminRoute);
    window.addEventListener('hashchange', syncAdminRoute);
    return () => {
      window.removeEventListener('popstate', syncAdminRoute);
      window.removeEventListener('hashchange', syncAdminRoute);
    };
  }, []);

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
    const unsubBlog = subscribePublicCollection<BlogPost>('blogPosts', setDbBlogPosts);
    const unsubMaterials = subscribePublicCollection<ElectronicMaterial>('eMaterials', setDbMaterials);
    const unsubGallery = subscribePublicCollection<GalleryItem>('galleryItems', setDbGallery);
    const unsubPartners = subscribePublicCollection<Partner>('partners', setDbPartners);

    return () => {
      unsubAuth();
      unsubSettings();
      unsubBooks();
      unsubEvents();
      unsubBlog();
      unsubMaterials();
      unsubGallery();
      unsubPartners();
    };
  }, []);

  const books =
    dbBooks.length > 0 ? dbBooks : INITIAL_BOOKS.map((b) => ({ ...b, isSeedOnly: true }));
  const events = dbEvents.length > 0 ? dbEvents : INITIAL_EVENTS;
  const blogPosts = dbBlogPosts.length > 0 ? dbBlogPosts : INITIAL_BLOG_POSTS;
  const materials = dbMaterials.length > 0 ? dbMaterials : INITIAL_E_MATERIALS;
  const galleryItems = dbGallery.length > 0 ? dbGallery : INITIAL_GALLERY;
  const partners = dbPartners.length > 0 ? dbPartners : INITIAL_PARTNERS;

  const gaMeasurementId = resolveGaMeasurementId(settings.gaMeasurementId);

  // Sync dynamic SEO meta tags, OpenGraph, canonical URL, and Schema.org JSON-LD
  useEffect(() => {
    syncDocumentSeo({
      lang,
      settings,
      selectedPost,
      adminOpen,
      events,
    });
  }, [lang, settings, selectedPost, adminOpen, events]);

  // Initialize Google Analytics 4 & record SPA page_view (excluded in /mmartveli admin view)
  useEffect(() => {
    if (!gaMeasurementId || adminOpen) return;
    const ready = initGoogleAnalytics(gaMeasurementId);
    if (!ready) return;

    const pagePath = selectedPost
      ? `/?post=${encodeURIComponent(selectedPost.id)}&lang=${lang}`
      : `/?lang=${lang}`;
    trackPageView(gaMeasurementId, pagePath, document.title);
  }, [gaMeasurementId, lang, selectedPost, adminOpen]);

  // Track debounced search queries in GA4
  useEffect(() => {
    if (!gaMeasurementId || adminOpen) return;
    const q = searchQuery.trim();
    if (q.length < 2) return;
    const timer = window.setTimeout(() => {
      trackSiteEvent('search', { search_term: q.slice(0, 80) });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [gaMeasurementId, searchQuery, adminOpen]);

  // Deep-link shared blog article (?post=<id>)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedPostId = params.get('post');
    if (sharedPostId) {
      const match = blogPosts.find((p) => p.id === sharedPostId);
      if (match) {
        setSelectedPost(match);
      }
    }
  }, [blogPosts]);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleChangeLang = (nextLang: Language) => {
    setLang(nextLang);
    trackSiteEvent('language_change', { language: nextLang });
  };

  const handleSelectSearchHit = (hit: SearchHit) => {
    trackSiteEvent('select_content', {
      content_type: hit.kind,
      item_id: hit.id,
    });
    if (hit.kind === 'program') {
      scrollToSection('school-program');
    } else if (hit.kind === 'event') {
      scrollToSection('events-projects');
    } else if (hit.kind === 'book') {
      setLibraryTab('books');
      scrollToSection('library-materials');
    } else if (hit.kind === 'material') {
      setLibraryTab('materials');
      scrollToSection('library-materials');
    } else if (hit.kind === 'blog' && hit.itemRef) {
      setSelectedPost(hit.itemRef as BlogPost);
    }
  };

  const handleSharePost = async (post: BlogPost) => {
    const shareUrl = `${window.location.origin}/?post=${encodeURIComponent(post.id)}#gallery-blog`;
    const title = pickLocalized(post as unknown as Record<string, unknown>, 'title', lang);
    trackSiteEvent('share', { content_type: 'blog_post', item_id: post.id });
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
      pushToast('success', t.shareLinkCopied);
    } catch {
      pushToast('info', shareUrl);
    }
  };

  const handleCloseAdmin = () => {
    setAdminOpen(false);
    if (isMmartveliRoute()) {
      window.history.pushState({}, '', '/');
    }
  };

  const handleSelectPost = (post: BlogPost | null) => {
    setSelectedPost(post);
    if (!post) {
      const params = new URLSearchParams(window.location.search);
      if (params.has('post')) {
        window.history.replaceState({}, '', `${window.location.pathname}#gallery-blog`);
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917] overflow-x-hidden">
      <Header
        lang={lang}
        registrationOpen={settings.registrationOpen}
        onNavigate={scrollToSection}
      />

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

        <ProgramSection lang={lang} searchQuery={searchQuery} settings={settings} />

        <EventsSection lang={lang} events={events} searchQuery={searchQuery} />

        <LibraryAndMaterialsSection
          lang={lang}
          books={books}
          materials={materials}
          searchQuery={searchQuery}
          activeTab={libraryTab}
          onTabChange={setLibraryTab}
          onReserveBook={setBookToReserve}
        />

        <GalleryAndBlogSection
          lang={lang}
          blogPosts={blogPosts}
          galleryItems={galleryItems}
          searchQuery={searchQuery}
          selectedPost={selectedPost}
          onSelectPost={handleSelectPost}
          onSharePost={handleSharePost}
        />

        <PartnersAndFormsSection
          lang={lang}
          partners={partners}
          settings={settings}
          onSuccess={(msg) => pushToast('success', msg)}
          onError={(msg) => pushToast('error', msg)}
        />
      </main>

      <Footer lang={lang} settings={settings} onNavigate={scrollToSection} />

      <BookReservationModal
        lang={lang}
        book={bookToReserve}
        onClose={() => setBookToReserve(null)}
        onSuccess={(msg) => pushToast('success', msg)}
        onError={(msg) => pushToast('error', msg)}
      />

      <AdminDashboardModal
        isOpen={adminOpen}
        onClose={handleCloseAdmin}
        lang={lang}
        user={user}
        isAuthorizedAdmin={isAuthorizedAdmin}
        settings={settings}
        booksInDb={dbBooks}
        eventsInDb={dbEvents}
        blogPostsInDb={dbBlogPosts}
        materialsInDb={dbMaterials}
        galleryInDb={dbGallery}
        partnersInDb={dbPartners}
        onSuccess={(msg) => pushToast('success', msg)}
        onError={(msg) => pushToast('error', msg)}
      />

      <OfflineIndicator lang={lang} />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full px-4 sm:px-0"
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
