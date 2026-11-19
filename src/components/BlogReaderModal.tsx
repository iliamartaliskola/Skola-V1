import React, { useEffect, useState } from 'react';
import { ArrowLeft, Share2, X } from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { BlogPost, Language } from '../types';
import { RichTextContent } from './RichTextContent';

interface BlogReaderModalProps {
  lang: Language;
  post: BlogPost | null;
  onClose: () => void;
  onShare: (post: BlogPost) => void;
}

export const BlogReaderModal: React.FC<BlogReaderModalProps> = ({
  lang,
  post,
  onClose,
  onShare,
}) => {
  const t = TRANSLATIONS[lang];
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [post?.id]);

  useEffect(() => {
    if (!post) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [post, onClose]);

  if (!post) return null;

  const title = pickLocalized(post as unknown as Record<string, unknown>, 'title', lang);
  const content = pickLocalized(post as unknown as Record<string, unknown>, 'content', lang);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FBF9F5] w-full h-[100dvh] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="blog-reader-title"
    >
      {/* Fullscreen Sticky Reader Header */}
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
            <span className="font-semibold text-[#8B1E24] shrink-0">{post.publishedDate}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{post.author}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onShare(post)}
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

      {/* Spacious Fullscreen Reading Canvas */}
      <div className="flex-1 overflow-y-auto">
        <article className="max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-10">
          <div className="flex sm:hidden items-center gap-2 text-xs text-[#57534E] mb-3">
            <span className="font-semibold text-[#8B1E24]">{post.publishedDate}</span>
            <span aria-hidden="true">·</span>
            <span>{post.author}</span>
          </div>

          <h1
            id="blog-reader-title"
            className="font-display text-2xl sm:text-4xl lg:text-[2.5rem] font-semibold text-[#1C1917] leading-[1.2] text-balance mb-6"
          >
            {title}
          </h1>

          {post.imageUrl && !imageFailed && (
            <div className="aspect-[16/9] sm:aspect-[21/10] rounded-2xl overflow-hidden mb-8 border border-[#E5DDD0] bg-[#F3EDE2]">
              <img
                src={post.imageUrl}
                alt={title}
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-10">
            <RichTextContent
              content={content}
              className="max-w-none space-y-4 text-base sm:text-[17px] text-[#1C1917] leading-relaxed"
            />
          </div>
        </article>
      </div>
    </div>
  );
};
