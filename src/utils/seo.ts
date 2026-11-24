import { pickLocalized } from '../locales';
import {
  BlogPost,
  Book,
  ElectronicMaterial,
  GalleryItem,
  Language,
  SchoolEvent,
  SchoolSettings,
} from '../types';
import { stripHtml } from './richText';
import { PageView, routePaths } from './routing';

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
  Exclude<PageView, 'home'>,
  Record<Language, { title: string; description: string }>
> = {
  about: {
    ka: {
      title: 'ჩვენს შესახებ — ისტორია, წესები და დოკუმენტები',
      description:
        'ვიტორია-გასტეიზის წმ. ილია მართლის სამრევლო სკოლის დაარსების ისტორია, შინაგანაწესი, მიღების პირობები და საჯარო დოკუმენტები.',
    },
    es: {
      title: 'Sobre Nosotros — Historia, Reglamento y Documentos',
      description:
        'Historia de la fundación de la Escuela Parroquial San Ilia Martali en Vitoria-Gasteiz, reglamento interno, admisión y documentos públicos.',
    },
    eu: {
      title: 'Guri Buruz — Historia, Araudia eta Dokumentuak',
      description:
        'Vitoria-Gasteizko San Ilia Martali Parrokiako Eskolaren sorrera-historia, barne araudia, onarpen baldintzak eta dokumentu publikoak.',
    },
  },
  students: {
    ka: {
      title: 'ჩვენი მოსწავლეები — სამრევლო სკოლის მოსწავლეთა გალერეა',
      description:
        'ვიტორია-გასტეიზის წმ. ილია მართლის სახელობის სამრევლო სკოლის ჩარიცხული მოსწავლეები.',
    },
    es: {
      title: 'Nuestros Alumnos — Galería Escolar',
      description:
        'Galería de alumnos de la Escuela Parroquial San Ilia Martali en Vitoria-Gasteiz.',
    },
    eu: {
      title: 'Gure Ikasleak — Eskolako Galeria',
      description:
        'Vitoria-Gasteizko San Ilia Martali Parrokiako Eskolako ikasleen galeria.',
    },
  },
  library: {
    ka: {
      title: 'ბიბლიოთეკა და წიგნების კატალოგი',
      description: 'სკოლის ბიბლიოთეკის ქართული საბავშვო წიგნების სრული კატალოგი და ონლაინ დაჯავშნა.',
    },
    es: {
      title: 'Biblioteca Escolar y Catálogo de Libros',
      description: 'Catálogo completo de libros infantiles georgianos y reservas de biblioteca.',
    },
    eu: {
      title: 'Eskolako Liburutegia eta Liburu Katalogoa',
      description: 'Georgiar haur liburuen katalogo osoa eta lineako erreserba.',
    },
  },
  materials: {
    ka: {
      title: 'ელექტრონული სასწავლო მასალები',
      description: 'ქართული ენის, ისტორიის, გეოგრაფიისა და კულტურის ელექტრონული რესურსები და ვიდეო გაკვეთილები.',
    },
    es: {
      title: 'Materiales Educativos Digitales',
      description: 'Recursos digitales, fichas PDF, audio y vídeos educativos de lengua, historia y cultura georgiana.',
    },
    eu: {
      title: 'Hezkuntza Material Digitalak',
      description: 'Georgiera, historia, geografia eta kulturako baliabide digitalak eta ikasmaterialak.',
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
  gallery: {
    ka: {
      title: 'სკოლის ფოტოგალერეა',
      description: 'ვიტორია-გასტეიზის ილია მართლის საკვირაო სკოლის ფოტოალბომები და ღონისძიებების კადრები.',
    },
    es: {
      title: 'Galería Fotográfica Escolar',
      description: 'Álbumes fotográficos de eventos, clases y celebraciones de la Escuela Ilia Martali.',
    },
    eu: {
      title: 'Eskolako Argazki Galeria',
      description: 'Ilia Martali eskolako ekitaldien eta klaseen argazki albumak.',
    },
  },
  student: {
    ka: {
      title: 'მოსწავლის პორტალი',
      description: 'წმ. ილია მართლის სკოლის მოსწავლეთა სასწავლო სივრცე, დავალებები და პრეზენტაციები.',
    },
    es: {
      title: 'Portal del Alumno',
      description: 'Espacio de estudio, tareas y presentaciones para alumnos de la Escuela Ilia Martali.',
    },
    eu: {
      title: 'Ikaslearen Ataria',
      description: 'Ilia Martali eskolako ikasleen ikasketa-gunea, zereginak eta aurkezpenak.',
    },
  },
  privacy: {
    ka: {
      title: 'კონფიდენციალურობის პოლიტიკა',
      description:
        'წმ. ილია მართლის სახელობის სამრევლო სკოლის ვებ-პლატფორმის პერსონალური მონაცემების დაცვის პოლიტიკა.',
    },
    es: {
      title: 'Política de Privacidad',
      description:
        'Política de privacidad y tratamiento de datos de la Escuela Parroquial San Ilia Martali.',
    },
    eu: {
      title: 'Pribatutasun Politika',
      description:
        'San Ilia Martali Parrokiako Eskolako webgunearen pribatutasun eta datu babeseko politika.',
    },
  },
  terms: {
    ka: {
      title: 'მომსახურების პირობები',
      description:
        'წმ. ილია მართლის სახელობის სამრევლო სკოლის ვებსაიტით, ბიბლიოთეკითა და პორტალით სარგებლობის წესები.',
    },
    es: {
      title: 'Términos de Servicio',
      description:
        'Condiciones de uso del sitio web, biblioteca y portal escolar de la Escuela San Ilia Martali.',
    },
    eu: {
      title: 'Zerbitzu Baldintzak',
      description:
        'San Ilia Martali Eskolako webgunea, liburutegia eta ataria erabiltzeko baldintzak.',
    },
  },
};

function resolveAbsoluteImageUrl(rawUrl: string | undefined, origin: string): string {
  if (!rawUrl || !rawUrl.trim()) return `${origin}/og-image.jpg`;
  return rawUrl.startsWith('http') ? rawUrl : `${origin}${rawUrl}`;
}

export function syncDocumentSeo(params: {
  lang: Language;
  settings: SchoolSettings;
  selectedPost: BlogPost | null;
  selectedProject?: SchoolEvent | null;
  selectedGallery?: GalleryItem | null;
  selectedMaterial?: ElectronicMaterial | null;
  selectedBook?: Book | null;
  adminOpen: boolean;
  events: SchoolEvent[];
  pageView?: PageView;
}) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const {
    lang,
    settings,
    selectedPost,
    selectedProject = null,
    selectedGallery = null,
    selectedMaterial = null,
    selectedBook = null,
    adminOpen,
    events,
    pageView = 'home',
  } = params;

  const defaults = DEFAULT_SEO[lang];
  const brandName = defaults.title.split('|')[0].trim();
  const origin = window.location.origin;
  const baseUrl = `${origin}/`;

  const customDesc = pickLocalized(
    settings as unknown as Record<string, unknown>,
    'seoDescription',
    lang,
  ).trim();

  let canonicalUrl = `${origin}${
    pageView === 'home'
      ? '/'
      : pageView === 'about'
        ? routePaths.about()
        : pageView === 'students'
          ? routePaths.students()
          : pageView === 'library'
            ? routePaths.library()
            : pageView === 'materials'
              ? routePaths.materials()
              : pageView === 'projects'
                ? routePaths.projects()
                : pageView === 'blog'
                  ? routePaths.blog()
                  : pageView === 'student'
                    ? routePaths.studentPortal()
                    : pageView === 'privacy'
                      ? routePaths.privacy()
                      : pageView === 'terms'
                        ? routePaths.terms()
                        : routePaths.gallery()
  }`;

  if (selectedPost) {
    canonicalUrl = `${origin}${routePaths.blogPost(selectedPost.id)}`;
  } else if (selectedProject) {
    canonicalUrl = `${origin}${routePaths.project(selectedProject.id)}`;
  } else if (selectedGallery) {
    canonicalUrl = `${origin}${routePaths.galleryItem(selectedGallery.id)}`;
  } else if (selectedMaterial) {
    canonicalUrl = `${origin}${routePaths.material(selectedMaterial.id)}`;
  } else if (selectedBook) {
    canonicalUrl = `${origin}${routePaths.book(selectedBook.id)}`;
  }

  let pageTitle = defaults.title;
  let pageDesc = customDesc || defaults.description;
  let ogType = 'website';
  let ogImage = `${origin}/og-image.jpg`;

  const breadcrumbItems: Array<{ name: string; item: string }> = [
    { name: brandName, item: baseUrl },
  ];

  if (selectedPost) {
    const postTitle = pickLocalized(selectedPost as unknown as Record<string, unknown>, 'title', lang);
    const postExcerpt = stripHtml(
      pickLocalized(selectedPost as unknown as Record<string, unknown>, 'excerpt', lang),
    );
    if (postTitle) {
      pageTitle = `${postTitle} | ${brandName}`;
    }
    if (postExcerpt) {
      pageDesc = postExcerpt.slice(0, 160);
    }
    ogImage = resolveAbsoluteImageUrl(selectedPost.imageUrl, origin);
    ogType = 'article';
    breadcrumbItems.push({
      name: PAGE_SUBTITLES.blog[lang].title,
      item: `${origin}${routePaths.blog()}`,
    });
    breadcrumbItems.push({ name: postTitle || selectedPost.id, item: canonicalUrl });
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
      pageTitle = `${projectTitle} | ${brandName}`;
    }
    if (projectDesc) {
      pageDesc = projectDesc.slice(0, 160);
    }
    ogImage = resolveAbsoluteImageUrl(selectedProject.imageUrl, origin);
    ogType = 'article';
    breadcrumbItems.push({
      name: PAGE_SUBTITLES.projects[lang].title,
      item: `${origin}${routePaths.projects()}`,
    });
    breadcrumbItems.push({ name: projectTitle || selectedProject.id, item: canonicalUrl });
  } else if (selectedMaterial) {
    const matTitle = pickLocalized(
      selectedMaterial as unknown as Record<string, unknown>,
      'title',
      lang,
    );
    const matDesc = stripHtml(
      pickLocalized(selectedMaterial as unknown as Record<string, unknown>, 'description', lang),
    );
    if (matTitle) {
      pageTitle = `${matTitle} | ${brandName}`;
    }
    if (matDesc) {
      pageDesc = matDesc.slice(0, 160);
    }
    ogType = 'article';
    breadcrumbItems.push({
      name: PAGE_SUBTITLES.materials[lang].title,
      item: `${origin}${routePaths.materials()}`,
    });
    breadcrumbItems.push({ name: matTitle || selectedMaterial.id, item: canonicalUrl });
  } else if (selectedBook) {
    const bookTitle = pickLocalized(selectedBook as unknown as Record<string, unknown>, 'title', lang);
    const bookDesc = stripHtml(
      pickLocalized(selectedBook as unknown as Record<string, unknown>, 'description', lang),
    );
    if (bookTitle) {
      pageTitle = `${bookTitle} | ${brandName}`;
    }
    if (bookDesc) {
      pageDesc = bookDesc.slice(0, 160);
    }
    ogImage = resolveAbsoluteImageUrl(selectedBook.imageUrl, origin);
    ogType = 'book';
    breadcrumbItems.push({
      name: PAGE_SUBTITLES.library[lang].title,
      item: `${origin}${routePaths.library()}`,
    });
    breadcrumbItems.push({ name: bookTitle || selectedBook.id, item: canonicalUrl });
  } else if (selectedGallery) {
    const galleryTitle = pickLocalized(
      selectedGallery as unknown as Record<string, unknown>,
      'title',
      lang,
    );
    if (galleryTitle) {
      pageTitle = `${galleryTitle} | ${brandName}`;
    }
    const coverImg =
      (Array.isArray(selectedGallery.images) && selectedGallery.images[0]) ||
      selectedGallery.imageUrl;
    ogImage = resolveAbsoluteImageUrl(coverImg, origin);
    breadcrumbItems.push({
      name: PAGE_SUBTITLES.gallery[lang].title,
      item: `${origin}${routePaths.gallery()}`,
    });
    breadcrumbItems.push({ name: galleryTitle || selectedGallery.id, item: canonicalUrl });
  } else if (pageView !== 'home') {
    const meta = PAGE_SUBTITLES[pageView][lang];
    pageTitle = `${meta.title} | ${brandName}`;
    pageDesc = meta.description;
    breadcrumbItems.push({ name: meta.title, item: canonicalUrl });
  }

  document.documentElement.lang = lang;
  document.title = pageTitle;

  upsertMeta('name', 'description', pageDesc);
  upsertMeta('name', 'robots', adminOpen || pageView === 'student' ? 'noindex, nofollow' : 'index, follow');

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
      url: `${origin}${routePaths.project(ev.id)}`,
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
      logo: `${origin}/pwa-512x512.png`,
      image: `${origin}/og-image.jpg`,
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
    {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems.map((entry, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: entry.name,
        item: entry.item,
      })),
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
      url: canonicalUrl,
      mainEntityOfPage: canonicalUrl,
    });
  } else if (selectedProject) {
    graph.push({
      '@type': 'Event',
      name: pickLocalized(selectedProject as unknown as Record<string, unknown>, 'title', lang),
      description: stripHtml(
        pickLocalized(selectedProject as unknown as Record<string, unknown>, 'description', lang),
      ).slice(0, 260),
      image: ogImage,
      url: canonicalUrl,
      location: {
        '@type': 'Place',
        name: selectedProject.location || 'Vitoria-Gasteiz',
        address: settings.address || 'Cl. Reyes Católicos, 20, Vitoria-Gasteiz, 01013',
      },
      organizer: {
        '@type': 'EducationalOrganization',
        name: 'წმ. ილია მართლის სახელობის სამრევლო სკოლა',
      },
    });
  } else if (selectedMaterial) {
    graph.push({
      '@type': 'LearningResource',
      name: pickLocalized(selectedMaterial as unknown as Record<string, unknown>, 'title', lang),
      description: stripHtml(
        pickLocalized(selectedMaterial as unknown as Record<string, unknown>, 'description', lang),
      ).slice(0, 260),
      learningResourceType: selectedMaterial.format,
      url: canonicalUrl,
      sameAs: selectedMaterial.resourceUrl,
      inLanguage: lang,
    });
  } else if (selectedBook) {
    graph.push({
      '@type': 'Book',
      name: pickLocalized(selectedBook as unknown as Record<string, unknown>, 'title', lang),
      author: {
        '@type': 'Person',
        name: selectedBook.author,
      },
      description: stripHtml(
        pickLocalized(selectedBook as unknown as Record<string, unknown>, 'description', lang),
      ).slice(0, 260),
      image: ogImage,
      url: canonicalUrl,
      inLanguage: 'ka',
    });
  } else if (selectedGallery) {
    graph.push({
      '@type': 'ImageGallery',
      name: pickLocalized(selectedGallery as unknown as Record<string, unknown>, 'title', lang),
      url: canonicalUrl,
      image: ogImage,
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
