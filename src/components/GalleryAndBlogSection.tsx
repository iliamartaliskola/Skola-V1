import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Image as ImageIcon, Share2, X } from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { BlogPost, GalleryItem, Language } from '../types';
import { stripHtml } from '../utils/richText';
import { RichTextContent } from './RichTextContent';

interface GalleryAndBlogSectionProps {
  lang: Language;
  blogPosts: BlogPost[];
  galleryItems: GalleryItem[];
  searchQuery: string;
  selectedPost: BlogPost | null;
  onSelectPost: (post: BlogPost | null) => void;
  onSharePost: (post: BlogPost) => void;
}

export const GalleryAndBlogSection: React.FC<GalleryAndBlogSectionProps> = ({
  lang,
  blogPosts,
  galleryItems,
  searchQuery,
  selectedPost,
  onSelectPost,
  onSharePost,
}) => {
  const t = TRANSLATIONS[lang];
  const [galleryCategory, setGalleryCategory] = useState<'all' | GalleryItem['category']>('all');
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return blogPosts;
    return blogPosts.filter((p) => {
      const title = pickLocalized(p as unknown as Record<string, unknown>, 'title', lang).toLowerCase();
      const excerpt = stripHtml(
        pickLocalized(p as unknown as Record<string, unknown>, 'excerpt', lang),
      ).toLowerCase();
      return title.includes(q) || excerpt.includes(q);
    });
  }, [blogPosts, searchQuery, lang]);

  const filteredGallery = useMemo(() => {
    return galleryItems.filter((item) => {
      if (galleryCategory !== 'all' && item.category !== galleryCategory) return false;
      return true;
    });
  }, [galleryItems, galleryCategory]);

  const leadPost = filteredPosts[0] ?? null;
  const secondaryPosts = filteredPosts.slice(1);

  const getGalleryCatLabel = (cat: GalleryItem['category']) => {
    if (cat === 'school') return t.gallerySchool;
    if (cat === 'events') return t.galleryEvents;
    if (cat === 'library') return t.galleryLibrary;
    return t.galleryCommunity;
  };

  return (
    <section id="gallery-blog" className="py-14 sm:py-20 border-b border-[#E5DDD0] bg-[#F4EFE6]/45">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10">
          <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-2">
            {t.blogKicker}
          </p>
          <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1917] text-balance">
            {t.blogTitle}
          </h2>
        </div>

        {/* Editorial Blog 3-Tier Salience */}
        {leadPost && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-14 mb-14 border-b border-[#E5DDD0]">
            {/* Lead Story */}
            <article className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[16/9] bg-[#F3EDE2] overflow-hidden">
                {leadPost.imageUrl && !failedImages[leadPost.id] ? (
                  <img
                    src={leadPost.imageUrl}
                    alt={pickLocalized(leadPost as unknown as Record<string, unknown>, 'title', lang)}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImages((prev) => ({ ...prev, [leadPost.id]: true }))}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[#F3EDE2]">
                    <ImageIcon className="w-8 h-8 text-[#8B1E24]" />
                  </div>
                )}
              </div>
              <div className="p-6 sm:p-8 flex-1 flex flex-col">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-3">
                  <span className="font-semibold text-[#8B1E24]">{leadPost.publishedDate}</span>
                  <span aria-hidden="true">·</span>
                  <span>{leadPost.author}</span>
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] leading-snug mb-3">
                  {pickLocalized(leadPost as unknown as Record<string, unknown>, 'title', lang)}
                </h3>
                <div className="text-sm sm:text-base text-[#57534E] leading-relaxed mb-6 flex-1">
                  <RichTextContent
                    content={pickLocalized(leadPost as unknown as Record<string, unknown>, 'excerpt', lang)}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E5DDD0]">
                  <button
                    type="button"
                    onClick={() => onSelectPost(leadPost)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8B1E24] hover:underline underline-offset-4 cursor-pointer"
                  >
                    <span>{t.readArticleBtn}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSharePost(leadPost)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#8B1E24] bg-[#F3EDE2] hover:bg-[#EAE1D2] rounded-lg transition-colors cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{t.shareArticleBtn}</span>
                  </button>
                </div>
              </div>
            </article>

            {/* Secondary Blog Rows */}
            <div className="lg:col-span-5 flex flex-col divide-y divide-[#E5DDD0] bg-white border border-[#E5DDD0] rounded-xl overflow-hidden">
              {secondaryPosts.map((post) => {
                const title = pickLocalized(post as unknown as Record<string, unknown>, 'title', lang);
                const excerpt = pickLocalized(post as unknown as Record<string, unknown>, 'excerpt', lang);

                return (
                  <article key={post.id} className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#57534E] mb-2">
                        <span className="font-medium text-[#8B1E24]">{post.publishedDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>{post.author}</span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#1C1917] mb-2">
                        {title}
                      </h3>
                      <p className="text-sm text-[#57534E] leading-relaxed mb-4 line-clamp-3">
                        {stripHtml(excerpt)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectPost(post)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B1E24] hover:underline underline-offset-4 cursor-pointer"
                      >
                        <span>{t.readArticleBtn}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSharePost(post)}
                        aria-label={`${t.shareArticleBtn}: ${title}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#57534E] hover:text-[#8B1E24] bg-[#F3EDE2] hover:bg-[#EAE1D2] rounded-md transition-colors cursor-pointer"
                      >
                        <Share2 className="w-3 h-3" />
                        <span>{t.shareArticleBtn}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* Photo Gallery */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg">
              {(
                [
                  { key: 'all', label: t.galleryFilterAll },
                  { key: 'school', label: t.gallerySchool },
                  { key: 'events', label: t.galleryEvents },
                  { key: 'library', label: t.galleryLibrary },
                  { key: 'community', label: t.galleryCommunity },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setGalleryCategory(tab.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    galleryCategory === tab.key
                      ? 'bg-white text-[#8B1E24] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredGallery.map((item) => {
              const title = pickLocalized(item as unknown as Record<string, unknown>, 'title', lang);
              const isBroken = !item.imageUrl || failedImages[item.id];

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxItem(item)}
                  className="group text-left bg-white border border-[#E5DDD0] rounded-xl overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-[#8B1E24]"
                >
                  <div className="aspect-[4/3] bg-[#F3EDE2] overflow-hidden">
                    {!isBroken ? (
                      <img
                        src={item.imageUrl}
                        alt={title}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => ({ ...prev, [item.id]: true }))}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#F3EDE2]">
                        <ImageIcon className="w-7 h-7 text-[#8B1E24]" />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="flex items-center gap-1.5 text-xs text-[#57534E] mb-1">
                      <span>{getGalleryCatLabel(item.category)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.dateLabel}</span>
                    </div>
                    <p className="text-sm font-medium text-[#1C1917] line-clamp-2">{title}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Blog Article Reader Modal */}
      {selectedPost && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FBF9F5] border border-[#E5DDD0] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="sticky top-0 bg-white/95 backdrop-blur-sm px-6 py-4 border-b border-[#E5DDD0] flex items-center justify-between gap-4">
              <div className="text-xs text-[#57534E]">
                <span className="font-semibold text-[#8B1E24]">{selectedPost.publishedDate}</span>
                <span className="mx-2">·</span>
                <span>{selectedPost.author}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSharePost(selectedPost)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C1917] bg-[#F3EDE2] hover:bg-[#EAE1D2] rounded-lg transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#8B1E24]" />
                  <span>{t.shareArticleBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectPost(null)}
                  aria-label={t.closeBtn}
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[#57534E] hover:bg-[#F3EDE2] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-6 sm:p-8">
              {selectedPost.imageUrl && !failedImages[selectedPost.id] && (
                <div className="aspect-[16/9] rounded-xl overflow-hidden mb-6 border border-[#E5DDD0]">
                  <img
                    src={selectedPost.imageUrl}
                    alt={pickLocalized(selectedPost as unknown as Record<string, unknown>, 'title', lang)}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] leading-snug mb-5">
                {pickLocalized(selectedPost as unknown as Record<string, unknown>, 'title', lang)}
              </h3>
              <RichTextContent
                content={pickLocalized(selectedPost as unknown as Record<string, unknown>, 'content', lang)}
                className="max-w-prose space-y-3 text-base text-[#1C1917] leading-relaxed"
              />
            </div>
          </div>
        </div>
      )}

      {/* Gallery Lightbox */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="max-w-4xl w-full bg-[#1C1917] rounded-2xl overflow-hidden border border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/10 text-white">
              <div className="text-sm font-medium">
                {pickLocalized(lightboxItem as unknown as Record<string, unknown>, 'title', lang)}
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label={t.closeBtn}
                className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[75vh] bg-black flex items-center justify-center">
              <img
                src={lightboxItem.imageUrl}
                alt={pickLocalized(lightboxItem as unknown as Record<string, unknown>, 'title', lang)}
                referrerPolicy="no-referrer"
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
