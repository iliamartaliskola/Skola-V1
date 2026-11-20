import React from 'react';
import { ArrowRight } from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { Language, SchoolSettings } from '../types';
import { routePaths } from '../utils/routing';
import { RichTextContent } from './RichTextContent';

interface ProgramSectionProps {
  lang: Language;
  searchQuery: string;
  settings: SchoolSettings;
  onOpenAbout?: () => void;
}

export const ProgramSection: React.FC<ProgramSectionProps> = ({
  lang,
  searchQuery,
  settings,
  onOpenAbout,
}) => {
  const t = TRANSLATIONS[lang];
  const q = searchQuery.trim().toLowerCase();
  const programLead =
    pickLocalized(settings as unknown as Record<string, unknown>, 'programLead', lang) ||
    t.programSectionLead;

  const handleAboutClick = (e: React.MouseEvent) => {
    if (!onOpenAbout) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onOpenAbout();
  };

  return (
    <section id="school-program" className="py-14 sm:py-20 border-b border-[#E5DDD0]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 4-Column Full-Width KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 pb-12 mb-12 border-b border-[#E5DDD0]">
          {t.statsBar.map((stat, idx) => (
            <div key={idx} className="bg-white border border-[#E5DDD0] rounded-xl p-5">
              <div className="font-display text-2xl sm:text-3xl font-semibold text-[#8B1E24] tabular-nums mb-1">
                {stat.value}
              </div>
              <p className="text-xs sm:text-sm text-[#57534E] leading-snug">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Section Heading */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 mb-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-2">
              {t.programSectionKicker}
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1917] text-balance leading-tight">
              {t.programSectionTitle}
            </h2>
          </div>
          <div className="lg:col-span-7 lg:pt-6">
            <div className="text-lg sm:text-xl text-[#57534E] leading-relaxed max-w-2xl">
              <RichTextContent
                content={programLead}
                className="inline [&>p:last-child]:inline"
              />
              <a
                href={routePaths.about()}
                onClick={handleAboutClick}
                className="inline-flex items-center gap-1.5 ml-2.5 text-base sm:text-lg font-semibold text-[#8B1E24] hover:text-[#6E161B] underline underline-offset-4 decoration-[#8B1E24]/40 hover:decoration-[#8B1E24] transition-colors whitespace-nowrap align-baseline"
              >
                <span>{t.openAboutPageBtn}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </a>
            </div>
          </div>
        </div>

        {/* Editorial 4-Pillar Curriculum Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {t.programPillars.map((pillar) => {
            const isMatch =
              q.length >= 2 &&
              (pillar.title.toLowerCase().includes(q) || pillar.desc.toLowerCase().includes(q));
            return (
              <article
                key={pillar.num}
                className={`bg-white rounded-xl p-6 sm:p-7 border transition-colors ${
                  isMatch ? 'border-[#8B1E24] ring-1 ring-[#8B1E24]/20' : 'border-[#E5DDD0]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-4 mb-3 pb-3 border-b border-[#E5DDD0]">
                  <h3 className="font-display text-xl font-semibold text-[#1C1917]">
                    <span className="text-[#8B1E24] mr-2 tabular-nums">{pillar.num}</span>
                    {pillar.title}
                  </h3>
                </div>
                <p className="text-xs font-medium text-[#C58B17] mb-2">{pillar.age}</p>
                <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">{pillar.desc}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
