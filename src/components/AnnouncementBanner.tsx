import React, { useEffect, useState } from 'react';
import { ChevronRight, Megaphone, X } from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { Language, SchoolSettings } from '../types';
import { isSafeHref, normalizeLinkUrl } from '../utils/richText';

interface AnnouncementBannerProps {
  lang: Language;
  settings: SchoolSettings;
  onNavigateInternal?: (href: string) => boolean;
}

export const AnnouncementBanner: React.FC<AnnouncementBannerProps> = ({
  lang,
  settings,
  onNavigateInternal,
}) => {
  const t = TRANSLATIONS[lang];
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  const text = pickLocalized(
    settings as unknown as Record<string, unknown>,
    'announcementText',
    lang,
  ).trim();
  const rawField = (settings.announcementUrl || '').trim();
  const pipeIdx = rawField.indexOf('|');
  const parsedPipeLabel = pipeIdx !== -1 ? rawField.slice(0, pipeIdx).trim() : '';
  const rawUrl = pipeIdx !== -1 ? rawField.slice(pipeIdx + 1).trim() : rawField;
  const linkLabel =
    pickLocalized(
      settings as unknown as Record<string, unknown>,
      'announcementLinkLabel',
      lang,
    ).trim() ||
    parsedPipeLabel ||
    t.announcementDefaultLink;
  const normalizedUrl = rawUrl
    ? rawUrl.startsWith('/') || rawUrl.startsWith('#')
      ? rawUrl
      : normalizeLinkUrl(rawUrl)
    : '';
  const safeUrl = normalizedUrl && isSafeHref(normalizedUrl) ? normalizedUrl : '';
  const bannerKey = `${text}|${safeUrl}`;

  useEffect(() => {
    if (dismissedKey && dismissedKey !== bannerKey) {
      setDismissedKey(null);
    }
  }, [bannerKey, dismissedKey]);

  if (!settings.announcementEnabled || !text || dismissedKey === bannerKey) {
    return null;
  }

  const isInternal = safeUrl.startsWith('/') || safeUrl.startsWith('#');

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!safeUrl || !isInternal) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (onNavigateInternal && onNavigateInternal(safeUrl)) {
      e.preventDefault();
    }
  };

  return (
    <div
      role="region"
      aria-label="School announcement"
      className="bg-[#8B1E24] text-white border-b border-[#70161B]"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3">
        <div className="flex-1 flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-xs sm:text-sm min-w-0">
          <span className="inline-flex items-center gap-2 font-medium leading-snug">
            <Megaphone className="w-4 h-4 text-[#F6D58E] shrink-0" />
            <span>{text}</span>
          </span>

          {safeUrl && (
            <a
              href={safeUrl}
              target={isInternal ? undefined : '_blank'}
              rel={isInternal ? undefined : 'noopener noreferrer'}
              onClick={handleLinkClick}
              className="inline-flex items-center gap-1 font-semibold text-[#FDE68A] hover:text-white underline underline-offset-4 decoration-[#FDE68A]/70 transition-colors whitespace-nowrap shrink-0"
            >
              <span>{linkLabel}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <button
          type="button"
          onClick={() => setDismissedKey(bannerKey)}
          aria-label={t.announcementDismissLabel}
          className="w-7 h-7 rounded-md inline-flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
