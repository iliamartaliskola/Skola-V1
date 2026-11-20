import React, { useMemo, useState } from 'react';
import { ArrowLeft, Image as ImageIcon, Layers, Search, X } from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { GalleryItem, Language } from '../types';
import { routePaths } from '../utils/routing';

interface FullGalleryPageProps {
  lang: Language;
  galleryItems: GalleryItem[];
  onSelectGallery: (item: GalleryItem) => void;
  onBackHome: () => void;
}

export const FullGalleryPage: React.FC<FullGalleryPageProps> = ({
  lang,
  galleryItems,
  onSelectGallery,
  onBackHome,
}) => {
  const t = TRANSLATIONS[lang];
  const [category, setCategory] = useState<'all' | GalleryItem['category'] | 'about'>('all');
  const [localQuery, setLocalQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filteredItems = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    return galleryItems.filter((item) => {
      if (category === 'about') {
        if (!item.showInAbout) return false;
      } else if (category !== 'all' && item.category !== category) {
        return false;
      }
      if (q.length >= 2) {
        const title = pickLocalized(item as unknown as Record<string, unknown>, 'title', lang).toLowerCase();
        return title.includes(q) || item.dateLabel.toLowerCase().includes(q);
      }
      return true;
    });
  }, [galleryItems, category, localQuery, lang]);

  const getCategoryLabel = (cat: GalleryItem['category']) => {
    if (cat === 'school') return t.gallerySchool;
    if (cat === 'events') return t.galleryEvents;
    if (cat === 'library') return t.galleryLibrary;
    return t.galleryCommunity;
  };

  const handleLinkClick = (e: React.MouseEvent, fn: () => void) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    fn();
  };

  return (
    <div className="flex-1 bg-[#FBF9F5]">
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

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-2">
                {t.blogKicker}
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1917] text-balance mb-2">
                {t.fullGalleryTitle}
              </h1>
              <p className="text-sm sm:text-base text-[#57534E] max-w-2xl">
                {t.fullGallerySubtitle}
              </p>
            </div>
            <p className="text-xs font-medium text-[#57534E] tabular-nums shrink-0">
              {filteredItems.length}
            </p>
          </div>

          <div className="mt-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-xl">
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

            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E5DDD0] rounded-xl self-start">
              {(
                [
                  { key: 'all', label: t.galleryFilterAll },
                  { key: 'school', label: t.gallerySchool },
                  { key: 'events', label: t.galleryEvents },
                  { key: 'library', label: t.galleryLibrary },
                  { key: 'community', label: t.galleryCommunity },
                  { key: 'about', label: t.galleryAboutTag },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCategory(tab.key)}
                  className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    category === tab.key
                      ? 'bg-[#8B1E24] text-white'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {filteredItems.length === 0 ? (
          <div className="bg-white border border-[#E5DDD0] rounded-xl p-10 text-center text-sm text-[#57534E]">
            {t.galleryEmpty}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredItems.map((item) => {
              const title = pickLocalized(item as unknown as Record<string, unknown>, 'title', lang);
              const photoCount =
                Array.isArray(item.images) && item.images.length > 0 ? item.images.length : 1;
              const coverUrl =
                (Array.isArray(item.images) && item.images[0]) || item.imageUrl;
              const isBroken = !coverUrl || failedImages[item.id];

              return (
                <a
                  key={item.id}
                  href={routePaths.galleryItem(item.id)}
                  onClick={(e) => handleLinkClick(e, () => onSelectGallery(item))}
                  className="group text-left bg-white border border-[#E5DDD0] rounded-xl overflow-hidden focus-visible:outline-2 focus-visible:outline-[#8B1E24] flex flex-col"
                >
                  <div className="relative aspect-[4/3] w-full bg-[#F3EDE2] overflow-hidden">
                    {!isBroken ? (
                      <img
                        src={coverUrl}
                        alt={title}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => ({ ...prev, [item.id]: true }))}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#F3EDE2]">
                        <ImageIcon className="w-7 h-7 text-[#8B1E24]" />
                      </div>
                    )}
                    {photoCount > 1 && (
                      <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/65 text-white text-[11px] font-medium tabular-nums">
                        <Layers className="w-3 h-3" />
                        <span>{photoCount}</span>
                      </span>
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#57534E] mb-1">
                        <span>{getCategoryLabel(item.category)}</span>
                        {item.showInAbout && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#C58B17]">{t.galleryAboutTag}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{item.dateLabel}</span>
                      </div>
                      <p className="text-sm font-medium text-[#1C1917] group-hover:text-[#8B1E24] transition-colors line-clamp-2">
                        {title}
                      </p>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
