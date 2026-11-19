import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { TRANSLATIONS } from '../locales';
import { Language } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  lang: Language;
  registrationOpen: boolean;
  onNavigate: (sectionId: string) => void;
  onGoHome?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ lang, registrationOpen, onNavigate, onGoHome }) => {
  const t = TRANSLATIONS[lang];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { id: 'school-program', label: t.navSchool },
    { id: 'events-projects', label: t.navProjects },
    { id: 'library-materials', label: t.navLibrary },
    { id: 'gallery-blog', label: t.navGalleryBlog },
    { id: 'registration-contact', label: t.navContact },
  ];

  const primaryCtaLabel = registrationOpen ? t.ctaEnroll : t.ctaContactShort;

  const handleLinkClick = (id: string) => {
    setMobileMenuOpen(false);
    onNavigate(id);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E5DDD0]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            setMobileMenuOpen(false);
            if (onGoHome) {
              onGoHome();
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          className="font-display text-base sm:text-xl font-semibold tracking-tight text-[#1C1917] hover:text-[#8B1E24] transition-colors whitespace-nowrap shrink-0"
        >
          {t.brandShort}
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#57534E]"
        >
          {navItems.map((item) => (
            <a
              key={item.id}
              href={`/#${item.id}`}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                handleLinkClick(item.id);
              }}
              className="hover:text-[#8B1E24] hover:underline underline-offset-4 decoration-[#8B1E24]/50 transition-colors whitespace-nowrap shrink-0 py-2"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Hamburger */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="/#registration-contact"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              handleLinkClick('registration-contact');
            }}
            className="hidden sm:inline-flex items-center justify-center min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E24]"
          >
            {primaryCtaLabel}
          </a>

          <button
            type="button"
            aria-label="Menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#1C1917] hover:bg-[#F3EDE2] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E5DDD0] bg-[#FBF9F5] px-4 py-4 space-y-2 shadow-sm">
          {navItems.map((item) => (
            <a
              key={item.id}
              href={`/#${item.id}`}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                handleLinkClick(item.id);
              }}
              className="block w-full min-h-[44px] text-left px-3 py-2.5 text-base font-medium text-[#1C1917] hover:bg-[#F3EDE2] rounded-lg transition-colors"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-2 space-y-2">
            <button
              type="button"
              onClick={() => handleLinkClick('registration-contact')}
              className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg transition-colors cursor-pointer"
            >
              {primaryCtaLabel}
            </button>
            <PWAInstallButton lang={lang} variant="block" />
          </div>
        </div>
      )}
    </header>
  );
};
