import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { TRANSLATIONS } from '../locales';
import { Language } from '../types';
import { trackSiteEvent } from '../utils/analytics';

interface ScrollToTopButtonProps {
  lang: Language;
  hidden?: boolean;
}

export const ScrollToTopButton: React.FC<ScrollToTopButtonProps> = ({ lang, hidden = false }) => {
  const [visible, setVisible] = useState(false);
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (hidden) return null;

  const handleScrollTop = () => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
    trackSiteEvent('scroll_to_top', { language: lang });
  };

  return (
    <button
      type="button"
      onClick={handleScrollTop}
      aria-label={t.scrollToTopLabel}
      title={t.scrollToTopLabel}
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={`fixed bottom-5 right-5 z-40 w-11 h-11 rounded-xl bg-[#8B1E24] hover:bg-[#70161B] text-white border border-[#C58B17]/40 shadow-lg flex items-center justify-center transition-all duration-200 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C58B17] ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <ArrowUp className="w-5 h-5" />
    </button>
  );
};
