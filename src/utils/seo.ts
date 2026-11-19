import { pickLocalized } from '../locales';
import { BlogPost, Language, SchoolEvent, SchoolSettings } from '../types';
import { stripHtml } from './richText';

const DEFAULT_SEO: Record<
  Language,
  { title: string; description: string; locale: string }
> = {
  ka: {
    title: 'ილია მართლის სკოლა | ქართული სახლი Vitoria-Gasteiz',
    description:
      'ვიტორია-გასტეიზის წმ. ილია მართლის საკვირაო სკოლა და ბიბლიოთეკა. ქართული ენა, ისტორია, გეოგრაფია, პროექტები და წიგნების დაჯავშნა ესპანეთში.',
    locale: 'ka_GE',
  },
  es: {
    title: 'Escuela Ilia Martali | Casa Georgiana Vitoria-Gasteiz',
    description:
      'Escuela dominical y biblioteca infantil georgiana en Vitoria-Gasteiz. Lengua georgiana, historia, geografía, proyectos culturales y reserva de libros.',
    locale: 'es_ES',
  },
  eu: {
    title: 'Ilia Martali Eskola | Georgiar Etxea Vitoria-Gasteiz',
    description:
      'Vitoria-Gasteizko georgiar igandeko eskola eta haur liburutegia. Georgiera, historia, geografia, proiektu kulturalak eta liburuen erreserba.',
    locale: 'eu_ES',
  },
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(url: string) {
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', url);
}

const PAGE_SUBTITLES: Record<
  'library' | 'blog' | 'projects',
  Record<Language, { title: string; description: string }>
> = {
  library: {
    ka: {
      title: 'ბიბლიოთეკა და ელ-მასალები',
      description: 'სკოლის ბიბლიოთეკის ქართული საბავშვო წიგნების სრული კატალოგი და ელექტრონული სასწავლო მასალები.',
    },
    es: {
      title: 'Biblioteca y Materiales Digitales',
      description: 'Catálogo completo de libros infantiles georgianos y materiales digitales escolares.',
    },
    eu: {
      title: 'Liburutegia eta Material Digitalak',
      description: 'Georgiar haur liburuen eta eskolako material digitalen katalogo osoa.',
    },
  },
  blog: {
    ka: {
      title: 'ბლოგი და სიახლეების არქივი',
      description: 'ვიტორია-გასტეიზის ილია მართლის საკვირაო სკოლის ყველა სტატია, ღონისძიება და სიახლე.',
    },
    es: {
      title: 'Blog y Archivo de Noticias',
      description: 'Todos los artículos, crónicas de eventos y noticias de la Escuela Ilia Martali en Vitoria-Gasteiz.',
    },
    eu: {
      title: 'Bloga eta Berrien Artxiboa',
      description: 'Vitoria-Gasteizko Ilia Martali eskolako artikulu eta berri guztiak.',
    },
  },
  projects: {
    ka: {
      title: 'სკოლის პროექტები და ღონისძიებები',
      description: 'ვიტორია-გასტეიზის ილია მართლის სკოლის დაგეგმილი ღონისძიებები და განხორციელებული პროექტები.',
    },
    es: {
      title: 'Proyectos y Eventos Escolares',
      description: 'Todos los eventos próximos y proyectos culturales realizados por la Escuela Ilia Martali.',
    },
    eu: {
      title: 'Eskolako Proiektuak eta Ekitaldiak',
      description: 'Ilia Martali eskolako datozen ekitaldi guztiak eta proiektu kulturalak.',
    },
  },
};

export function syncDocumentSeo(params: {
  lang: Language;
  settings: SchoolSettings;
  selectedPost: BlogPost | null;
  selectedProject?: SchoolEvent | null;
  adminOpen: boolean;
  events: SchoolEvent[];
  pageView?: 'home' | 'library' | 'blog' | 'projects';
}) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const {
    lang,
    settings,
    selectedPost,
    selectedProject = null,
    adminOpen,
    events,
    pageView = 'home',
  } = params;
  const defaults = DEFAULT_SEO[lang];

  const customDesc = pickLocalized(
    settings as unknown as Record<string, unknown>,
    'seoDescription',
    lang,
  ).trim();

  const baseUrl = `${window.location.origin}/`;
  const canonicalUrl = selectedPost
    ? `${window.location.origin}/?post=${encodeURIComponent(selectedPost.id)}`
    : selectedProject
      ? `${window.location.origin}/?project=${encodeURIComponent(selectedProject.id)}`
      : `${window.location.origin}${window.location.pathname === '/mmartveli' ? '/' : window.location.pathname}`;

  let pageTitle = defaults.title;
  let pageDesc = customDesc || defaults.description;
  let ogType = 'website';
  let ogImage = `${window.location.origin}/og-image.jpg`;

  if (selectedPost) {
    const postTitle = pickLocalized(
      selectedPost as unknown as Record<string, unknown>,
      'title',
      lang,
    );
    const postExcerpt = stripHtml(
      pickLocalized(selectedPost as unknown as Record<string, unknown>, 'excerpt', lang),
    );
    if (postTitle) {
      pageTitle = `${postTitle} | ${defaults.title.split('|')[0].trim()}`;
    }
    if (postExcerpt) {
      pageDesc = postExcerpt.slice(0, 160);
    }
    if (selectedPost.imageUrl) {
      ogImage = selectedPost.imageUrl.startsWith('http')
        ? selectedPost.imageUrl
        : `${window.location.origin}${selectedPost.imageUrl}`;
    }
    ogType = 'article';
  } else if (selectedProject) {
    const projectTitle = pickLocalized(
      selectedProject as unknown as Record<string, unknown>,
      'title',
      lang,
    );
    const projectDesc = stripHtml(
      pickLocalized(selectedProject as unknown as Record<string, unknown>, 'description', lang),
    );
    if (projectTitle) {
      pageTitle = `${projectTitle} | ${defaults.title.split('|')[0].trim()}`;
    }
    if (projectDesc) {
      pageDesc = projectDesc.slice(0, 160);
    }
    if (selectedProject.imageUrl) {
      ogImage = selectedProject.imageUrl.startsWith('http')
        ? selectedProject.imageUrl
        : `${window.location.origin}${selectedProject.imageUrl}`;
    }
    ogType = 'article';
  } else if (pageView === 'library' || pageView === 'blog' || pageView === 'projects') {
    const meta = PAGE_SUBTITLES[pageView][lang];
    pageTitle = `${meta.title} | ${defaults.title.split('|')[0].trim()}`;
    pageDesc = meta.description;
  }

  document.documentElement.lang = lang;
  document.title = pageTitle;

  upsertMeta('name', 'description', pageDesc);
  upsertMeta('name', 'robots', adminOpen ? 'noindex, nofollow' : 'index, follow');

  upsertMeta('property', 'og:type', ogType);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:title', pageTitle);
  upsertMeta('property', 'og:description', pageDesc);
  upsertMeta('property', 'og:image', ogImage);
  upsertMeta('property', 'og:locale', defaults.locale);

  upsertMeta('name', 'twitter:title', pageTitle);
  upsertMeta('name', 'twitter:description', pageDesc);
  upsertMeta('name', 'twitter:image', ogImage);

  upsertCanonical(canonicalUrl);

  // Sync Schema.org JSON-LD
  const sameAs = [settings.facebookUrl, settings.youtubeUrl].filter(
    (u): u is string => Boolean(u && u.trim()),
  );

  const upcomingEvents = events
    .filter((ev) => ev.eventType === 'upcoming')
    .slice(0, 4)
    .map((ev) => ({
      '@type': 'Event',
      name: pickLocalized(ev as unknown as Record<string, unknown>, 'title', lang),
      description: stripHtml(
        pickLocalized(ev as unknown as Record<string, unknown>, 'description', lang),
      ).slice(0, 240),
      location: {
        '@type': 'Place',
        name: ev.location || 'Vitoria-Gasteiz',
        address: settings.address || 'Cl. Reyes Católicos, 20, Vitoria-Gasteiz, 01013',
      },
      organizer: {
        '@type': 'EducationalOrganization',
        name: 'წმ. ილია მართლის სახელობის სამრევლო სკოლა',
      },
    }));

  const graph: Record<string, unknown>[] = [
    {
      '@type': 'EducationalOrganization',
      name: 'წმ. ილია მართლის სახელობის სამრევლო სკოლა',
      alternateName: ['ასოციაცია ქართული სახლი', 'Escuela Ilia Martali', 'Ilia Martali Eskola'],
      url: baseUrl,
      logo: `${window.location.origin}/pwa-512x512.png`,
      image: `${window.location.origin}/og-image.jpg`,
      description: pageDesc,
      email: settings.email || 'ilia.martali.skola@gmail.com',
      telephone: (settings.phone || '+34633116020').replace(/\s+/g, ''),
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Cl. Reyes Católicos, 20',
        addressLocality: 'Vitoria-Gasteiz',
        postalCode: '01013',
        addressRegion: 'Araba / Álava',
        addressCountry: 'ES',
      },
      openingHoursSpecification: [
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: 'Sunday',
          opens: '11:00',
          closes: '14:30',
        },
      ],
      knowsLanguage: ['ka', 'es', 'eu'],
      sameAs,
    },
    {
      '@type': 'WebSite',
      url: baseUrl,
      name: defaults.title,
      inLanguage: ['ka', 'es', 'eu'],
    },
    ...upcomingEvents,
  ];

  if (selectedPost) {
    graph.push({
      '@type': 'Article',
      headline: pickLocalized(selectedPost as unknown as Record<string, unknown>, 'title', lang),
      description: stripHtml(
        pickLocalized(selectedPost as unknown as Record<string, unknown>, 'excerpt', lang),
      ).slice(0, 260),
      author: {
        '@type': 'Person',
        name: selectedPost.author,
      },
      image: ogImage,
      mainEntityOfPage: canonicalUrl,
    });
  }

  let scriptEl = document.getElementById('school-jsonld') as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = 'school-jsonld';
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  });
}
