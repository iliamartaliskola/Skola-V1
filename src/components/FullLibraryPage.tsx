import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Headphones,
  Search,
  Share2,
  Video,
  X,
} from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { Book, ElectronicMaterial, Language } from '../types';
import { stripHtml } from '../utils/richText';
import { routePaths } from '../utils/routing';
import { RichTextContent } from './RichTextContent';

interface FullLibraryPageProps {
  lang: Language;
  books: Book[];
  materials: ElectronicMaterial[];
  activeTab: 'books' | 'materials';
  onTabChange: (tab: 'books' | 'materials') => void;
  onReserveBook: (book: Book) => void;
  onSelectBook: (book: Book) => void;
  onShareBook: (book: Book) => void;
  onSelectMaterial: (material: ElectronicMaterial) => void;
  onShareMaterial: (material: ElectronicMaterial) => void;
  onBackHome: () => void;
}

export const FullLibraryPage: React.FC<FullLibraryPageProps> = ({
  lang,
  books,
  materials,
  activeTab,
  onTabChange,
  onReserveBook,
  onSelectBook,
  onShareBook,
  onSelectMaterial,
  onShareMaterial,
  onBackHome,
}) => {
  const t = TRANSLATIONS[lang];
  const [localQuery, setLocalQuery] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<'all' | ElectronicMaterial['subject']>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const bookCategories = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.category?.trim()) set.add(b.category.trim());
    });
    return Array.from(set);
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    return books.filter((b) => {
      if (availabilityFilter === 'available' && b.availableCopies <= 0) return false;
      if (categoryFilter !== 'all' && b.category.trim() !== categoryFilter) return false;
      if (q.length >= 2) {
        const title = pickLocalized(b as unknown as Record<string, unknown>, 'title', lang).toLowerCase();
        const desc = stripHtml(
          pickLocalized(b as unknown as Record<string, unknown>, 'description', lang),
        ).toLowerCase();
        return (
          title.includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          b.ageGroup.toLowerCase().includes(q) ||
          desc.includes(q)
        );
      }
      return true;
    });
  }, [books, availabilityFilter, categoryFilter, localQuery, lang]);

  const filteredMaterials = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    return materials.filter((m) => {
      if (subjectFilter !== 'all' && m.subject !== subjectFilter) return false;
      if (q.length >= 2) {
        const title = pickLocalized(m as unknown as Record<string, unknown>, 'title', lang).toLowerCase();
        const desc = stripHtml(
          pickLocalized(m as unknown as Record<string, unknown>, 'description', lang),
        ).toLowerCase();
        return title.includes(q) || desc.includes(q) || m.format.toLowerCase().includes(q);
      }
      return true;
    });
  }, [materials, subjectFilter, localQuery, lang]);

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
    <div className="flex-1 bg-[#FBF9F5]">
      {/* Page Hero / Filter Banner */}
      <div className="bg-[#F4EFE6]/70 border-b border-[#E5DDD0] py-8 sm:py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, onBackHome)}
            className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors mb-6"
          >
            <ArrowLeft className="w-4 h-4 text-[#8B1E24]" />
            <span>{t.backToHomeBtn}</span>
          </a>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-2">
                {t.libraryKicker}
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1917] text-balance mb-2">
                {t.fullLibraryTitle}
              </h1>
              <p className="text-sm sm:text-base text-[#57534E] max-w-2xl">
                {t.fullLibrarySubtitle}
              </p>
            </div>

            <div
              role="tablist"
              aria-label={t.fullLibraryTitle}
              className="inline-flex items-center gap-1 p-1 bg-[#EAE1D2]/70 border border-[#E5DDD0] rounded-lg self-start"
            >
              <a
                href={routePaths.library()}
                role="tab"
                aria-selected={activeTab === 'books'}
                onClick={(e) => handleLinkClick(e, () => onTabChange('books'))}
                className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  activeTab === 'books'
                    ? 'bg-white text-[#8B1E24] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {t.tabBooks} ({books.length})
              </a>
              <a
                href={routePaths.materials()}
                role="tab"
                aria-selected={activeTab === 'materials'}
                onClick={(e) => handleLinkClick(e, () => onTabChange('materials'))}
                className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  activeTab === 'materials'
                    ? 'bg-white text-[#8B1E24] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {t.tabMaterials} ({materials.length})
              </a>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mt-6 relative max-w-xl">
            <Search className="w-4 h-4 text-[#57534E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder={t.filterBySearchLabel}
              className="w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm bg-white border border-[#E5DDD0] rounded-xl focus:outline-none focus:border-[#8B1E24]"
            />
            {localQuery && (
              <button
                type="button"
                onClick={() => setLocalQuery('')}
                aria-label={t.searchClear}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#57534E] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Full Catalog Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {activeTab === 'books' ? (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8 pb-4 border-b border-[#E5DDD0]">
              <div className="flex flex-wrap items-center gap-3">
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

                {bookCategories.length > 1 && (
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    aria-label={t.allCategoriesLabel}
                    className="min-h-[36px] px-3 py-1.5 text-xs font-medium bg-white border border-[#E5DDD0] rounded-lg text-[#1C1917]"
                  >
                    <option value="all">{t.allCategoriesLabel}</option>
                    {bookCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <p className="text-xs text-[#57534E] tabular-nums">
                {filteredBooks.length} {t.tabBooks}
              </p>
            </div>

            {filteredBooks.length === 0 ? (
              <div className="bg-white border border-[#E5DDD0] rounded-xl p-10 text-center text-sm text-[#57534E]">
                {t.noBooksFound}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredBooks.map((book) => {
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
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E] mb-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>{book.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{book.ageGroup}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onShareBook(book)}
                            aria-label={`${t.shareArticleBtn}: ${title}`}
                            className="text-[#57534E] hover:text-[#8B1E24] cursor-pointer p-1"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <h2 className="font-display text-lg font-semibold text-[#1C1917] mb-1">
                          <a
                            href={bookHref}
                            onClick={(e) => handleLinkClick(e, () => onSelectBook(book))}
                            className="hover:text-[#8B1E24] transition-colors"
                          >
                            {title}
                          </a>
                        </h2>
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
            )}
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg mb-8 w-fit">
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

            {filteredMaterials.length === 0 ? (
              <div className="bg-white border border-[#E5DDD0] rounded-xl p-10 text-center text-sm text-[#57534E]">
                {t.searchNoResults}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredMaterials.map((mat) => {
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

                        <h2 className="font-display text-lg font-semibold text-[#1C1917] mb-2">
                          <a
                            href={matHref}
                            onClick={(e) => handleLinkClick(e, () => onSelectMaterial(mat))}
                            className="hover:text-[#8B1E24] transition-colors"
                          >
                            {title}
                          </a>
                        </h2>
                        <RichTextContent
                          content={desc}
                          className="text-sm text-[#57534E] leading-relaxed line-clamp-3"
                        />
                      </div>

                      <div className="pt-4 border-t border-[#E5DDD0] flex items-center justify-between gap-3">
                        <a
                          href={matHref}
                          onClick={(e) => handleLinkClick(e, () => onSelectMaterial(mat))}
                          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#8B1E24] hover:underline underline-offset-4 whitespace-nowrap"
                        >
                          <span>{t.openMaterialBtn}</span>
                          <ArrowUpRight className="w-4 h-4" />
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
            )}
          </div>
        )}
      </div>
    </div>
  );
};
