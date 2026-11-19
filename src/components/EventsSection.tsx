import React, { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Calendar, CheckCircle2, MapPin, Share2 } from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { Language, SchoolEvent } from '../types';
import { stripHtml } from '../utils/richText';

interface EventsSectionProps {
  lang: Language;
  events: SchoolEvent[];
  searchQuery: string;
  onSelectEvent: (event: SchoolEvent) => void;
  onShareEvent: (event: SchoolEvent) => void;
  onOpenFullProjects: () => void;
}

export const EventsSection: React.FC<EventsSectionProps> = ({
  lang,
  events,
  searchQuery,
  onSelectEvent,
  onShareEvent,
  onOpenFullProjects,
}) => {
  const t = TRANSLATIONS[lang];
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const isSearching = searchQuery.trim().length >= 2;

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (filter !== 'all' && ev.eventType !== filter) return false;
      if (q.length >= 2) {
        const title = pickLocalized(ev as unknown as Record<string, unknown>, 'title', lang).toLowerCase();
        const desc = stripHtml(
          pickLocalized(ev as unknown as Record<string, unknown>, 'description', lang),
        ).toLowerCase();
        return title.includes(q) || desc.includes(q) || ev.location.toLowerCase().includes(q);
      }
      return true;
    });
  }, [events, filter, searchQuery, lang]);

  const visibleEvents = isSearching ? filteredEvents : filteredEvents.slice(0, 4);

  return (
    <section id="events-projects" className="py-14 sm:py-20 border-b border-[#E5DDD0] bg-[#F4EFE6]/45">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-2">
              {t.eventsKicker}
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1917] text-balance">
              {t.eventsTitle}
            </h2>
          </div>

          <div
            role="tablist"
            aria-label={t.eventsTitle}
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg self-start"
          >
            {(
              [
                { key: 'all', label: t.filterAll },
                { key: 'upcoming', label: t.filterUpcoming },
                { key: 'completed', label: t.filterCompleted },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={filter === tab.key}
                onClick={() => setFilter(tab.key)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === tab.key
                    ? 'bg-white text-[#8B1E24] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleEvents.length === 0 ? (
          <div className="bg-white border border-[#E5DDD0] rounded-xl p-10 text-center text-sm text-[#57534E]">
            {t.noEventsFound}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {visibleEvents.map((ev) => {
              const title = pickLocalized(ev as unknown as Record<string, unknown>, 'title', lang);
              const desc = stripHtml(
                pickLocalized(ev as unknown as Record<string, unknown>, 'description', lang),
              );
              const isImgBroken = !ev.imageUrl || failedImages[ev.id];

              return (
                <article
                  key={ev.id}
                  className="bg-white border border-[#E5DDD0] rounded-xl overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => onSelectEvent(ev)}
                    className="aspect-[16/9] bg-[#F3EDE2] overflow-hidden block w-full text-left cursor-pointer"
                  >
                    {!isImgBroken ? (
                      <img
                        src={ev.imageUrl}
                        alt={title}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => ({ ...prev, [ev.id]: true }))}
                        className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#F3EDE2] to-[#E5DDD0]">
                        <Calendar className="w-8 h-8 text-[#8B1E24] mb-2" />
                        <span className="font-display text-sm font-medium text-[#1C1917]">{title}</span>
                      </div>
                    )}
                  </button>

                  <div className="p-6 flex-1 flex flex-col">
                    {/* Clean unboxed metadata (zero-pill discipline) */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-2">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#8B1E24]">
                        {ev.eventType === 'upcoming' ? (
                          <Calendar className="w-3.5 h-3.5" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#C58B17]" />
                        )}
                        {ev.eventType === 'upcoming' ? t.eventUpcomingLabel : t.eventCompletedLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{ev.dateLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#78716C]" />
                        {ev.location}
                      </span>
                    </div>

                    <h3 className="font-display text-xl font-semibold text-[#1C1917] mb-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectEvent(ev)}
                        className="text-left hover:text-[#8B1E24] transition-colors cursor-pointer"
                      >
                        {title}
                      </button>
                    </h3>
                    <p className="text-sm sm:text-base text-[#57534E] leading-relaxed mb-5 flex-1 line-clamp-3">
                      {desc}
                    </p>

                    <div className="pt-3.5 border-t border-[#E5DDD0] flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectEvent(ev)}
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#8B1E24] hover:underline underline-offset-4 cursor-pointer"
                      >
                        <span>{t.readProjectBtn}</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onShareEvent(ev)}
                        aria-label={`${t.shareArticleBtn}: ${title}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#8B1E24] bg-[#F3EDE2] hover:bg-[#EAE1D2] rounded-lg transition-colors cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{t.shareArticleBtn}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={onOpenFullProjects}
            className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-semibold text-[#8B1E24] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <Calendar className="w-4 h-4" />
            <span className="tabular-nums">
              {t.openFullProjectsBtn} ({events.length})
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
};
