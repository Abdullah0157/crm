'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { MonthView } from '@/components/crm/calendar/MonthView';
import { WeekView } from '@/components/crm/calendar/WeekView';
import { DayView } from '@/components/crm/calendar/DayView';
import { EventDetailSheet } from '@/components/crm/calendar/EventDetailSheet';
import {
  CalendarEvent,
  EVENT_TOKENS,
  EventType,
  RawCalendarData,
  addDays,
  addMonths,
  endOfDay,
  endOfMonth,
  endOfWeek,
  formatDayRange,
  formatMonthRange,
  formatWeekRange,
  normalizeEvents,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from '@/components/crm/calendar/calendar-utils';

type ViewMode = 'month' | 'week' | 'day';

export default function CalendarPage() {
  const [view, setView] = useState<ViewMode>('month');
  const [cursor, setCursor] = useState(new Date());
  const [visibleTypes, setVisibleTypes] = useState<Set<EventType>>(
    () => new Set<EventType>(['Meeting', 'FollowUp', 'Task']),
  );
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [focusedEvent, setFocusedEvent] = useState<CalendarEvent | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Compute range based on view
  const range = useMemo(() => {
    if (view === 'month') return { from: startOfMonth(cursor), to: endOfMonth(cursor) };
    if (view === 'week') return { from: startOfWeek(cursor), to: endOfWeek(cursor) };
    return { from: startOfDay(cursor), to: endOfDay(cursor) };
  }, [view, cursor]);

  const { data: raw, isLoading } = useQuery<RawCalendarData>({
    queryKey: ['calendar', view, range.from.toISOString(), range.to.toISOString()],
    queryFn: async () => {
      const res = await api.get(
        `/calendar?from=${range.from.toISOString()}&to=${range.to.toISOString()}`,
      );
      return res.data;
    },
  });

  const events = useMemo(() => normalizeEvents(raw), [raw]);
  const visibleEvents = useMemo(
    () => events.filter((e) => visibleTypes.has(e.type)),
    [events, visibleTypes],
  );
  const totalEvents = visibleEvents.length;

  // Navigation
  const goPrev = useCallback(() => {
    if (view === 'month') setCursor((c) => addMonths(c, -1));
    else if (view === 'week') setCursor((c) => addDays(c, -7));
    else setCursor((c) => addDays(c, -1));
  }, [view]);

  const goNext = useCallback(() => {
    if (view === 'month') setCursor((c) => addMonths(c, 1));
    else if (view === 'week') setCursor((c) => addDays(c, 7));
    else setCursor((c) => addDays(c, 1));
  }, [view]);

  const goToday = useCallback(() => {
    setCursor(new Date());
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); goPrev(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goNext(); }
      else if (e.key.toLowerCase() === 't') goToday();
      else if (e.key.toLowerCase() === 'm') setView('month');
      else if (e.key.toLowerCase() === 'w') setView('week');
      else if (e.key.toLowerCase() === 'd') setView('day');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goPrev, goNext, goToday]);

  // Auto-collapse to Day on very small screens (basic responsiveness)
  useEffect(() => {
    const check = () => {
      if (window.innerWidth < 640) setView('day');
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const rangeLabel =
    view === 'month' ? formatMonthRange(cursor)
    : view === 'week' ? formatWeekRange(cursor)
    : formatDayRange(cursor);

  const toggleType = (type: EventType) => {
    setVisibleTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };

  const handleSelectDate = (date: Date) => {
    setSelectedDate(date);
    setFocusedEvent(null);
    setSheetOpen(true);
  };

  const handleSelectEvent = (event: CalendarEvent) => {
    setSelectedDate(event.date);
    setFocusedEvent(event);
    setSheetOpen(true);
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="border-b border-border/50 px-4 sm:px-6 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground leading-tight">Calendar</h1>
            <p className="text-xs text-muted-foreground">
              {totalEvents} event{totalEvents !== 1 ? 's' : ''} in this {view}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Nav */}
          <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-0.5">
            <button
              onClick={goToday}
              className="px-2.5 h-7 text-xs font-medium text-foreground rounded-md hover:bg-muted transition-colors"
              title="Today (T)"
            >
              Today
            </button>
            <div className="w-px h-4 bg-border" />
            <button
              onClick={goPrev}
              className="p-1 rounded-md hover:bg-muted transition-colors"
              title="Previous (←)"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={goNext}
              className="p-1 rounded-md hover:bg-muted transition-colors"
              title="Next (→)"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <span className="text-sm font-semibold text-foreground min-w-[9rem] px-1">
            {rangeLabel}
          </span>

          {/* View toggle */}
          <div className="hidden sm:flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5">
            {(['month', 'week', 'day'] as ViewMode[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={cn(
                  'px-3 h-7 text-xs font-medium rounded-md capitalize transition-colors',
                  view === v
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted',
                )}
                title={`${v[0].toUpperCase()}${v.slice(1)} view (${v[0].toUpperCase()})`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="px-4 sm:px-6 py-3 border-b border-border/40 flex items-center gap-2 flex-wrap">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mr-1">
          Filter:
        </span>
        {(['Meeting', 'FollowUp', 'Task'] as EventType[]).map((type) => {
          const active = visibleTypes.has(type);
          const t = EVENT_TOKENS[type];
          return (
            <button
              key={type}
              onClick={() => toggleType(type)}
              className={cn(
                'inline-flex items-center gap-1.5 pl-1.5 pr-2.5 h-6 rounded-full border text-xs font-medium transition-all',
                active
                  ? cn(t.pill, t.pillText)
                  : 'bg-transparent border-border text-muted-foreground/60 hover:text-foreground',
              )}
            >
              <span
                className={cn(
                  'w-2 h-2 rounded-full transition-opacity',
                  t.dot,
                  !active && 'opacity-30',
                )}
              />
              {type === 'FollowUp' ? 'Follow-ups' : `${type}s`}
            </button>
          );
        })}
        <span className="ml-auto text-[10px] text-muted-foreground/60 hidden sm:inline">
          <kbd className="px-1 py-0.5 rounded border border-border text-[9px] font-semibold">M</kbd> ·{' '}
          <kbd className="px-1 py-0.5 rounded border border-border text-[9px] font-semibold">W</kbd> ·{' '}
          <kbd className="px-1 py-0.5 rounded border border-border text-[9px] font-semibold">D</kbd>{' '}
          to switch view ·{' '}
          <kbd className="px-1 py-0.5 rounded border border-border text-[9px] font-semibold">T</kbd> today
        </span>
      </div>

      {/* View body */}
      <div className="flex-1 overflow-auto p-4 sm:p-6">
        {view === 'month' && (
          <MonthView
            cursor={cursor}
            events={events}
            visibleTypes={visibleTypes}
            selectedDate={selectedDate}
            onSelectDate={handleSelectDate}
            isLoading={isLoading}
          />
        )}
        {view === 'week' && (
          <WeekView
            cursor={cursor}
            events={events}
            visibleTypes={visibleTypes}
            onSelectEvent={handleSelectEvent}
            onSelectDate={handleSelectDate}
            isLoading={isLoading}
          />
        )}
        {view === 'day' && (
          <DayView
            cursor={cursor}
            events={events}
            visibleTypes={visibleTypes}
            onSelectEvent={handleSelectEvent}
            isLoading={isLoading}
          />
        )}
      </div>

      {/* Slide-over */}
      <EventDetailSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        selectedDate={selectedDate}
        focusedEvent={focusedEvent}
        events={events}
      />
    </div>
  );
}
