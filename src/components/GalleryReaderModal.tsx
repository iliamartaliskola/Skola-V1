import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Share2,
  X,
} from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { GalleryItem, Language } from '../types';

interface GalleryReaderModalProps {
  lang: Language;
  item: GalleryItem | null;
  onClose: () => void;
  onShare: (item: GalleryItem) => void;
}

export const GalleryReaderModal: React.FC<GalleryReaderModalProps> = ({
  lang,
  item,
  onClose,
  onShare,
}) => {
  const t = TRANSLATIONS[lang];
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  const photos = useMemo(() => {
    if (!item) return [];
    const list =
      Array.isArray(item.images) && item.images.length > 0
        ? item.images
        : item.imageUrl
          ? [item.imageUrl]
          : [];
    const seen = new Set<string>();
    return list.filter((u) => {
      const clean = (u || '').trim();
      if (!clean || seen.has(clean)) return false;
      seen.add(clean);
      return true;
    });
  }, [item]);

  useEffect(() => {
    setActivePhotoIndex(null);
    setFailedUrls({});
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activePhotoIndex !== null) {
          setActivePhotoIndex(null);
        } else {
          onClose();
        }
      } else if (activePhotoIndex !== null && photos.length > 1) {
        if (e.key === 'ArrowRight') {
          setActivePhotoIndex((prev) =>
            prev === null ? 0 : (prev + 1) % photos.length,
          );
        } else if (e.key === 'ArrowLeft') {
          setActivePhotoIndex((prev) =>
            prev === null ? 0 : (prev - 1 + photos.length) % photos.length,
          );
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [item, activePhotoIndex, photos.length, onClose]);

  if (!item) return null;

  const title = pickLocalized(item as unknown as Record<string, unknown>, 'title', lang);
  const getCategoryLabel = (cat: GalleryItem['category']) => {
    if (cat === 'school') return t.gallerySchool;
    if (cat === 'events') return t.galleryEvents;
    if (cat === 'library') return t.galleryLibrary;
    return t.galleryCommunity;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FBF9F5] w-full h-[100dvh] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gallery-reader-title"
    >
      {/* Fullscreen Sticky Reader Header (styled consistently with BlogReaderModal) */}
      <header className="bg-white/95 backdrop-blur-sm border-b border-[#E5DDD0] px-4 sm:px-8 h-16 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs sm:text-sm font-medium text-[#1C1917] bg-[#F3EDE2] hover:bg-[#EAE1D2] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#8B1E24]" />
            <span>{t.closeBtn}</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 text-xs text-[#57534E] truncate">
            <span className="font-semibold text-[#8B1E24] shrink-0">
              {getCategoryLabel(item.category)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums shrink-0">{item.dateLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums shrink-0">
              {photos.length} {t.galleryPhotosCount}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onShare(item)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-[#1C1917] bg-[#F3EDE2] hover:bg-[#EAE1D2] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5 text-[#8B1E24]" />
            <span>{t.shareArticleBtn}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="w-10 h-10 rounded-lg flex items-center justify-center text-[#57534E] hover:bg-[#F3EDE2] hover:text-[#1C1917] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Spacious Fullscreen Grid Canvas */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-10">
          <div className="flex sm:hidden flex-wrap items-center gap-2 text-xs text-[#57534E] mb-3">
            <span className="font-semibold text-[#8B1E24]">
              {getCategoryLabel(item.category)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{item.dateLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {photos.length} {t.galleryPhotosCount}
            </span>
          </div>

          <h1
            id="gallery-reader-title"
            className="font-display text-2xl sm:text-4xl lg:text-[2.4rem] font-semibold text-[#1C1917] leading-[1.2] text-balance mb-7"
          >
            {title}
          </h1>

          {/* Responsive Photo Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {photos.map((url, idx) => {
              const broken = failedUrls[url];
              return (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => setActivePhotoIndex(idx)}
                  className="group relative aspect-[4/3] bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-[#8B1E24]"
                >
                  {!broken ? (
                    <img
                      src={url}
                      alt={`${title} — ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedUrls((prev) => ({ ...prev, [url]: true }))}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ImageIcon className="w-8 h-8 text-[#8B1E24]" />
                    </div>
                  )}
                  <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/60 text-white text-[11px] font-medium tabular-nums">
                    {idx + 1} / {photos.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Focused Single-Photo Viewer Overlay when clicking a photo inside the Grid */}
      {activePhotoIndex !== null && photos[activePhotoIndex] && (
        <div
          className="fixed inset-0 z-[60] bg-black/95 flex flex-col justify-between"
          onClick={() => setActivePhotoIndex(null)}
        >
          <div
            className="flex items-center justify-between px-4 sm:px-6 h-14 text-white border-b border-white/10 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-xs sm:text-sm font-medium tabular-nums">
              {activePhotoIndex + 1} / {photos.length} · {title}
            </span>
            <button
              type="button"
              onClick={() => setActivePhotoIndex(null)}
              aria-label={t.closeBtn}
              className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="relative flex-1 flex items-center justify-center p-2 sm:p-6 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {photos.length > 1 && (
              <button
                type="button"
                aria-label={t.scrollPartnersLeft}
                onClick={() =>
                  setActivePhotoIndex((prev) =>
                    prev === null ? 0 : (prev - 1 + photos.length) % photos.length,
                  )
                }
                className="absolute left-2 sm:left-5 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            <img
              src={photos[activePhotoIndex]}
              alt={`${title} — ${activePhotoIndex + 1}`}
              referrerPolicy="no-referrer"
              className="max-h-[calc(100dvh-5rem)] max-w-full w-auto object-contain rounded-lg"
            />

            {photos.length > 1 && (
              <button
                type="button"
                aria-label={t.scrollPartnersRight}
                onClick={() =>
                  setActivePhotoIndex((prev) =>
                    prev === null ? 0 : (prev + 1) % photos.length,
                  )
                }
                className="absolute right-2 sm:right-5 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
