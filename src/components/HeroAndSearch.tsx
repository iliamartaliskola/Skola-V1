import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Calendar, FileText, MapPin, Search, X } from 'lucide-react';
import { IMAGES } from '../data/initialContent';
import { pickLocalized, TRANSLATIONS } from '../locales';
import {
  BlogPost,
  Book,
  ElectronicMaterial,
  Language,
  SchoolEvent,
  SchoolSettings,
} from '../types';
import { stripHtml } from '../utils/richText';
import { PWAInstallButton } from './PWAInstallButton';
import { RichTextContent } from './RichTextContent';

export interface SearchHit {
  id: string;
  categoryLabel: string;
  title: string;
  subtitle: string;
  kind: 'program' | 'event' | 'book' | 'material' | 'blog';
  itemRef?: Book | SchoolEvent | ElectronicMaterial | BlogPost;
}

interface HeroAndSearchProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  settings: SchoolSettings;
  books: Book[];
  events: SchoolEvent[];
  materials: ElectronicMaterial[];
  blogPosts: BlogPost[];
  onNavigate: (sectionId: string) => void;
  onSelectSearchHit: (hit: SearchHit) => void;
}

export const HeroAndSearch: React.FC<HeroAndSearchProps> = ({
  lang,
  onChangeLang,
  searchQuery,
  onSearchChange,
  settings,
  books,
  events,
  materials,
  blogPosts,
  onNavigate,
  onSelectSearchHit,
}) => {
  const t = TRANSLATIONS[lang];
  const [imgError, setImgError] = useState(false);

  const heroTitle =
    pickLocalized(settings as unknown as Record<string, unknown>, 'heroTitle', lang) || t.heroTitle;
  const heroSubtitle =
    pickLocalized(settings as unknown as Record<string, unknown>, 'heroSubtitle', lang) ||
    t.heroSubtitle;
  const scheduleLabel =
    pickLocalized(settings as unknown as Record<string, unknown>, 'schedule', lang) ||
    t.heroScheduleLabel;
  const addressShort = settings.address || t.heroLocationLabel;
  const phoneDisplay = settings.phone || '+34 633 11 60 20';

  const searchHits = useMemo<SearchHit[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];

    const hits: SearchHit[] = [];

    t.programPillars.forEach((pillar, idx) => {
      if (
        pillar.title.toLowerCase().includes(q) ||
        pillar.desc.toLowerCase().includes(q)
      ) {
        hits.push({
          id: `prog-${idx}`,
          categoryLabel: t.searchCategoryProgram,
          title: `${pillar.num} ${pillar.title}`,
          subtitle: pillar.age,
          kind: 'program',
        });
      }
    });

    events.forEach((ev) => {
      const title = pickLocalized(ev as unknown as Record<string, unknown>, 'title', lang);
      const desc = stripHtml(
        pickLocalized(ev as unknown as Record<string, unknown>, 'description', lang),
      );
      if (title.toLowerCase().includes(q) || desc.toLowerCase().includes(q)) {
        hits.push({
          id: ev.id,
          categoryLabel: t.searchCategoryEvent,
          title,
          subtitle: `${ev.dateLabel} · ${ev.location}`,
          kind: 'event',
          itemRef: ev,
        });
      }
    });

    books.forEach((book) => {
      const title = pickLocalized(book as unknown as Record<string, unknown>, 'title', lang);
      const desc = stripHtml(
        pickLocalized(book as unknown as Record<string, unknown>, 'description', lang),
      );
      if (
        title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        book.category.toLowerCase().includes(q) ||
        desc.toLowerCase().includes(q)
      ) {
        hits.push({
          id: book.id,
          categoryLabel: t.searchCategoryBook,
          title,
          subtitle: `${book.author} · ${book.ageGroup}`,
          kind: 'book',
          itemRef: book,
        });
      }
    });

    materials.forEach((mat) => {
      const title = pickLocalized(mat as unknown as Record<string, unknown>, 'title', lang);
      const desc = stripHtml(
        pickLocalized(mat as unknown as Record<string, unknown>, 'description', lang),
      );
      if (title.toLowerCase().includes(q) || desc.toLowerCase().includes(q)) {
        hits.push({
          id: mat.id,
          categoryLabel: t.searchCategoryMaterial,
          title,
          subtitle: `${mat.format} · ${mat.ageGroup}`,
          kind: 'material',
          itemRef: mat,
        });
      }
    });

    blogPosts.forEach((post) => {
      const title = pickLocalized(post as unknown as Record<string, unknown>, 'title', lang);
      const excerpt = stripHtml(
        pickLocalized(post as unknown as Record<string, unknown>, 'excerpt', lang),
      );
      if (title.toLowerCase().includes(q) || excerpt.toLowerCase().includes(q)) {
        hits.push({
          id: post.id,
          categoryLabel: t.searchCategoryBlog,
          title,
          subtitle: `${post.publishedDate} · ${post.author}`,
          kind: 'blog',
          itemRef: post,
        });
      }
    });

    return hits.slice(0, 10);
  }, [searchQuery, lang, t, events, books, materials, blogPosts]);

  return (
    <section id="top" className="pt-8 pb-12 sm:pt-12 sm:pb-16 border-b border-[#E5DDD0]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Operational Utility Ribbon: Schedule + Address + Trilingual Switcher (No public admin button) */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-[#E5DDD0]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#8B1E24]" />
              <span>{scheduleLabel}</span>
            </span>
            <span aria-hidden="true" className="text-[#D6CEBE]">·</span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#C58B17]" />
              <span>{addressShort}</span>
            </span>
          </div>

          <div
            role="group"
            aria-label="Language Switcher"
            className="inline-flex items-center p-1 bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg"
          >
            {(['ka', 'es', 'eu'] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLang(code)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  lang === code
                    ? 'bg-white text-[#8B1E24] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {code === 'ka' ? 'ქარ' : code === 'es' ? 'ES' : 'EU'}
              </button>
            ))}
          </div>
        </div>

        {/* Split Editorial Hero */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white overflow-hidden border-2 border-[#C58B17]/70 shadow-sm shrink-0 flex items-center justify-center">
                <img
                  src={IMAGES.schoolCrest}
                  alt="წმ. ილია მართლის სახელობის სამრევლო სკოლის გერბი"
                  className="w-full h-full object-cover scale-[1.03]"
                  referrerPolicy="no-referrer"
                />
              </div>
              <p className="text-xs sm:text-sm font-medium text-[#8B1E24] leading-snug">
                {t.heroAttribution}
              </p>
            </div>

            <h1 className="font-display text-[clamp(2rem,3.7vw,3.25rem)] font-semibold leading-[1.15] tracking-tight text-[#1C1917] text-balance mb-5">
              {heroTitle}
            </h1>

            <div className="text-base sm:text-lg text-[#57534E] leading-relaxed max-w-xl mb-8">
              <RichTextContent content={heroSubtitle} />
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => onNavigate('registration-contact')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{settings.registrationOpen ? t.ctaEnroll : t.ctaContactShort}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('library-materials')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-medium text-[#1C1917] bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-4 h-4 text-[#8B1E24]" />
                <span>{t.heroSecondaryBtn}</span>
              </button>

              <PWAInstallButton lang={lang} variant="default" />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-[#E5DDD0] bg-[#F3EDE2]">
              {!imgError ? (
                <img
                  src={IMAGES.heroClassroom}
                  alt={heroTitle}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full lg:h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F3EDE2] to-[#E5DDD0]">
                  <BookOpen className="w-10 h-10 text-[#8B1E24] mb-3" />
                  <p className="font-display text-lg font-medium text-[#1C1917]">{t.brandShort}</p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-5 sm:p-6">
                <p className="text-xs sm:text-sm text-white/95 font-medium">
                  {addressShort} · {phoneDisplay}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Global Activity, Library & School Info Search Bar */}
        <div className="mt-10 relative">
          <div className="bg-white border border-[#E5DDD0] rounded-xl p-2 flex items-center gap-3 shadow-sm focus-within:border-[#8B1E24]">
            <Search className="w-5 h-5 text-[#8B1E24] ml-3 shrink-0" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
              className="w-full py-2.5 text-sm sm:text-base bg-transparent text-[#1C1917] placeholder:text-[#78716C] focus:outline-none"
            />
            {searchQuery.trim().length > 0 && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-[#F3EDE2] rounded-md cursor-pointer shrink-0 mr-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t.searchClear}</span>
              </button>
            )}
          </div>

          {searchQuery.trim().length >= 2 && (
            <div className="mt-2 bg-white border border-[#E5DDD0] rounded-xl shadow-md overflow-hidden">
              <div className="px-4 py-2.5 bg-[#F3EDE2]/70 border-b border-[#E5DDD0] text-xs font-medium text-[#57534E] flex items-center justify-between">
                <span>
                  {t.searchResultsCount} <strong className="tabular-nums text-[#1C1917]">{searchHits.length}</strong>
                </span>
              </div>
              {searchHits.length === 0 ? (
                <div className="p-6 text-sm text-[#57534E] text-center">{t.searchNoResults}</div>
              ) : (
                <ul className="divide-y divide-[#E5DDD0] max-h-80 overflow-y-auto">
                  {searchHits.map((hit) => (
                    <li key={hit.id}>
                      <button
                        type="button"
                        onClick={() => onSelectSearchHit(hit)}
                        className="w-full text-left px-4 py-3 hover:bg-[#FBF9F5] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#8B1E24] mb-0.5">{hit.categoryLabel}</p>
                          <p className="text-sm font-semibold text-[#1C1917] truncate">{hit.title}</p>
                          <p className="text-xs text-[#57534E] truncate">{hit.subtitle}</p>
                        </div>
                        <FileText className="w-4 h-4 text-[#C58B17] shrink-0" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
