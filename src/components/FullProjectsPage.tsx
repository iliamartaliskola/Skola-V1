import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CalendarDays,
  CheckCircle2,
  LayoutGrid,
  MapPin,
  Search,
  Share2,
  X,
} from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { CalendarNote, Language, SchoolEvent } from '../types';
import { stripHtml } from '../utils/richText';
import { routePaths } from '../utils/routing';
import { EventsCalendarView } from './EventsCalendarView';

interface FullProjectsPageProps {
  lang: Language;
  events: SchoolEvent[];
  calendarNotes?: CalendarNote[];
  initialViewMode?: 'list' | 'calendar';
  onViewModeChange?: (mode: 'list' | 'calendar') => void;
  onSelectEvent: (event: SchoolEvent) => void;
  onShareEvent: (event: SchoolEvent) => void;
  onBackHome: () => void;
}

export const FullProjectsPage: React.FC<FullProjectsPageProps> = ({
  lang,
  events,
  calendarNotes = [],
  initialViewMode = 'list',
  onViewModeChange,
  onSelectEvent,
  onShareEvent,
  onBackHome,
}) => {
  const t = TRANSLATIONS[lang];
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>(initialViewMode);
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [localQuery, setLocalQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setViewMode(initialViewMode);
  }, [initialViewMode]);

  const handleSetViewMode = (mode: 'list' | 'calendar') => {
    setViewMode(mode);
    onViewModeChange?.(mode);
  };

  const filteredEvents = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (filter !== 'all' && ev.eventType !== filter) return false;
      if (q.length >= 2) {
        const title = pickLocalized(ev as unknown as Record<string, unknown>, 'title', lang).toLowerCase();
        const desc = stripHtml(
          pickLocalized(ev as unknown as Record<string, unknown>, 'description', lang),
        ).toLowerCase();
        return (
          title.includes(q) ||
          desc.includes(q) ||
          ev.location.toLowerCase().includes(q) ||
          ev.dateLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [events, filter, localQuery, lang]);

  const handleLinkClick = (e: React.MouseEvent, fn: () => void) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    fn();
  };

  return (
    <div className="flex-1 bg-[#FBF9F5]">
      <div className="bg-[#F4EFE6]/70 border-b border-[#E5DDD0] py-8 sm:py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, onBackHome)}
            className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors mb-6"
          >
            <ArrowLeft className="w-4 h-4 text-[#8B1E24]" />
            <span>{t.backToHomeBtn}</span>
          </a>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-2">
                {t.eventsKicker}
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1917] text-balance mb-2">
                {t.fullProjectsTitle}
              </h1>
              <p className="text-sm sm:text-base text-[#57534E] max-w-2xl">
                {t.fullProjectsSubtitle}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row md:flex-col items-start md:items-end gap-2 self-start md:self-auto md:ml-auto shrink-0">
              {/* List / Calendar Toggle */}
              <div
                role="group"
                aria-label={t.eventsViewCalendarLabel}
                className="inline-flex items-center gap-1 p-1 bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => handleSetViewMode('list')}
                  aria-pressed={viewMode === 'list'}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    viewMode === 'list'
                      ? 'bg-white text-[#8B1E24] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>{t.eventsViewListLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSetViewMode('calendar')}
                  aria-pressed={viewMode === 'calendar'}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    viewMode === 'calendar'
                      ? 'bg-white text-[#8B1E24] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span>{t.eventsViewCalendarLabel}</span>
                </button>
              </div>

              <div
                role="tablist"
                aria-label={t.fullProjectsTitle}
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg"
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
          </div>

          <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative max-w-xl w-full">
              <Search className="w-4 h-4 text-[#57534E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={localQuery}
                onChange={(e) => setLocalQuery(e.target.value)}
                placeholder={t.filterBySearchLabel}
                className="w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm bg-white border border-[#E5DDD0] rounded-xl focus:outline-none focus:border-[#8B1E24]"
              />
              {localQuery && (
                <button
                  type="button"
                  onClick={() => setLocalQuery('')}
                  aria-label={t.searchClear}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <p className="text-xs font-medium text-[#57534E] tabular-nums shrink-0">
              {filteredEvents.length} {t.eventsTitle}
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {viewMode === 'calendar' ? (
          <EventsCalendarView
            lang={lang}
            events={filteredEvents}
            calendarNotes={calendarNotes}
            onSelectEvent={onSelectEvent}
          />
        ) : filteredEvents.length === 0 ? (
          <div className="bg-white border border-[#E5DDD0] rounded-xl p-10 text-center text-sm text-[#57534E]">
            {t.noEventsFound}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEvents.map((ev) => {
              const title = pickLocalized(ev as unknown as Record<string, unknown>, 'title', lang);
              const descText = stripHtml(
                pickLocalized(ev as unknown as Record<string, unknown>, 'description', lang),
              );
              const isImgBroken = !ev.imageUrl || failedImages[ev.id];
              const projectHref = routePaths.project(ev.id);

              return (
                <article
                  key={ev.id}
                  className="bg-white border border-[#E5DDD0] rounded-xl overflow-hidden flex flex-col"
                >
                  <a
                    href={projectHref}
                    onClick={(e) => handleLinkClick(e, () => onSelectEvent(ev))}
                    className="aspect-[16/10] bg-[#F3EDE2] overflow-hidden block w-full"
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
                  </a>

                  <div className="p-5 sm:p-6 flex-1 flex flex-col">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-2.5">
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
                    </div>

                    <h2 className="font-display text-xl font-semibold text-[#1C1917] leading-snug mb-2">
                      <a
                        href={projectHref}
                        onClick={(e) => handleLinkClick(e, () => onSelectEvent(ev))}
                        className="hover:text-[#8B1E24] transition-colors"
                      >
                        {title}
                      </a>
                    </h2>

                    <p className="inline-flex items-center gap-1 text-xs text-[#57534E] mb-3">
                      <MapPin className="w-3.5 h-3.5 text-[#78716C] shrink-0" />
                      <span className="truncate">{ev.location}</span>
                    </p>

                    <p className="text-sm text-[#57534E] leading-relaxed mb-5 flex-1 line-clamp-3">
                      {descText}
                    </p>

                    <div className="pt-3.5 border-t border-[#E5DDD0] flex items-center justify-between gap-3">
                      <a
                        href={projectHref}
                        onClick={(e) => handleLinkClick(e, () => onSelectEvent(ev))}
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#8B1E24] hover:underline underline-offset-4"
                      >
                        <span>{t.readProjectBtn}</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </a>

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
      </div>
    </div>
  );
};
