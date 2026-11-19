import React, { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, Clock, Share2, X } from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { Book, Language } from '../types';
import { RichTextContent } from './RichTextContent';

interface BookReaderModalProps {
  lang: Language;
  book: Book | null;
  onClose: () => void;
  onReserve: (book: Book) => void;
  onShare: (book: Book) => void;
}

export const BookReaderModal: React.FC<BookReaderModalProps> = ({
  lang,
  book,
  onClose,
  onReserve,
  onShare,
}) => {
  const t = TRANSLATIONS[lang];
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [book?.id]);

  useEffect(() => {
    if (!book) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [book, onClose]);

  if (!book) return null;

  const title = pickLocalized(book as unknown as Record<string, unknown>, 'title', lang);
  const description = pickLocalized(
    book as unknown as Record<string, unknown>,
    'description',
    lang,
  );
  const isAvailable = book.availableCopies > 0 && book.status === 'available';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FBF9F5] w-full h-[100dvh] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-reader-title"
    >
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
            <BookOpen className="w-3.5 h-3.5 text-[#8B1E24] shrink-0" />
            <span className="font-semibold text-[#8B1E24] shrink-0">{book.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums shrink-0">{book.ageGroup}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onShare(book)}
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

      <div className="flex-1 overflow-y-auto">
        <article className="max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-10">
          <div className="flex flex-wrap sm:hidden items-center gap-2 text-xs text-[#57534E] mb-3">
            <span className="font-semibold text-[#8B1E24]">{book.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{book.ageGroup}</span>
          </div>

          <h1
            id="book-reader-title"
            className="font-display text-2xl sm:text-4xl lg:text-[2.4rem] font-semibold text-[#1C1917] leading-[1.2] text-balance mb-2"
          >
            {title}
          </h1>
          <p className="text-sm sm:text-base font-medium text-[#8B1E24] mb-6">{book.author}</p>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-start">
            <div className="md:col-span-5">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#E5DDD0] bg-[#F3EDE2]">
                {book.imageUrl && !imageFailed ? (
                  <img
                    src={book.imageUrl}
                    alt={title}
                    referrerPolicy="no-referrer"
                    onError={() => setImageFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#F3EDE2] to-[#E5DDD0]">
                    <BookOpen className="w-10 h-10 text-[#8B1E24] mb-2" />
                    <span className="font-display text-sm font-medium text-[#1C1917]">{title}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="md:col-span-7 bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-8 space-y-6">
              <RichTextContent
                content={description}
                className="max-w-none space-y-4 text-base sm:text-[17px] text-[#1C1917] leading-relaxed"
              />

              <div className="pt-5 border-t border-[#E5DDD0] flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs sm:text-sm">
                  <div className="inline-flex items-center gap-1.5 font-semibold text-[#1C1917]">
                    {isAvailable ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    ) : (
                      <Clock className="w-4 h-4 text-[#C58B17]" />
                    )}
                    <span>{isAvailable ? t.statusAvailable : t.statusBorrowed}</span>
                  </div>
                  <div className="text-[#57534E] tabular-nums mt-0.5">
                    {t.copiesLabel} {book.availableCopies}/{book.totalCopies}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onReserve(book)}
                  className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isAvailable ? t.reserveBookBtn : t.reserveUnavailableBtn}
                </button>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};
