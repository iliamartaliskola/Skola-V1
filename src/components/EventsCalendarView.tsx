import React, { useMemo, useState } from 'react';
import Calendar from 'react-calendar';
import {
  ArrowUpRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  MessageSquare,
  Sparkles,
  Users,
} from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { CalendarNote, Language, SchoolEvent } from '../types';
import {
  formatCalendarDateHeading,
  formatMonthYearLabel,
  formatShortWeekdayLabel,
  fromDateKey,
  getSchoolHolidaysForYear,
  isSundaySchoolSessionDate,
  parseEventDateKey,
  SchoolHoliday,
  toDateKey,
} from '../utils/calendar';
import { stripHtml } from '../utils/richText';
import { routePaths } from '../utils/routing';

interface EventsCalendarViewProps {
  lang: Language;
  events: SchoolEvent[];
  calendarNotes?: CalendarNote[];
  onSelectEvent: (event: SchoolEvent) => void;
  compact?: boolean;
}

type CalendarLayer = 'all' | 'events' | 'sundays' | 'holidays';

export const EventsCalendarView: React.FC<EventsCalendarViewProps> = ({
  lang,
  events,
  calendarNotes = [],
  onSelectEvent,
  compact = false,
}) => {
  const t = TRANSLATIONS[lang];
  const today = useMemo(() => new Date(), []);

  const [selectedDate, setSelectedDate] = useState<Date>(() => today);
  const [activeStartDate, setActiveStartDate] = useState<Date>(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [layer, setLayer] = useState<CalendarLayer>('all');

  const activeYear = activeStartDate.getFullYear();
  const activeMonth = activeStartDate.getMonth();

  const holidayMap = useMemo(() => {
    const combined = new Map<string, SchoolHoliday[]>();
    for (const y of [activeYear - 1, activeYear, activeYear + 1]) {
      const yearMap = getSchoolHolidaysForYear(y);
      yearMap.forEach((items, key) => {
        combined.set(key, items);
      });
    }
    return combined;
  }, [activeYear]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, SchoolEvent[]>();
    for (const ev of events) {
      const key = parseEventDateKey(ev, activeYear);
      if (!key) continue;
      const list = map.get(key) || [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [events, activeYear]);

  const notesByDate = useMemo(() => {
    const map = new Map<string, CalendarNote[]>();
    for (const n of calendarNotes) {
      const key = (n.eventDate || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
      const list = map.get(key) || [];
      list.push(n);
      map.set(key, list);
    }
    return map;
  }, [calendarNotes]);

  const customHolidayDates = useMemo(() => {
    const set = new Set<string>();
    for (const n of calendarNotes) {
      const key = (n.eventDate || '').trim();
      if (n.noteType === 'holiday' && /^\d{4}-\d{2}-\d{2}$/.test(key)) {
        set.add(key);
      }
    }
    return set;
  }, [calendarNotes]);

  const showEvents = layer === 'all' || layer === 'events';
  const showSundays = layer === 'all' || layer === 'sundays';
  const showHolidays = layer === 'all' || layer === 'holidays';

  const selectedKey = toDateKey(selectedDate);
  const selectedDayEvents = showEvents ? eventsByDate.get(selectedKey) || [] : [];
  const allNotesForSelected = notesByDate.get(selectedKey) || [];
  const selectedDayNotes = allNotesForSelected.filter((n) =>
    n.noteType === 'holiday' ? showHolidays : showEvents,
  );
  const selectedDayHolidays = showHolidays ? holidayMap.get(selectedKey) || [] : [];
  const selectedDayIsSunday =
    showSundays && isSundaySchoolSessionDate(selectedDate, holidayMap, customHolidayDates);

  const monthHighlights = useMemo(() => {
    const prefix = `${activeYear}-${String(activeMonth + 1).padStart(2, '0')}-`;
    const items: Array<{
      dateKey: string;
      kind: 'event' | 'note' | 'holiday';
      title: string;
      event?: SchoolEvent;
    }> = [];

    if (showEvents) {
      eventsByDate.forEach((evList, key) => {
        if (key.startsWith(prefix)) {
          for (const ev of evList) {
            items.push({
              dateKey: key,
              kind: 'event',
              title: pickLocalized(ev as unknown as Record<string, unknown>, 'title', lang),
              event: ev,
            });
          }
        }
      });
    }

    notesByDate.forEach((nList, key) => {
      if (!key.startsWith(prefix)) return;
      for (const n of nList) {
        const isHolidayNote = n.noteType === 'holiday';
        if ((isHolidayNote && !showHolidays) || (!isHolidayNote && !showEvents)) continue;
        items.push({
          dateKey: key,
          kind: isHolidayNote ? 'holiday' : 'note',
          title: pickLocalized(n as unknown as Record<string, unknown>, 'title', lang),
        });
      }
    });

    if (showHolidays) {
      holidayMap.forEach((hList, key) => {
        if (key.startsWith(prefix)) {
          for (const h of hList) {
            items.push({
              dateKey: key,
              kind: 'holiday',
              title: lang === 'es' ? h.titleEs : lang === 'eu' ? h.titleEu : h.titleKa,
            });
          }
        }
      });
    }

    return items.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  }, [
    activeYear,
    activeMonth,
    eventsByDate,
    notesByDate,
    holidayMap,
    lang,
    showEvents,
    showHolidays,
  ]);

  const handleJumpToDateKey = (dateKey: string) => {
    const parsed = fromDateKey(dateKey);
    if (!parsed) return;
    setSelectedDate(parsed);
    setActiveStartDate(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
  };

  const handleJumpToday = () => {
    const now = new Date();
    setSelectedDate(now);
    setActiveStartDate(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  const getHolidayTitle = (h: SchoolHoliday) =>
    lang === 'es' ? h.titleEs : lang === 'eu' ? h.titleEu : h.titleKa;

  return (
    <div className="space-y-5">
      {/* Top Filter & Legend Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[#E5DDD0] rounded-xl px-4 py-3">
        <div
          role="tablist"
          aria-label={t.eventsViewCalendarLabel}
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg self-start"
        >
          {(
            [
              { key: 'all', label: t.calendarLegendAll },
              { key: 'events', label: t.calendarLegendEvents },
              { key: 'sundays', label: t.calendarLegendSundays },
              { key: 'holidays', label: t.calendarLegendHolidays },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={layer === tab.key}
              onClick={() => setLayer(tab.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                layer === tab.key
                  ? 'bg-white text-[#8B1E24] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#57534E]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#8B1E24] inline-block" aria-hidden="true" />
            <span>{t.calendarLegendEvents}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#C58B17] inline-block" aria-hidden="true" />
            <span>{t.calendarLegendSundays}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700 inline-block" aria-hidden="true" />
            <span>{t.calendarLegendHolidays}</span>
          </span>
          <button
            type="button"
            onClick={handleJumpToday}
            className="px-2.5 py-1 text-xs font-semibold text-[#8B1E24] bg-[#FBF9F5] hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-md transition-colors cursor-pointer"
          >
            {t.calendarTodayBtn}
          </button>
        </div>
      </div>

      {/* Main Two-Column Calendar + Day Agenda Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-2xl p-4 sm:p-6">
          <Calendar
            className="school-calendar"
            calendarType="iso8601"
            value={selectedDate}
            activeStartDate={activeStartDate}
            onActiveStartDateChange={({ activeStartDate: nextStart }) => {
              if (nextStart) setActiveStartDate(nextStart);
            }}
            onChange={(val) => {
              if (val instanceof Date) {
                setSelectedDate(val);
              } else if (Array.isArray(val) && val[0] instanceof Date) {
                setSelectedDate(val[0]);
              }
            }}
            prevLabel={<ChevronLeft className="w-4 h-4 mx-auto" />}
            nextLabel={<ChevronRight className="w-4 h-4 mx-auto" />}
            prev2Label={null}
            next2Label={null}
            formatMonthYear={(_locale, date) => formatMonthYearLabel(date, lang)}
            formatShortWeekday={(_locale, date) => formatShortWeekdayLabel(date, lang)}
            tileContent={({ date, view }) => {
              if (view !== 'month') return null;
              const key = toDateKey(date);
              const notesOnDay = notesByDate.get(key) || [];
              const hasMeetingOrNotice =
                showEvents && notesOnDay.some((n) => n.noteType !== 'holiday');
              const hasCustomHoliday =
                showHolidays && notesOnDay.some((n) => n.noteType === 'holiday');

              const hasEvent =
                (showEvents && (eventsByDate.get(key)?.length || 0) > 0) || hasMeetingOrNotice;
              const hasHoliday =
                (showHolidays && (holidayMap.get(key)?.length || 0) > 0) || hasCustomHoliday;
              const hasSunday =
                showSundays && isSundaySchoolSessionDate(date, holidayMap, customHolidayDates);
              if (!hasEvent && !hasHoliday && !hasSunday) return null;

              const isSelected = key === selectedKey;
              return (
                <div className="flex items-center justify-center gap-1 mt-1.5" aria-hidden="true">
                  {hasEvent && (
                    <span
                      className={`w-2 h-2 rounded-xs ${
                        isSelected ? 'bg-white' : 'bg-[#8B1E24]'
                      }`}
                    />
                  )}
                  {hasSunday && (
                    <span
                      className={`w-2 h-2 rounded-xs ${
                        isSelected ? 'bg-[#FBF3E0]' : 'bg-[#C58B17]'
                      }`}
                    />
                  )}
                  {hasHoliday && (
                    <span
                      className={`w-2 h-2 rounded-xs ${
                        isSelected ? 'bg-emerald-200' : 'bg-emerald-700'
                      }`}
                    />
                  )}
                </div>
              );
            }}
          />
        </div>

        {/* Selected Day Details Panel */}
        <aside className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="border-b border-[#E5DDD0] pb-4">
            <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-1">
              {t.eventsViewCalendarLabel}
            </p>
            <h3 className="font-display text-lg sm:text-xl font-semibold text-[#1C1917] tabular-nums">
              {formatCalendarDateHeading(selectedDate, lang)}
            </h3>
          </div>

          {/* Day Agenda Items */}
          <div className="space-y-3">
            {selectedDayNotes.map((note) => {
              const title = pickLocalized(note as unknown as Record<string, unknown>, 'title', lang);
              const body = pickLocalized(note as unknown as Record<string, unknown>, 'note', lang);
              const isHoliday = note.noteType === 'holiday';
              const isMeeting = note.noteType === 'meeting';

              return (
                <div
                  key={note.id}
                  className={`p-4 rounded-xl border space-y-1.5 ${
                    isHoliday
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : 'bg-[#FBF9F5] border-[#8B1E24]/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${
                        isHoliday ? 'text-emerald-800' : 'text-[#8B1E24]'
                      }`}
                    >
                      {isHoliday ? (
                        <Sparkles className="w-3.5 h-3.5" />
                      ) : isMeeting ? (
                        <Users className="w-3.5 h-3.5" />
                      ) : (
                        <MessageSquare className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {note.category?.trim()
                          ? note.category.trim()
                          : isHoliday
                            ? t.calendarHolidayBadge
                            : isMeeting
                              ? t.calendarNoteMeetingBadge
                              : t.calendarNoteNoticeBadge}
                      </span>
                    </span>
                    {note.timeLabel && (
                      <span className="text-[#57534E] font-medium tabular-nums">
                        {note.timeLabel}
                      </span>
                    )}
                  </div>

                  <h4 className="font-display text-base font-semibold text-[#1C1917] leading-snug">
                    {title}
                  </h4>

                  {body && (
                    <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed whitespace-pre-line">
                      {body}
                    </p>
                  )}
                </div>
              );
            })}

            {selectedDayEvents.map((ev) => {
              const title = pickLocalized(ev as unknown as Record<string, unknown>, 'title', lang);
              const desc = stripHtml(
                pickLocalized(ev as unknown as Record<string, unknown>, 'description', lang),
              );
              return (
                <div
                  key={ev.id}
                  className="p-4 rounded-xl bg-[#FBF9F5] border border-[#E5DDD0] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#8B1E24]">
                      {ev.eventType === 'upcoming' ? (
                        <CalendarIcon className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#C58B17]" />
                      )}
                      {ev.eventType === 'upcoming' ? t.eventUpcomingLabel : t.eventCompletedLabel}
                    </span>
                    <span className="text-[#57534E] tabular-nums">{ev.dateLabel}</span>
                  </div>

                  <h4 className="font-display text-base font-semibold text-[#1C1917] leading-snug">
                    {title}
                  </h4>

                  <p className="inline-flex items-center gap-1 text-xs text-[#57534E]">
                    <MapPin className="w-3.5 h-3.5 text-[#78716C] shrink-0" />
                    <span>{ev.location}</span>
                  </p>

                  {!compact && desc && (
                    <p className="text-xs text-[#57534E] leading-relaxed line-clamp-2">{desc}</p>
                  )}

                  <div className="pt-1">
                    <a
                      href={routePaths.project(ev.id)}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                        e.preventDefault();
                        onSelectEvent(ev);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B1E24] hover:underline underline-offset-4"
                    >
                      <span>{t.readProjectBtn}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}

            {selectedDayIsSunday && (
              <div className="p-4 rounded-xl bg-[#FBF3E0]/65 border border-[#C58B17]/35 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8A5D08]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{t.calendarLegendSundays}</span>
                </div>
                <p className="font-display text-sm sm:text-base font-semibold text-[#1C1917]">
                  {t.calendarSundaySessionTitle}
                </p>
                <p className="text-xs text-[#57534E] leading-relaxed">
                  {t.calendarSundaySessionDesc}
                </p>
                <p className="inline-flex items-center gap-1 text-xs text-[#57534E] pt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-[#8A5D08]" />
                  <span>Cl. Reyes Católicos, 20, Vitoria-Gasteiz</span>
                </p>
              </div>
            )}

            {selectedDayHolidays.map((holiday, idx) => (
              <div
                key={`${holiday.dateKey}-${idx}`}
                className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t.calendarHolidayBadge}</span>
                </div>
                <p className="text-sm font-medium text-[#1C1917]">{getHolidayTitle(holiday)}</p>
              </div>
            ))}

            {selectedDayNotes.length === 0 &&
              selectedDayEvents.length === 0 &&
              selectedDayHolidays.length === 0 &&
              !selectedDayIsSunday && (
                <div className="p-5 rounded-xl bg-[#FBF9F5] border border-[#E5DDD0] text-center text-xs sm:text-sm text-[#57534E]">
                  {t.calendarSelectedDayEmpty}
                </div>
              )}
          </div>

          {/* Month Quick Highlights */}
          <div className="pt-4 border-t border-[#E5DDD0] space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
              {t.calendarMonthItemsTitle}
            </h4>
            {monthHighlights.length === 0 ? (
              <p className="text-xs text-[#78716C]">{t.calendarSelectedDayEmpty}</p>
            ) : (
              <ul className="divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-xl overflow-hidden bg-[#FBF9F5]">
                {monthHighlights.map((item, index) => (
                  <li key={`${item.dateKey}-${item.kind}-${index}`}>
                    <button
                      type="button"
                      onClick={() => handleJumpToDateKey(item.dateKey)}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-[#F3EDE2] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-xs shrink-0 ${
                            item.kind === 'holiday' ? 'bg-emerald-700' : 'bg-[#8B1E24]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-medium text-[#1C1917] truncate">
                          {item.title}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-[#57534E] tabular-nums shrink-0">
                        {item.dateKey.slice(8, 10)}.{item.dateKey.slice(5, 7)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
