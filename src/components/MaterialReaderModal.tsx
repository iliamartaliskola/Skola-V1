import React, { useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  Headphones,
  Share2,
  Video,
  X,
} from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { ElectronicMaterial, Language } from '../types';
import { parseEmbedInput } from '../utils/richText';
import { RichTextContent } from './RichTextContent';

interface MaterialReaderModalProps {
  lang: Language;
  material: ElectronicMaterial | null;
  onClose: () => void;
  onShare: (material: ElectronicMaterial) => void;
}

function getEmbedPreviewIfSupported(rawUrl: string) {
  const url = (rawUrl || '').trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const isRichPreviewHost =
      host === 'youtu.be' ||
      host.endsWith('youtube.com') ||
      host.endsWith('vimeo.com') ||
      host === 'drive.google.com' ||
      host.endsWith('canva.com') ||
      host.endsWith('facebook.com');
    if (!isRichPreviewHost) return null;
    return parseEmbedInput(url);
  } catch {
    return null;
  }
}

export const MaterialReaderModal: React.FC<MaterialReaderModalProps> = ({
  lang,
  material,
  onClose,
  onShare,
}) => {
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    if (!material) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [material, onClose]);

  const embedConfig = useMemo(
    () => (material ? getEmbedPreviewIfSupported(material.resourceUrl) : null),
    [material],
  );

  if (!material) return null;

  const title = pickLocalized(material as unknown as Record<string, unknown>, 'title', lang);
  const description = pickLocalized(
    material as unknown as Record<string, unknown>,
    'description',
    lang,
  );

  const getSubjectLabel = (sub: ElectronicMaterial['subject']) => {
    if (sub === 'language') return t.subjectLanguage;
    if (sub === 'history') return t.subjectHistory;
    if (sub === 'geography') return t.subjectGeography;
    return t.subjectCulture;
  };

  const getFormatIcon = (fmt: ElectronicMaterial['format']) => {
    if (fmt === 'Video') return <Video className="w-4 h-4 text-[#8B1E24]" />;
    if (fmt === 'Audio') return <Headphones className="w-4 h-4 text-[#8B1E24]" />;
    return <FileText className="w-4 h-4 text-[#8B1E24]" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FBF9F5] w-full h-[100dvh] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="material-reader-title"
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
            {getFormatIcon(material.format)}
            <span className="font-semibold text-[#8B1E24] shrink-0">{material.format}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{getSubjectLabel(material.subject)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums truncate">{material.ageGroup}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onShare(material)}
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
            {getFormatIcon(material.format)}
            <span className="font-semibold text-[#8B1E24]">{material.format}</span>
            <span aria-hidden="true">·</span>
            <span>{getSubjectLabel(material.subject)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{material.ageGroup}</span>
          </div>

          <h1
            id="material-reader-title"
            className="font-display text-2xl sm:text-4xl lg:text-[2.5rem] font-semibold text-[#1C1917] leading-[1.2] text-balance mb-6"
          >
            {title}
          </h1>

          {embedConfig && (
            <div className="mb-8 bg-white border border-[#E5DDD0] rounded-2xl p-3 sm:p-4 overflow-hidden">
              <div className="rich-embed">
                <iframe
                  src={embedConfig.src}
                  title={title}
                  width={embedConfig.width}
                  height={embedConfig.height}
                  allow={embedConfig.allow}
                  scrolling={embedConfig.scrolling}
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  style={{ border: 'none', overflow: 'hidden', maxWidth: '100%' }}
                />
              </div>
            </div>
          )}

          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-10 space-y-6">
            <RichTextContent
              content={description}
              className="max-w-none space-y-4 text-base sm:text-[17px] text-[#1C1917] leading-relaxed"
            />

            <div className="pt-6 border-t border-[#E5DDD0] flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs sm:text-sm text-[#57534E]">
                <span className="font-medium text-[#1C1917]">{material.format}</span>
                {' · '}
                <span>{getSubjectLabel(material.subject)}</span>
                {' · '}
                <span className="tabular-nums">{material.ageGroup}</span>
              </div>

              <a
                href={material.resourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-xl transition-colors whitespace-nowrap"
              >
                <span>{t.openExternalResourceBtn}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};
