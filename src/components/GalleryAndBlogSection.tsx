import React, { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Image as ImageIcon, Layers, Share2 } from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { BlogPost, GalleryItem, Language } from '../types';
import { stripHtml } from '../utils/richText';
import { routePaths } from '../utils/routing';
import { RichTextContent } from './RichTextContent';

interface GalleryAndBlogSectionProps {
  lang: Language;
  blogPosts: BlogPost[];
  galleryItems: GalleryItem[];
  searchQuery: string;
  onSelectPost: (post: BlogPost | null) => void;
  onSharePost: (post: BlogPost) => void;
  onOpenFullBlog: () => void;
  onSelectGallery: (item: GalleryItem) => void;
  onOpenFullGallery: () => void;
}

export const GalleryAndBlogSection: React.FC<GalleryAndBlogSectionProps> = ({
  lang,
  blogPosts,
  galleryItems,
  searchQuery,
  onSelectPost,
  onSharePost,
  onOpenFullBlog,
  onSelectGallery,
  onOpenFullGallery,
}) => {
  const t = TRANSLATIONS[lang];
  const [galleryCategory, setGalleryCategory] = useState<'all' | GalleryItem['category'] | 'about'>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const isSearching = searchQuery.trim().length >= 2;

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
      if (galleryCategory === 'about') {
        if (!item.showInAbout) return false;
      } else if (galleryCategory !== 'all' && item.category !== galleryCategory) {
        return false;
      }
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

  const handleLinkClick = (e: React.MouseEvent, fn: () => void) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    fn();
  };

  return (
    <section id="gallery-blog" className="py-14 sm:py-20 border-b border-[#E5DDD0] bg-[#F4EFE6]/45">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-2">
              {t.blogKicker}
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1917] text-balance">
              {t.blogTitle}
            </h2>
          </div>

          <a
            href={routePaths.blog()}
            onClick={(e) => handleLinkClick(e, onOpenFullBlog)}
            className="hidden lg:inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-[#8B1E24] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors whitespace-nowrap"
          >
            <span className="tabular-nums">
              {t.openFullBlogBtn} ({blogPosts.length})
            </span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        {/* Editorial Blog 3-Tier Salience */}
        {leadPost && (
          <div className="pb-14 mb-14 border-b border-[#E5DDD0]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Lead Story */}
            <article className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-xl overflow-hidden flex flex-col">
              <a
                href={routePaths.blogPost(leadPost.id)}
                onClick={(e) => handleLinkClick(e, () => onSelectPost(leadPost))}
                className="aspect-[16/9] bg-[#F3EDE2] overflow-hidden block"
              >
                {leadPost.imageUrl && !failedImages[leadPost.id] ? (
                  <img
                    src={leadPost.imageUrl}
                    alt={pickLocalized(leadPost as unknown as Record<string, unknown>, 'title', lang)}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImages((prev) => ({ ...prev, [leadPost.id]: true }))}
                    className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[#F3EDE2]">
                    <ImageIcon className="w-8 h-8 text-[#8B1E24]" />
                  </div>
                )}
              </a>
              <div className="p-6 sm:p-8 flex-1 flex flex-col">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-3">
                  <span className="font-semibold text-[#8B1E24]">{leadPost.publishedDate}</span>
                  <span aria-hidden="true">·</span>
                  <span>{leadPost.author}</span>
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] leading-snug mb-3">
                  <a
                    href={routePaths.blogPost(leadPost.id)}
                    onClick={(e) => handleLinkClick(e, () => onSelectPost(leadPost))}
                    className="hover:text-[#8B1E24] transition-colors"
                  >
                    {pickLocalized(leadPost as unknown as Record<string, unknown>, 'title', lang)}
                  </a>
                </h3>
                <div className="text-sm sm:text-base text-[#57534E] leading-relaxed mb-6 flex-1">
                  <RichTextContent
                    content={pickLocalized(leadPost as unknown as Record<string, unknown>, 'excerpt', lang)}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E5DDD0]">
                  <a
                    href={routePaths.blogPost(leadPost.id)}
                    onClick={(e) => handleLinkClick(e, () => onSelectPost(leadPost))}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8B1E24] hover:underline underline-offset-4"
                  >
                    <span>{t.readArticleBtn}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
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
              {(isSearching ? secondaryPosts : secondaryPosts.slice(0, 3)).map((post) => {
                const title = pickLocalized(post as unknown as Record<string, unknown>, 'title', lang);
                const excerpt = pickLocalized(post as unknown as Record<string, unknown>, 'excerpt', lang);
                const postHref = routePaths.blogPost(post.id);

                return (
                  <article key={post.id} className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#57534E] mb-2">
                        <span className="font-medium text-[#8B1E24]">{post.publishedDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>{post.author}</span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#1C1917] mb-2">
                        <a
                          href={postHref}
                          onClick={(e) => handleLinkClick(e, () => onSelectPost(post))}
                          className="hover:text-[#8B1E24] transition-colors"
                        >
                          {title}
                        </a>
                      </h3>
                      <p className="text-sm text-[#57534E] leading-relaxed mb-4 line-clamp-3">
                        {stripHtml(excerpt)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <a
                        href={postHref}
                        onClick={(e) => handleLinkClick(e, () => onSelectPost(post))}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B1E24] hover:underline underline-offset-4"
                      >
                        <span>{t.readArticleBtn}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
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

            <div className="mt-8 flex justify-center lg:hidden">
              <a
                href={routePaths.blog()}
                onClick={(e) => handleLinkClick(e, onOpenFullBlog)}
                className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-semibold text-[#8B1E24] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl transition-colors whitespace-nowrap"
              >
                <span className="tabular-nums">
                  {t.openFullBlogBtn} ({blogPosts.length})
                </span>
                <ArrowRight className="w-4 h-4" />
              </a>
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
                  { key: 'about', label: t.galleryAboutTag },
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

            <a
              href={routePaths.gallery()}
              onClick={(e) => handleLinkClick(e, onOpenFullGallery)}
              className="hidden lg:inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-[#8B1E24] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors whitespace-nowrap"
            >
              <span className="tabular-nums">
                {t.openFullGalleryBtn} ({galleryItems.length})
              </span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {(isSearching ? filteredGallery : filteredGallery.slice(0, 4)).map((item) => {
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
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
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
                  <div className="p-4 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#57534E] mb-1">
                      <span>{getGalleryCatLabel(item.category)}</span>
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
                </a>
              );
            })}
          </div>

          <div className="mt-8 flex justify-center lg:hidden">
            <a
              href={routePaths.gallery()}
              onClick={(e) => handleLinkClick(e, onOpenFullGallery)}
              className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-semibold text-[#8B1E24] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl transition-colors whitespace-nowrap"
            >
              <ImageIcon className="w-4 h-4" />
              <span className="tabular-nums">
                {t.openFullGalleryBtn} ({galleryItems.length})
              </span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
