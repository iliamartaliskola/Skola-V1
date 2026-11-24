import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, GraduationCap, Search, X } from 'lucide-react';
import { TRANSLATIONS } from '../locales';
import { Language, PublicStudent } from '../types';
import { routePaths } from '../utils/routing';

interface StudentsShowcasePageProps {
  lang: Language;
  students: PublicStudent[];
  onBackAbout: () => void;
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

export const StudentsShowcasePage: React.FC<StudentsShowcasePageProps> = ({
  lang,
  students,
  onBackAbout,
  onBackHome,
}) => {
  const t = TRANSLATIONS[lang];
  const [searchQuery, setSearchQuery] = useState('');
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});
  const [lightboxStudent, setLightboxStudent] = useState<PublicStudent | null>(null);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter((st) => st.displayName.toLowerCase().includes(q));
  }, [students, searchQuery]);

  const handleLinkClick = (e: React.MouseEvent, fn: () => void) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    fn();
  };

  useEffect(() => {
    if (!lightboxStudent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxStudent(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxStudent]);

  return (
    <div className="flex-1 bg-[#FBF9F5]">
      {/* Archival Header */}
      <div className="bg-[#F4EFE6]/75 border-b border-[#E5DDD0] py-8 sm:py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2.5 mb-6">
            <a
              href={routePaths.about()}
              onClick={(e) => handleLinkClick(e, onBackAbout)}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-[#8B1E24]" />
              <span>{t.backToAboutBtn}</span>
            </a>

            <a
              href="/"
              onClick={(e) => handleLinkClick(e, onBackHome)}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#57534E] bg-white/80 hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors"
            >
              <span>{t.backToHomeBtn}</span>
            </a>
          </div>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-2">
                {t.ourStudentsKicker}
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#1C1917] text-balance leading-tight mb-3">
                {t.ourStudentsTitle}
              </h1>
              <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
                {t.ourStudentsSubtitle}
              </p>
            </div>

            {students.length > 0 && (
              <div className="bg-white border border-[#E5DDD0] rounded-xl px-5 py-3.5 shrink-0 self-start md:self-auto">
                <p className="text-[11px] font-medium text-[#57534E]">{t.ourStudentsCountLabel}</p>
                <p className="font-display text-2xl sm:text-3xl font-semibold text-[#8B1E24] tabular-nums leading-tight">
                  {students.length}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Single Unified Portrait Gallery */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-6">
        {students.length === 0 ? (
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-[#F4EFE6] border border-[#E5DDD0] text-[#8B1E24] flex items-center justify-center mx-auto">
              <GraduationCap className="w-6 h-6" />
            </div>
            <p className="text-sm sm:text-base text-[#57534E] max-w-md mx-auto">
              {t.ourStudentsEmpty}
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs sm:text-sm text-[#57534E] tabular-nums">
                {t.ourStudentsCountLabel}:{' '}
                <strong className="font-semibold text-[#1C1917]">{filteredStudents.length}</strong>
              </p>
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.ourStudentsSearchPlaceholder}
                  className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm bg-white border border-[#E5DDD0] focus:border-[#8B1E24] rounded-xl text-[#1C1917] placeholder:text-[#78716C] focus:outline-none"
                />
              </div>
            </div>

            {filteredStudents.length === 0 ? (
              <div className="bg-white border border-[#E5DDD0] rounded-xl p-8 text-center text-sm text-[#57534E]">
                {t.searchNoResults}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
                {filteredStudents.map((student) => {
                  const hasPhoto = Boolean(student.photoUrl) && !failedPhotos[student.id];
                  const initials = getStudentInitials(student.displayName);

                  return (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() => {
                        if (hasPhoto) setLightboxStudent(student);
                      }}
                      className={`group bg-white border border-[#E5DDD0] hover:border-[#C58B17] rounded-2xl overflow-hidden text-left transition-colors flex flex-col ${
                        hasPhoto ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <div className="relative aspect-[3/4] w-full overflow-hidden bg-gradient-to-b from-[#F4EFE6] to-[#EAE1D2]">
                        {hasPhoto ? (
                          <img
                            src={student.photoUrl}
                            alt={student.displayName}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedPhotos((prev) => ({ ...prev, [student.id]: true }))
                            }
                            className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-4 relative">
                            <div className="absolute inset-3 border border-[#C58B17]/35 rounded-xl pointer-events-none" />
                            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/90 border border-[#C58B17]/60 flex items-center justify-center shadow-xs">
                              <span className="font-display text-2xl sm:text-3xl font-semibold text-[#8B1E24] tracking-wide">
                                {initials}
                              </span>
                            </div>
                          </div>
                        )}
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/20 via-transparent to-transparent pointer-events-none"
                        />
                      </div>

                      <div className="px-3.5 py-3 border-t border-[#E5DDD0] bg-white flex-1 flex items-center justify-center">
                        <h2 className="font-display text-sm sm:text-base font-semibold text-[#1C1917] group-hover:text-[#8B1E24] transition-colors text-center line-clamp-2">
                          {student.displayName}
                        </h2>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Portrait Lightbox */}
      {lightboxStudent && lightboxStudent.photoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxStudent.displayName}
          onClick={() => setLightboxStudent(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden max-w-md w-full shadow-2xl"
          >
            <div className="relative bg-[#F4EFE6]">
              <img
                src={lightboxStudent.photoUrl}
                alt={lightboxStudent.displayName}
                referrerPolicy="no-referrer"
                className="w-full max-h-[70dvh] object-contain mx-auto"
              />
              <button
                type="button"
                onClick={() => setLightboxStudent(null)}
                aria-label="დახურვა"
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/65 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 py-4 border-t border-[#E5DDD0] text-center bg-white">
              <p className="font-display text-xl font-semibold text-[#1C1917]">
                {lightboxStudent.displayName}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
