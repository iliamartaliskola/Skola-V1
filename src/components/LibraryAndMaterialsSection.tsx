import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Headphones,
  Share2,
  Video,
} from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { Book, ElectronicMaterial, Language } from '../types';
import { stripHtml } from '../utils/richText';
import { routePaths } from '../utils/routing';
import { RichTextContent } from './RichTextContent';

interface LibraryAndMaterialsSectionProps {
  lang: Language;
  books: Book[];
  materials: ElectronicMaterial[];
  searchQuery: string;
  activeTab: 'books' | 'materials';
  onTabChange: (tab: 'books' | 'materials') => void;
  onReserveBook: (book: Book) => void;
  onSelectBook: (book: Book) => void;
  onSelectMaterial: (material: ElectronicMaterial) => void;
  onShareMaterial: (material: ElectronicMaterial) => void;
  onOpenFullLibrary: () => void;
  onOpenFullMaterials: () => void;
}

export const LibraryAndMaterialsSection: React.FC<LibraryAndMaterialsSectionProps> = ({
  lang,
  books,
  materials,
  searchQuery,
  activeTab,
  onTabChange,
  onReserveBook,
  onSelectBook,
  onSelectMaterial,
  onShareMaterial,
  onOpenFullLibrary,
  onOpenFullMaterials,
}) => {
  const t = TRANSLATIONS[lang];
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available'>('all');
  const [subjectFilter, setSubjectFilter] = useState<'all' | ElectronicMaterial['subject']>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const isSearching = searchQuery.trim().length >= 2;

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((b) => {
      if (availabilityFilter === 'available' && b.availableCopies <= 0) return false;
      if (q.length >= 2) {
        const title = pickLocalized(b as unknown as Record<string, unknown>, 'title', lang).toLowerCase();
        const desc = stripHtml(
          pickLocalized(b as unknown as Record<string, unknown>, 'description', lang),
        ).toLowerCase();
        return (
          title.includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          desc.includes(q)
        );
      }
      return true;
    });
  }, [books, availabilityFilter, searchQuery, lang]);

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return materials.filter((m) => {
      if (subjectFilter !== 'all' && m.subject !== subjectFilter) return false;
      if (q.length >= 2) {
        const title = pickLocalized(m as unknown as Record<string, unknown>, 'title', lang).toLowerCase();
        const desc = stripHtml(
          pickLocalized(m as unknown as Record<string, unknown>, 'description', lang),
        ).toLowerCase();
        return title.includes(q) || desc.includes(q);
      }
      return true;
    });
  }, [materials, subjectFilter, searchQuery, lang]);

  const getSubjectLabel = (sub: ElectronicMaterial['subject']) => {
    if (sub === 'language') return t.subjectLanguage;
    if (sub === 'history') return t.subjectHistory;
    if (sub === 'geography') return t.subjectGeography;
    return t.subjectCulture;
  };

  const getFormatIcon = (fmt: ElectronicMaterial['format']) => {
    if (fmt === 'Video') return <Video className="w-4 h-4 text-[#8B1E24]" />;
    if (fmt === 'Audio') return <Headphones className="w-4 h-4 text-[#8B1E24]" />;
    return <FileText className="w-4 h-4 text-[#8B1E24]" />;
  };

  const handleLinkClick = (e: React.MouseEvent, fn: () => void) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    fn();
  };

  return (
    <section id="library-materials" className="py-14 sm:py-20 border-b border-[#E5DDD0]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-2">
              {t.libraryKicker}
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1917] text-balance">
              {t.libraryTitle}
            </h2>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-2.5 self-start md:self-auto shrink-0">
            <div
              role="tablist"
              aria-label={t.libraryTitle}
              className="inline-flex items-center gap-1 p-1 bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'books'}
                onClick={() => onTabChange('books')}
                className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'books'
                    ? 'bg-white text-[#8B1E24] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {t.tabBooks}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'materials'}
                onClick={() => onTabChange('materials')}
                className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'materials'
                    ? 'bg-white text-[#8B1E24] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {t.tabMaterials}
              </button>
            </div>

            {activeTab === 'books' ? (
              <a
                href={routePaths.library()}
                onClick={(e) => handleLinkClick(e, onOpenFullLibrary)}
                className="hidden lg:inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-[#8B1E24] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors whitespace-nowrap"
              >
                <span className="tabular-nums">
                  {t.openFullLibraryBtn} ({books.length})
                </span>
                <ArrowRight className="w-4 h-4" />
              </a>
            ) : (
              <a
                href={routePaths.materials()}
                onClick={(e) => handleLinkClick(e, onOpenFullMaterials)}
                className="hidden lg:inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-[#8B1E24] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors whitespace-nowrap"
              >
                <span className="tabular-nums">
                  {t.openFullMaterialsBtn} ({materials.length})
                </span>
                <ArrowRight className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>

        {activeTab === 'books' ? (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-[#E5DDD0]">
              <div className="inline-flex items-center gap-1 p-1 bg-[#F3EDE2] rounded-lg">
                <button
                  type="button"
                  onClick={() => setAvailabilityFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    availabilityFilter === 'all'
                      ? 'bg-white text-[#1C1917] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {t.libraryFilterAll}
                </button>
                <button
                  type="button"
                  onClick={() => setAvailabilityFilter('available')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    availabilityFilter === 'available'
                      ? 'bg-white text-[#1C1917] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {t.libraryFilterAvailable}
                </button>
              </div>
              <p className="text-xs text-[#57534E] tabular-nums">
                {filteredBooks.length} {t.tabBooks}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {(isSearching ? filteredBooks : filteredBooks.slice(0, 6)).map((book) => {
                const title = pickLocalized(book as unknown as Record<string, unknown>, 'title', lang);
                const desc = pickLocalized(book as unknown as Record<string, unknown>, 'description', lang);
                const isAvailable = book.availableCopies > 0 && book.status === 'available';
                const isImgBroken = !book.imageUrl || failedImages[book.id];
                const bookHref = routePaths.book(book.id);

                return (
                  <article
                    key={book.id}
                    className="bg-white border border-[#E5DDD0] rounded-xl overflow-hidden flex flex-col"
                  >
                    <a
                      href={bookHref}
                      onClick={(e) => handleLinkClick(e, () => onSelectBook(book))}
                      className="aspect-[4/3] bg-[#F3EDE2] overflow-hidden block"
                    >
                      {!isImgBroken ? (
                        <img
                          src={book.imageUrl}
                          alt={title}
                          referrerPolicy="no-referrer"
                          onError={() => setFailedImages((prev) => ({ ...prev, [book.id]: true }))}
                          className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#F3EDE2] to-[#E5DDD0]">
                          <BookOpen className="w-9 h-9 text-[#8B1E24] mb-2" />
                          <span className="font-display text-sm font-medium text-[#1C1917]">{title}</span>
                        </div>
                      )}
                    </a>

                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-2">
                        <span>{book.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{book.ageGroup}</span>
                      </div>

                      <h3 className="font-display text-lg font-semibold text-[#1C1917] mb-1">
                        <a
                          href={bookHref}
                          onClick={(e) => handleLinkClick(e, () => onSelectBook(book))}
                          className="hover:text-[#8B1E24] transition-colors"
                        >
                          {title}
                        </a>
                      </h3>
                      <p className="text-xs font-medium text-[#8B1E24] mb-3">{book.author}</p>
                      <RichTextContent
                        content={desc}
                        className="text-sm text-[#57534E] leading-relaxed mb-5 flex-1 line-clamp-3"
                      />

                      <div className="pt-4 border-t border-[#E5DDD0] flex items-center justify-between gap-3">
                        <div className="text-xs">
                          <div className="inline-flex items-center gap-1.5 font-medium text-[#1C1917]">
                            {isAvailable ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 text-[#C58B17]" />
                            )}
                            <span>{isAvailable ? t.statusAvailable : t.statusBorrowed}</span>
                          </div>
                          <div className="text-[#57534E] tabular-nums mt-0.5">
                            {t.copiesLabel} {book.availableCopies}/{book.totalCopies}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onReserveBook(book)}
                          className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {isAvailable ? t.reserveBookBtn : t.reserveUnavailableBtn}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="mt-8 flex justify-center lg:hidden">
              <a
                href={routePaths.library()}
                onClick={(e) => handleLinkClick(e, onOpenFullLibrary)}
                className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-semibold text-[#8B1E24] bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] rounded-xl transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span className="tabular-nums">
                  {t.openFullLibraryBtn} ({books.length})
                </span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg mb-6 w-fit">
              {(
                [
                  { key: 'all', label: t.subjectAll },
                  { key: 'language', label: t.subjectLanguage },
                  { key: 'history', label: t.subjectHistory },
                  { key: 'geography', label: t.subjectGeography },
                  { key: 'culture', label: t.subjectCulture },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSubjectFilter(tab.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    subjectFilter === tab.key
                      ? 'bg-white text-[#8B1E24] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {(isSearching ? filteredMaterials : filteredMaterials.slice(0, 4)).map((mat) => {
                const title = pickLocalized(mat as unknown as Record<string, unknown>, 'title', lang);
                const desc = pickLocalized(mat as unknown as Record<string, unknown>, 'description', lang);
                const matHref = routePaths.material(mat.id);

                return (
                  <article
                    key={mat.id}
                    className="bg-white border border-[#E5DDD0] rounded-xl p-6 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#57534E] mb-2">
                        {getFormatIcon(mat.format)}
                        <span className="font-semibold text-[#8B1E24]">{mat.format}</span>
                        <span aria-hidden="true">·</span>
                        <span>{getSubjectLabel(mat.subject)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{mat.ageGroup}</span>
                      </div>

                      <h3 className="font-display text-lg font-semibold text-[#1C1917] mb-2">
                        <a
                          href={matHref}
                          onClick={(e) => handleLinkClick(e, () => onSelectMaterial(mat))}
                          className="hover:text-[#8B1E24] transition-colors"
                        >
                          {title}
                        </a>
                      </h3>
                      <RichTextContent
                        content={desc}
                        className="text-sm text-[#57534E] leading-relaxed line-clamp-3"
                      />
                    </div>

                    <div className="pt-4 border-t border-[#E5DDD0] flex items-center justify-between gap-3">
                      <a
                        href={matHref}
                        onClick={(e) => handleLinkClick(e, () => onSelectMaterial(mat))}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B1E24] hover:underline underline-offset-4 whitespace-nowrap"
                      >
                        <span>{t.openMaterialBtn}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>

                      <button
                        type="button"
                        onClick={() => onShareMaterial(mat)}
                        aria-label={`${t.shareArticleBtn}: ${title}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#8B1E24] bg-[#F3EDE2] hover:bg-[#EAE1D2] rounded-lg transition-colors cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{t.shareArticleBtn}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="mt-8 flex justify-center lg:hidden">
              <a
                href={routePaths.materials()}
                onClick={(e) => handleLinkClick(e, onOpenFullMaterials)}
                className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-semibold text-[#8B1E24] bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] rounded-xl transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span className="tabular-nums">
                  {t.openFullMaterialsBtn} ({materials.length})
                </span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
