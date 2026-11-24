import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  Mail,
  MapPin,
  Pause,
  Phone,
  Play,
} from 'lucide-react';
import { INITIAL_ABOUT_FALLBACK } from '../data/initialContent';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { GalleryItem, Language, PublicDocument, PublicStudent, SchoolSettings } from '../types';
import { isSafeHref } from '../utils/richText';
import { routePaths } from '../utils/routing';
import { RichTextContent } from './RichTextContent';

interface AboutPageProps {
  lang: Language;
  settings: SchoolSettings;
  publicDocuments: PublicDocument[];
  galleryItems: GalleryItem[];
  publicStudents: PublicStudent[];
  onSelectGallery: (item: GalleryItem) => void;
  onOpenFullGallery: () => void;
  onOpenStudentsPage: () => void;
  onNavigateToSection: (sectionId: string) => void;
  onBackHome: () => void;
}

function getStudentInitials(displayName: string): string {
  const parts = displayName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ს';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
}

export const AboutPage: React.FC<AboutPageProps> = ({
  lang,
  settings,
  publicDocuments,
  galleryItems,
  publicStudents,
  onSelectGallery,
  onOpenFullGallery,
  onOpenStudentsPage,
  onNavigateToSection,
  onBackHome,
}) => {
  const t = TRANSLATIONS[lang];
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [failedStudentPhotos, setFailedStudentPhotos] = useState<Record<string, boolean>>({});
  const [autoScrollStudents, setAutoScrollStudents] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [studentsScrollPaused, setStudentsScrollPaused] = useState(false);
  const studentsScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoScrollStudents || studentsScrollPaused || publicStudents.length <= 2) return;
    const interval = window.setInterval(() => {
      const el = studentsScrollRef.current;
      if (!el) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 10) return;
      if (el.scrollLeft + 2 >= maxScroll) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: 250, behavior: 'smooth' });
      }
    }, 3400);
    return () => window.clearInterval(interval);
  }, [autoScrollStudents, studentsScrollPaused, publicStudents.length]);

  const scrollStudentsRibbon = (direction: -1 | 1) => {
    studentsScrollRef.current?.scrollBy({ left: direction * 270, behavior: 'smooth' });
  };

  const resolveAboutText = (
    key: 'aboutHistory' | 'aboutRules' | 'aboutAdmissions' | 'aboutOther',
  ): string => {
    const custom = pickLocalized(settings as unknown as Record<string, unknown>, key, lang).trim();
    if (custom) return custom;
    return pickLocalized(INITIAL_ABOUT_FALLBACK as unknown as Record<string, unknown>, key, lang);
  };

  const historyContent = resolveAboutText('aboutHistory');
  const rulesContent = resolveAboutText('aboutRules');
  const admissionsContent = resolveAboutText('aboutAdmissions');
  const otherContent = resolveAboutText('aboutOther');

  const aboutGalleryItems = galleryItems.filter((item) => Boolean(item.showInAbout));

  const scheduleDisplay =
    pickLocalized(settings as unknown as Record<string, unknown>, 'schedule', lang) ||
    t.hoursValue;
  const addressDisplay = settings.address || t.addressValue;
  const phoneDisplay = settings.phone || t.phoneValue;
  const emailDisplay = settings.email || t.emailValue;

  const getDocTypeLabel = (docType: PublicDocument['docType']) => {
    switch (docType) {
      case 'statute':
        return t.docTypeStatute;
      case 'rules':
        return t.docTypeRules;
      case 'admissions':
        return t.docTypeAdmissions;
      case 'report':
        return t.docTypeReport;
      default:
        return t.docTypeOther;
    }
  };

  const handleLinkClick = (e: React.MouseEvent, fn: () => void) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    fn();
  };

  const scrollToChapter = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const chapters = [
    { id: 'about-history', num: '01', label: t.aboutSectionHistory },
    { id: 'about-rules', num: '02', label: t.aboutSectionRules },
    { id: 'about-admissions', num: '03', label: t.aboutSectionAdmissions },
    { id: 'about-documents', num: '04', label: t.aboutSectionDocuments },
    { id: 'about-gallery', num: '05', label: t.aboutSectionGallery },
    { id: 'about-students', num: '06', label: t.aboutSectionStudents },
  ];

  return (
    <div className="flex-1 bg-[#FBF9F5]">
      {/* Archival Institutional Header */}
      <div className="bg-[#F4EFE6]/75 border-b border-[#E5DDD0] py-8 sm:py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, onBackHome)}
            className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors mb-6"
          >
            <ArrowLeft className="w-4 h-4 text-[#8B1E24]" />
            <span>{t.backToHomeBtn}</span>
          </a>

          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-2">
              {t.aboutPageKicker}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#1C1917] text-balance leading-tight mb-3">
              {t.aboutPageTitle}
            </h1>
            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
              {t.aboutPageSubtitle}
            </p>
          </div>

          {/* Chapter Navigation Strip */}
          <nav
            aria-label={t.aboutPageTitle}
            className="mt-7 pt-5 border-t border-[#E5DDD0] flex flex-wrap items-center gap-2"
          >
            {chapters.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => scrollToChapter(ch.id)}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium text-[#1C1917] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors cursor-pointer"
              >
                <span className="text-[#8B1E24] font-semibold tabular-nums">{ch.num}.</span>
                <span>{ch.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Main Content Chapters */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-14 sm:space-y-16">
        {/* 01 · History & Founding + Institutional Reference Sidebar */}
        <section
          id="about-history"
          className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 pb-14 border-b border-[#E5DDD0]"
        >
          <div className="lg:col-span-8">
            <p className="text-xs font-semibold tracking-wider text-[#8B1E24] tabular-nums mb-2">
              01 · {t.aboutSectionHistory}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] mb-5">
              {t.aboutSectionHistory}
            </h2>
            <div className="max-w-2xl text-sm sm:text-base text-[#44403C] leading-relaxed">
              <RichTextContent content={historyContent} />
            </div>
          </div>

          {/* Operational & Archival Facts Rail */}
          <aside className="lg:col-span-4">
            <div className="bg-white border border-[#E5DDD0] rounded-xl p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-[#1C1917] pb-3 border-b border-[#E5DDD0]">
                {t.addressHeading}
              </h3>
              <dl className="space-y-3 text-xs sm:text-sm text-[#57534E]">
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#8B1E24] shrink-0 mt-0.5" />
                  <div>
                    <dt className="sr-only">Schedule</dt>
                    <dd className="text-[#1C1917] font-medium">{scheduleDisplay}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#8B1E24] shrink-0 mt-0.5" />
                  <div>
                    <dt className="sr-only">Address</dt>
                    <dd>{addressDisplay}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-[#8B1E24] shrink-0 mt-0.5" />
                  <div>
                    <dt className="sr-only">Phone</dt>
                    <dd className="tabular-nums">{phoneDisplay}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-[#8B1E24] shrink-0 mt-0.5" />
                  <div>
                    <dt className="sr-only">Email</dt>
                    <dd className="break-all">{emailDisplay}</dd>
                  </div>
                </div>
              </dl>

              <div className="pt-3 border-t border-[#E5DDD0]">
                <a
                  href="/#register-contact"
                  onClick={(e) =>
                    handleLinkClick(e, () => onNavigateToSection('register-contact'))
                  }
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg transition-colors"
                >
                  <span>{t.ctaEnroll}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>
          </aside>
        </section>

        {/* 02 · Internal Rules & 03 · Admissions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pb-14 border-b border-[#E5DDD0]">
          <section
            id="about-rules"
            className="scroll-mt-24 bg-white border border-[#E5DDD0] rounded-xl p-6 sm:p-8 flex flex-col"
          >
            <p className="text-xs font-semibold tracking-wider text-[#8B1E24] tabular-nums mb-2">
              02 · {t.aboutSectionRules}
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#1C1917] mb-4 pb-4 border-b border-[#E5DDD0]">
              {t.aboutSectionRules}
            </h2>
            <div className="text-sm sm:text-base text-[#44403C] leading-relaxed flex-1">
              <RichTextContent content={rulesContent} />
            </div>
          </section>

          <section
            id="about-admissions"
            className="scroll-mt-24 bg-white border border-[#E5DDD0] rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6"
          >
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#8B1E24] tabular-nums mb-2">
                03 · {t.aboutSectionAdmissions}
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#1C1917] mb-4 pb-4 border-b border-[#E5DDD0]">
                {t.aboutSectionAdmissions}
              </h2>
              <div className="text-sm sm:text-base text-[#44403C] leading-relaxed">
                <RichTextContent content={admissionsContent} />
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5DDD0] flex flex-wrap items-center gap-3">
              <a
                href="/#register-contact"
                onClick={(e) => handleLinkClick(e, () => onNavigateToSection('register-contact'))}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg transition-colors"
              >
                <span>{t.ctaEnroll}</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="/#library-materials"
                onClick={(e) => handleLinkClick(e, () => onNavigateToSection('library-materials'))}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-[#F3EDE2] hover:bg-[#EAE1D2] rounded-lg transition-colors"
              >
                <span>{t.navLibrary}</span>
              </a>
            </div>
          </section>
        </div>

        {/* 04 · Public Documents & Additional Info */}
        <section id="about-documents" className="scroll-mt-24 pb-14 border-b border-[#E5DDD0]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-8">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold tracking-wider text-[#8B1E24] tabular-nums mb-2">
                04 · {t.aboutSectionDocuments}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
                {t.aboutSectionDocuments}
              </h2>
            </div>
            <div className="lg:col-span-7">
              <div className="max-w-2xl text-sm sm:text-base text-[#57534E] leading-relaxed">
                <RichTextContent content={otherContent} />
              </div>
            </div>
          </div>

          {publicDocuments.length === 0 ? (
            <div className="bg-white border border-[#E5DDD0] rounded-xl p-8 text-center text-sm text-[#57534E]">
              {t.aboutDocumentsEmpty}
            </div>
          ) : (
            <div className="bg-white border border-[#E5DDD0] rounded-xl divide-y divide-[#E5DDD0] overflow-hidden">
              {publicDocuments.map((docItem) => {
                const title = pickLocalized(
                  docItem as unknown as Record<string, unknown>,
                  'title',
                  lang,
                );
                const desc = pickLocalized(
                  docItem as unknown as Record<string, unknown>,
                  'description',
                  lang,
                );
                const validHref = isSafeHref(docItem.documentUrl);

                return (
                  <article
                    key={docItem.id}
                    className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FBF9F5]/70 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                        <span className="font-semibold text-[#C58B17]">
                          {getDocTypeLabel(docItem.docType)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{docItem.dateLabel}</span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#1C1917] flex items-start gap-2">
                        <FileText className="w-4 h-4 text-[#8B1E24] shrink-0 mt-1" />
                        <span>{title}</span>
                      </h3>
                      {desc && (
                        <div className="text-sm text-[#57534E] leading-relaxed max-w-2xl pl-6">
                          <RichTextContent content={desc} />
                        </div>
                      )}
                    </div>

                    {validHref && (
                      <a
                        href={docItem.documentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold text-[#8B1E24] bg-[#FBF9F5] hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                      >
                        <span>{t.aboutOpenDocumentBtn}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 05 · Historical Gallery Archive (Reuses Gallery Items Tagged showInAbout) */}
        <section id="about-gallery" className="scroll-mt-24 pb-14 border-b border-[#E5DDD0]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#8B1E24] tabular-nums mb-2">
                05 · {t.aboutSectionGallery}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
                {t.aboutSectionGallery}
              </h2>
            </div>

            <a
              href={routePaths.gallery()}
              onClick={(e) => handleLinkClick(e, onOpenFullGallery)}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-[#8B1E24] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
            >
              <span>{t.openFullGalleryBtn}</span>
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>

          {aboutGalleryItems.length === 0 ? (
            <div className="bg-white border border-[#E5DDD0] rounded-xl p-8 text-center text-sm text-[#57534E]">
              {t.aboutGalleryEmpty}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {aboutGalleryItems.map((item) => {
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
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                          }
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
                      <div className="flex items-center gap-1.5 text-xs text-[#57534E] mb-1">
                        <span className="font-medium text-[#C58B17]">{t.galleryAboutTag}</span>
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
          )}
        </section>

        {/* 06 · Our Students Horizontal Scroll Showcase (Photo + Name Only) */}
        <section id="about-students" className="scroll-mt-24">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-[#8B1E24] tabular-nums mb-2">
                06 · {t.aboutSectionStudents}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] mb-2">
                {t.aboutSectionStudents}
              </h2>
              <p className="text-sm text-[#57534E] leading-relaxed">{t.ourStudentsSubtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
              {publicStudents.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setAutoScrollStudents((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-medium text-[#1C1917] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors cursor-pointer"
                  >
                    {autoScrollStudents ? (
                      <>
                        <Pause className="w-3.5 h-3.5 text-[#8B1E24]" />
                        <span>{t.ourStudentsPauseLabel}</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-[#8B1E24]" />
                        <span>{t.ourStudentsAutoPlayLabel}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollStudentsRibbon(-1)}
                    aria-label="წინა მოსწავლე"
                    className="w-10 h-10 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] flex items-center justify-center text-[#1C1917] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollStudentsRibbon(1)}
                    aria-label="შემდეგი მოსწავლე"
                    className="w-10 h-10 rounded-lg bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] flex items-center justify-center text-[#1C1917] transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}

              <a
                href={routePaths.students()}
                onClick={(e) => handleLinkClick(e, onOpenStudentsPage)}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-[#8B1E24] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors whitespace-nowrap"
              >
                <span>{t.openStudentsPageBtn}</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          {publicStudents.length === 0 ? (
            <div className="bg-white border border-[#E5DDD0] rounded-xl p-8 text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#F4EFE6] border border-[#E5DDD0] text-[#8B1E24] flex items-center justify-center mx-auto">
                <GraduationCap className="w-5 h-5" />
              </div>
              <p className="text-sm text-[#57534E]">{t.ourStudentsEmpty}</p>
            </div>
          ) : (
            <>
              <div
                ref={studentsScrollRef}
                onMouseEnter={() => setStudentsScrollPaused(true)}
                onMouseLeave={() => setStudentsScrollPaused(false)}
                onTouchStart={() => setStudentsScrollPaused(true)}
                onTouchEnd={() => setStudentsScrollPaused(false)}
                className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-3 scroll-smooth"
              >
                {publicStudents.map((student) => {
                  const hasPhoto = Boolean(student.photoUrl) && !failedStudentPhotos[student.id];
                  const initials = getStudentInitials(student.displayName);

                  return (
                    <a
                      key={student.id}
                      href={routePaths.students()}
                      onClick={(e) => handleLinkClick(e, onOpenStudentsPage)}
                      className="group w-[205px] sm:w-[230px] shrink-0 snap-start bg-white border border-[#E5DDD0] hover:border-[#C58B17] rounded-2xl overflow-hidden transition-colors flex flex-col"
                    >
                      <div className="relative aspect-[3/4] w-full bg-gradient-to-b from-[#F4EFE6] to-[#EAE1D2] overflow-hidden">
                        {hasPhoto ? (
                          <img
                            src={student.photoUrl}
                            alt={student.displayName}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedStudentPhotos((prev) => ({ ...prev, [student.id]: true }))
                            }
                            className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center p-4 relative">
                            <div className="absolute inset-3 border border-[#C58B17]/35 rounded-xl pointer-events-none" />
                            <div className="w-16 h-16 rounded-full bg-white/90 border border-[#C58B17]/60 flex items-center justify-center shadow-xs">
                              <span className="font-display text-2xl font-semibold text-[#8B1E24] tracking-wide">
                                {initials}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="px-3.5 py-3 border-t border-[#E5DDD0] bg-white">
                        <p className="font-display text-base font-semibold text-[#1C1917] group-hover:text-[#8B1E24] transition-colors text-center truncate">
                          {student.displayName}
                        </p>
                      </div>
                    </a>
                  );
                })}
              </div>
              <p className="text-xs text-[#78716C] mt-1">{t.ourStudentsScrollHint}</p>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
