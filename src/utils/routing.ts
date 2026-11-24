export type PageView =
  | 'home'
  | 'about'
  | 'students'
  | 'library'
  | 'materials'
  | 'blog'
  | 'projects'
  | 'gallery'
  | 'student'
  | 'privacy'
  | 'terms';

export interface ParsedRoute {
  isAdmin: boolean;
  isKancelaria: boolean;
  isStudentAdmin: boolean;
  pageView: PageView;
  projectsView: 'list' | 'calendar';
  postId: string | null;
  projectId: string | null;
  galleryId: string | null;
  materialId: string | null;
  bookId: string | null;
}

export function isKancelariaRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return (
    path === '/mmartveli/kancelaria' ||
    path.endsWith('/mmartveli/kancelaria') ||
    hash === '#kancelaria' ||
    hash === '#mmartveli/kancelaria'
  );
}

export function isStudentAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return (
    path === '/mmartveli/moswavle' ||
    path.endsWith('/mmartveli/moswavle') ||
    hash === '#mmartveli/moswavle'
  );
}

export function isMmartveliRoute(): boolean {
  if (typeof window === 'undefined') return false;
  if (isKancelariaRoute() || isStudentAdminRoute()) return false;
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return path === '/mmartveli' || path.endsWith('/mmartveli') || window.location.hash.toLowerCase() === '#mmartveli';
}

export const routePaths = {
  home: (sectionId?: string) => (sectionId ? `/#${sectionId}` : '/'),
  admin: () => '/mmartveli',
  kancelaria: () => '/mmartveli/kancelaria',
  studentAdmin: () => '/mmartveli/moswavle',
  about: () => '/about',
  students: () => '/students',
  projects: (view?: 'list' | 'calendar') =>
    view === 'calendar' ? '/projects?view=calendar' : '/projects',
  project: (id: string) => `/projects/${encodeURIComponent(id)}`,
  library: () => '/library',
  book: (id: string) => `/library/book/${encodeURIComponent(id)}`,
  materials: () => '/materials',
  material: (id: string) => `/materials/${encodeURIComponent(id)}`,
  blog: () => '/blog',
  blogPost: (id: string) => `/blog/${encodeURIComponent(id)}`,
  gallery: () => '/gallery',
  galleryItem: (id: string) => `/gallery/${encodeURIComponent(id)}`,
  studentPortal: () => '/moswavle',
  privacy: () => '/privacypolicy',
  terms: () => '/termsofservice',
};

export function getPageViewPath(pageView: PageView, sectionId?: string): string {
  switch (pageView) {
    case 'about':
      return routePaths.about();
    case 'students':
      return routePaths.students();
    case 'projects':
      return routePaths.projects();
    case 'library':
      return routePaths.library();
    case 'materials':
      return routePaths.materials();
    case 'blog':
      return routePaths.blog();
    case 'gallery':
      return routePaths.gallery();
    case 'student':
      return routePaths.studentPortal();
    case 'privacy':
      return routePaths.privacy();
    case 'terms':
      return routePaths.terms();
    default:
      return routePaths.home(sectionId);
  }
}

function safeDecodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function parseCurrentRoute(): ParsedRoute {
  if (typeof window === 'undefined') {
    return {
      isAdmin: false,
      isKancelaria: false,
      isStudentAdmin: false,
      pageView: 'home',
      projectsView: 'list',
      postId: null,
      projectId: null,
      galleryId: null,
      materialId: null,
      bookId: null,
    };
  }

  const kancelaria = isKancelariaRoute();
  const studentAdmin = isStudentAdminRoute();
  const admin = isMmartveliRoute();
  const rawPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const segments = rawPath.split('/').filter(Boolean);
  const first = (segments[0] || '').toLowerCase();
  const second = segments[1] ? safeDecodeSegment(segments[1]) : null;
  const third = segments[2] ? safeDecodeSegment(segments[2]) : null;

  const params = new URLSearchParams(window.location.search);
  const queryPost = params.get('post');
  const queryProject = params.get('project');
  const queryGallery = params.get('gallery');
  const queryMaterial = params.get('material');
  const queryBook = params.get('book');
  const projectsView: 'list' | 'calendar' =
    params.get('view') === 'calendar' ? 'calendar' : 'list';

  const hash = window.location.hash.toLowerCase();

  let pageView: PageView = 'home';
  let postId: string | null = queryPost;
  let projectId: string | null = queryProject;
  let galleryId: string | null = queryGallery;
  let materialId: string | null = queryMaterial;
  let bookId: string | null = queryBook;

  if (!admin && !kancelaria && !studentAdmin) {
    if (first === 'about') {
      pageView = 'about';
    } else if (first === 'students' || first === 'moswavleebi') {
      pageView = 'students';
    } else if (first === 'projects') {
      pageView = 'projects';
      if (second) projectId = second;
    } else if (first === 'blog') {
      pageView = 'blog';
      if (second) postId = second;
    } else if (first === 'gallery') {
      pageView = 'gallery';
      if (second) galleryId = second;
    } else if (first === 'moswavle' || first === 'student') {
      pageView = 'student';
    } else if (first === 'privacypolicy' || first === 'privacy-policy' || first === 'privacy') {
      pageView = 'privacy';
    } else if (first === 'termsofservice' || first === 'terms-of-service' || first === 'terms') {
      pageView = 'terms';
    } else if (first === 'materials') {
      pageView = 'materials';
      if (second) materialId = second;
    } else if (first === 'library') {
      pageView = 'library';
      if (segments[1]?.toLowerCase() === 'book' && third) {
        bookId = third;
      } else if (segments[1]?.toLowerCase() === 'material' && third) {
        pageView = 'materials';
        materialId = third;
      } else if (second && second.toLowerCase() !== 'book' && second.toLowerCase() !== 'material') {
        bookId = second;
      }
    } else if (hash === '#about') {
      pageView = 'about';
    } else if (hash === '#students' || hash === '#moswavleebi') {
      pageView = 'students';
    } else if (hash === '#library') {
      pageView = 'library';
    } else if (hash === '#materials') {
      pageView = 'materials';
    } else if (hash === '#blog') {
      pageView = 'blog';
    } else if (hash === '#projects') {
      pageView = 'projects';
    } else if (hash === '#gallery') {
      pageView = 'gallery';
    } else if (hash === '#moswavle' || hash === '#student') {
      pageView = 'student';
    } else if (hash === '#privacypolicy' || hash === '#privacy') {
      pageView = 'privacy';
    } else if (hash === '#termsofservice' || hash === '#terms') {
      pageView = 'terms';
    }
  }

  return {
    isAdmin: admin,
    isKancelaria: kancelaria,
    isStudentAdmin: studentAdmin,
    pageView,
    projectsView,
    postId,
    projectId,
    galleryId,
    materialId,
    bookId,
  };
}
