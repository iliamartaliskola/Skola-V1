import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Image as ImageIcon, Search, Share2, X } from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { BlogPost, Language } from '../types';
import { stripHtml } from '../utils/richText';
import { routePaths } from '../utils/routing';

interface FullBlogPageProps {
  lang: Language;
  blogPosts: BlogPost[];
  onSelectPost: (post: BlogPost) => void;
  onSharePost: (post: BlogPost) => void;
  onBackHome: () => void;
}

export const FullBlogPage: React.FC<FullBlogPageProps> = ({
  lang,
  blogPosts,
  onSelectPost,
  onSharePost,
  onBackHome,
}) => {
  const t = TRANSLATIONS[lang];
  const [localQuery, setLocalQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filteredPosts = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    if (q.length < 2) return blogPosts;
    return blogPosts.filter((p) => {
      const title = pickLocalized(p as unknown as Record<string, unknown>, 'title', lang).toLowerCase();
      const excerpt = stripHtml(
        pickLocalized(p as unknown as Record<string, unknown>, 'excerpt', lang),
      ).toLowerCase();
      const content = stripHtml(
        pickLocalized(p as unknown as Record<string, unknown>, 'content', lang),
      ).toLowerCase();
      return (
        title.includes(q) ||
        excerpt.includes(q) ||
        content.includes(q) ||
        p.author.toLowerCase().includes(q)
      );
    });
  }, [blogPosts, localQuery, lang]);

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
                {t.fullBlogTitle}
              </h1>
              <p className="text-sm sm:text-base text-[#57534E] max-w-2xl">
                {t.fullBlogSubtitle}
              </p>
            </div>
            <p className="text-xs font-medium text-[#57534E] tabular-nums shrink-0">
              {filteredPosts.length} {t.searchCategoryBlog}
            </p>
          </div>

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

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {filteredPosts.length === 0 ? (
          <div className="bg-white border border-[#E5DDD0] rounded-xl p-10 text-center text-sm text-[#57534E]">
            {t.noPostsFound}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPosts.map((post) => {
              const title = pickLocalized(post as unknown as Record<string, unknown>, 'title', lang);
              const excerpt = stripHtml(
                pickLocalized(post as unknown as Record<string, unknown>, 'excerpt', lang),
              );
              const isImgBroken = !post.imageUrl || failedImages[post.id];
              const postHref = routePaths.blogPost(post.id);

              return (
                <article
                  key={post.id}
                  className="bg-white border border-[#E5DDD0] rounded-xl overflow-hidden flex flex-col"
                >
                  <a
                    href={postHref}
                    onClick={(e) => handleLinkClick(e, () => onSelectPost(post))}
                    className="aspect-[16/10] bg-[#F3EDE2] overflow-hidden block w-full"
                  >
                    {!isImgBroken ? (
                      <img
                        src={post.imageUrl}
                        alt={title}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => ({ ...prev, [post.id]: true }))}
                        className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#F3EDE2]">
                        <ImageIcon className="w-8 h-8 text-[#8B1E24]" />
                      </div>
                    )}
                  </a>

                  <div className="p-5 sm:p-6 flex-1 flex flex-col">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-2.5">
                      <span className="font-semibold text-[#8B1E24]">{post.publishedDate}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.author}</span>
                    </div>

                    <h2 className="font-display text-xl font-semibold text-[#1C1917] leading-snug mb-2.5">
                      <a
                        href={postHref}
                        onClick={(e) => handleLinkClick(e, () => onSelectPost(post))}
                        className="hover:text-[#8B1E24] transition-colors"
                      >
                        {title}
                      </a>
                    </h2>

                    <p className="text-sm text-[#57534E] leading-relaxed mb-5 flex-1 line-clamp-3">
                      {excerpt}
                    </p>

                    <div className="pt-3.5 border-t border-[#E5DDD0] flex items-center justify-between gap-3">
                      <a
                        href={postHref}
                        onClick={(e) => handleLinkClick(e, () => onSelectPost(post))}
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#8B1E24] hover:underline underline-offset-4"
                      >
                        <span>{t.readArticleBtn}</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </a>

                      <button
                        type="button"
                        onClick={() => onSharePost(post)}
                        aria-label={`${t.shareArticleBtn}: ${title}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#8B1E24] bg-[#F3EDE2] hover:bg-[#EAE1D2] rounded-lg transition-colors cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{t.shareArticleBtn}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
