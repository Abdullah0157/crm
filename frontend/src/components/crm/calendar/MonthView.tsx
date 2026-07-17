'use client';

import { cn } from '@/lib/utils';
import {
  CalendarEvent,
  EVENT_TOKENS,
  EventType,
  DAY_LABELS_SHORT,
  addDays,
  startOfMonth,
  isSameDay,
  isToday,
  isWeekend,
} from './calendar-utils';

interface MonthViewProps {
  cursor: Date;
  events: CalendarEvent[];
  visibleTypes: Set<EventType>;
  selectedDate: Date | null;
  onSelectDate: (date: Date) => void;
  isLoading: boolean;
}

export function MonthView({
  cursor,
  events,
  visibleTypes,
  selectedDate,
  onSelectDate,
  isLoading,
}: MonthViewProps) {
  // Build a 42-cell grid: leading days from prev month, current month days, trailing days from next month
  const monthStart = startOfMonth(cursor);
  const leadingBlank = monthStart.getDay(); // Sunday = 0
  const gridStart = addDays(monthStart, -leadingBlank);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

  // Group events by ISO date string for O(1) lookup
  const eventsByDay = new Map<string, CalendarEvent[]>();
  for (const e of events) {
    if (!visibleTypes.has(e.type)) continue;
    const key = e.date.toDateString();
    const list = eventsByDay.get(key) ?? [];
    list.push(e);
    eventsByDay.set(key, list);
  }

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      {/* Weekday header */}
      <div className="grid grid-cols-7 border-b border-border bg-muted/30">
        {DAY_LABELS_SHORT.map((d) => (
          <div
            key={d}
            className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-center py-2.5"
          >
            {d}
          </div>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-7 divide-x divide-y divide-border">
        {cells.map((date, i) => {
          const inMonth = date.getMonth() === cursor.getMonth();
          const dayEvents = eventsByDay.get(date.toDateString()) ?? [];
          const isSelected = selectedDate && isSameDay(date, selectedDate);
          const today = isToday(date);
          const weekend = isWeekend(date);
          return (
            <button
              type="button"
              key={i}
              onClick={() => onSelectDate(date)}
              className={cn(
                'group relative min-h-24 sm:min-h-28 flex flex-col items-start gap-1 p-2 text-left transition-colors',
                'hover:bg-muted/40 focus:outline-none focus-visible:bg-muted/50',
                !inMonth && 'bg-transparent',
                weekend && inMonth && 'bg-muted/10',
                isSelected && 'bg-primary/8 ring-2 ring-primary/40 ring-inset',
              )}
            >
              <span
                className={cn(
                  'text-xs font-medium leading-none tabular-nums px-1.5 py-1 rounded-md transition-colors',
                  !inMonth && 'text-muted-foreground/40',
                  inMonth && !today && 'text-foreground',
                  today && 'bg-primary text-primary-foreground font-semibold',
                )}
              >
                {date.getDate()}
              </span>

              {isLoading ? (
                <div className="w-full space-y-1 mt-1">
                  <div className="h-4 rounded bg-muted animate-pulse" />
                  <div className="h-4 rounded bg-muted animate-pulse w-3/4" />
                </div>
              ) : dayEvents.length > 0 ? (
                <div className="w-full space-y-1 mt-0.5">
                  {dayEvents.slice(0, 3).map((e) => {
                    const t = EVENT_TOKENS[e.type];
                    return (
                      <div
                        key={e.id}
                        className={cn(
                          'flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] leading-tight border font-medium truncate',
                          t.pill,
                          t.pillText,
                        )}
                        title={`${e.type}: ${e.title}`}
                      >
                        <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', t.dot)} />
                        <span className="truncate">{e.title}</span>
                      </div>
                    );
                  })}
                  {dayEvents.length > 3 && (
                    <div className="text-[10px] font-semibold text-muted-foreground pl-1">
                      +{dayEvents.length - 3} more
                    </div>
                  )}
                </div>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
