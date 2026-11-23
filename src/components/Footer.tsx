import React from 'react';
import { GraduationCap } from 'lucide-react';
import { IMAGES } from '../data/initialContent';
import { TRANSLATIONS } from '../locales';
import { Language, SchoolSettings } from '../types';
import { routePaths } from '../utils/routing';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterProps {
  lang: Language;
  settings: SchoolSettings;
  onNavigate: (sectionId: string) => void;
  onOpenAbout?: () => void;
  onOpenProjects?: () => void;
  onOpenLibrary?: () => void;
  onOpenBlog?: () => void;
  onOpenStudentPortal?: () => void;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
}

const LEGAL_LABELS: Record<Language, { privacy: string; terms: string }> = {
  ka: {
    privacy: 'კონფიდენციალურობა',
    terms: 'მომსახურების პირობები',
  },
  es: {
    privacy: 'Privacidad',
    terms: 'Términos de servicio',
  },
  eu: {
    privacy: 'Pribatutasuna',
    terms: 'Zerbitzu baldintzak',
  },
};

export const Footer: React.FC<FooterProps> = ({
  lang,
  settings,
  onNavigate,
  onOpenAbout,
  onOpenProjects,
  onOpenLibrary,
  onOpenBlog,
  onOpenStudentPortal,
  onOpenPrivacy,
  onOpenTerms,
}) => {
  const t = TRANSLATIONS[lang];
  const legal = LEGAL_LABELS[lang];
  const facebookUrl = settings.facebookUrl || 'https://www.facebook.com/ilia.martali.skola';
  const youtubeUrl = settings.youtubeUrl || 'https://www.youtube.com/@iliamartaliskola';
  const addressDisplay = settings.address || t.addressValue;
  const phoneDisplay = settings.phone || t.phoneValue;

  const handleLinkClick = (e: React.MouseEvent, fn: () => void) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    fn();
  };

  return (
    <footer className="bg-[#F4EFE6] py-12 border-t border-[#E5DDD0]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-8 border-b border-[#E5DDD0]">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-white overflow-hidden border border-[#C58B17]/70 shrink-0 flex items-center justify-center">
              <img
                src={IMAGES.schoolCrest}
                alt={t.brandShort}
                className="w-full h-full object-cover scale-[1.03]"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <p className="font-display text-base font-semibold text-[#1C1917]">{t.brandShort}</p>
              <p className="text-xs text-[#57534E]">{t.footerTech}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs font-medium text-[#57534E]">
            <a
              href="/#school-program"
              onClick={(e) => handleLinkClick(e, () => onNavigate('school-program'))}
              className="hover:text-[#8B1E24] py-1"
            >
              {t.navSchool}
            </a>
            <a
              href={routePaths.about()}
              onClick={(e) =>
                handleLinkClick(e, () =>
                  onOpenAbout ? onOpenAbout() : onNavigate('school-program'),
                )
              }
              className="hover:text-[#8B1E24] py-1"
            >
              {t.navAbout}
            </a>
            <a
              href={routePaths.projects()}
              onClick={(e) =>
                handleLinkClick(e, () =>
                  onOpenProjects ? onOpenProjects() : onNavigate('events-projects'),
                )
              }
              className="hover:text-[#8B1E24] py-1"
            >
              {t.navProjects}
            </a>
            <a
              href={routePaths.library()}
              onClick={(e) =>
                handleLinkClick(e, () =>
                  onOpenLibrary ? onOpenLibrary() : onNavigate('library-materials'),
                )
              }
              className="hover:text-[#8B1E24] py-1"
            >
              {t.navLibrary}
            </a>
            <a
              href={routePaths.blog()}
              onClick={(e) =>
                handleLinkClick(e, () =>
                  onOpenBlog ? onOpenBlog() : onNavigate('gallery-blog'),
                )
              }
              className="hover:text-[#8B1E24] py-1"
            >
              {t.navGalleryBlog}
            </a>
            <a
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#8B1E24] font-semibold py-1"
            >
              Facebook
            </a>
            <a
              href={youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#8B1E24] font-semibold py-1"
            >
              YouTube
            </a>
            {onOpenStudentPortal && (
              <a
                href={routePaths.studentPortal()}
                onClick={(e) => handleLinkClick(e, onOpenStudentPortal)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8B1E24] hover:bg-[#70161B] text-white font-semibold transition-colors shadow-xs"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>{t.footerStudentPortalBtn}</span>
              </a>
            )}
            <PWAInstallButton lang={lang} variant="compact" />
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#57534E]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <p>{t.footerRights}</p>
            <a
              href={routePaths.privacy()}
              onClick={(e) =>
                handleLinkClick(e, () =>
                  onOpenPrivacy ? onOpenPrivacy() : (window.location.href = routePaths.privacy()),
                )
              }
              className="hover:text-[#8B1E24] underline underline-offset-2"
            >
              {legal.privacy}
            </a>
            <a
              href={routePaths.terms()}
              onClick={(e) =>
                handleLinkClick(e, () =>
                  onOpenTerms ? onOpenTerms() : (window.location.href = routePaths.terms()),
                )
              }
              className="hover:text-[#8B1E24] underline underline-offset-2"
            >
              {legal.terms}
            </a>
          </div>
          <p className="tabular-nums">
            {addressDisplay} · {phoneDisplay}
          </p>
        </div>
      </div>
    </footer>
  );
};
