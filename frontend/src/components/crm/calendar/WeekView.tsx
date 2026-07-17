'use client';

import { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import {
  CalendarEvent,
  EVENT_TOKENS,
  EventType,
  DAY_LABELS_SHORT,
  addDays,
  startOfWeek,
  isToday,
  formatHour,
  formatTime,
} from './calendar-utils';

interface WeekViewProps {
  cursor: Date;
  events: CalendarEvent[];
  visibleTypes: Set<EventType>;
  onSelectEvent: (event: CalendarEvent) => void;
  onSelectDate: (date: Date) => void;
  isLoading: boolean;
}

const DEFAULT_START_HOUR = 7;
const DEFAULT_END_HOUR = 22; // 10 PM
const HOUR_HEIGHT = 56; // px per hour block

export function WeekView({
  cursor,
  events,
  visibleTypes,
  onSelectEvent,
  onSelectDate,
  isLoading,
}: WeekViewProps) {
  const [startHour, setStartHour] = useState(DEFAULT_START_HOUR);
  const [endHour, setEndHour] = useState(DEFAULT_END_HOUR);

  const weekStart = startOfWeek(cursor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const filtered = useMemo(
    () => events.filter((e) => visibleTypes.has(e.type)),
    [events, visibleTypes],
  );

  const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i);
  const now = new Date();
  const currentTimeOffset = ((now.getHours() - startHour) + now.getMinutes() / 60) * HOUR_HEIGHT;
  const showNowLine = now.getHours() >= startHour && now.getHours() <= endHour;

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      {/* Day headers */}
      <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-border bg-muted/30">
        <div /> {/* hour col spacer */}
        {days.map((d) => {
          const today = isToday(d);
          return (
            <button
              key={d.toISOString()}
              onClick={() => onSelectDate(d)}
              className={cn(
                'flex flex-col items-center gap-0.5 py-2.5 text-xs transition-colors hover:bg-muted/40 focus:outline-none focus-visible:bg-muted/50',
                today && 'bg-primary/8',
              )}
            >
              <span className="uppercase tracking-wider text-muted-foreground font-medium text-[10px]">
                {DAY_LABELS_SHORT[d.getDay()]}
              </span>
              <span
                className={cn(
                  'w-7 h-7 rounded-full flex items-center justify-center font-semibold tabular-nums',
                  today ? 'bg-primary text-primary-foreground' : 'text-foreground',
                )}
              >
                {d.getDate()}
              </span>
            </button>
          );
        })}
      </div>

      {/* Show-earlier button */}
      {startHour > 0 && (
        <button
          onClick={() => setStartHour(Math.max(0, startHour - 3))}
          className="w-full py-1.5 text-[10px] uppercase tracking-wider text-muted-foreground hover:bg-muted/30 border-b border-border transition-colors"
        >
          ↑ Show earlier hours
        </button>
      )}

      {/* Time grid */}
      <div className="relative overflow-auto max-h-[70vh]">
        <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] relative">
          {/* Hour column */}
          <div className="border-r border-border">
            {hours.map((h) => (
              <div
                key={h}
                className="text-[10px] text-muted-foreground text-right pr-2 font-medium tabular-nums"
                style={{ height: HOUR_HEIGHT }}
              >
                <span className="relative -top-1.5">{formatHour(h)}</span>
              </div>
            ))}
          </div>

          {/* Day columns */}
          {days.map((day) => {
            const dayEvents = filtered.filter(
              (e) =>
                e.date.getFullYear() === day.getFullYear() &&
                e.date.getMonth() === day.getMonth() &&
                e.date.getDate() === day.getDate(),
            );
            const today = isToday(day);
            return (
              <div key={day.toISOString()} className="relative border-r border-border last:border-r-0">
                {/* Hour lines */}
                {hours.map((h) => (
                  <div
                    key={h}
                    className="border-b border-border/60"
                    style={{ height: HOUR_HEIGHT }}
                  />
                ))}
                {/* Now line (only on today) */}
                {today && showNowLine && (
                  <div
                    className="absolute left-0 right-0 flex items-center pointer-events-none z-10"
                    style={{ top: currentTimeOffset }}
                  >
                    <div className="w-2 h-2 rounded-full bg-primary -ml-1" />
                    <div className="flex-1 h-px bg-primary" />
                  </div>
                )}

                {isLoading ? (
                  <div className="absolute inset-x-1 top-4 space-y-2">
                    <div className="h-8 rounded-md bg-muted animate-pulse" />
                    <div className="h-12 rounded-md bg-muted animate-pulse" />
                  </div>
                ) : (
                  dayEvents.map((e) => {
                    const hh = e.date.getHours() + e.date.getMinutes() / 60;
                    if (hh < startHour || hh > endHour) return null;
                    const top = (hh - startHour) * HOUR_HEIGHT;
                    // Approximate duration: meetings 45min, follow-ups 30min, tasks 30min
                    const heightPx =
                      e.type === 'Meeting' ? (45 / 60) * HOUR_HEIGHT : (30 / 60) * HOUR_HEIGHT;
                    const t = EVENT_TOKENS[e.type];
                    return (
                      <button
                        key={e.id}
                        onClick={() => onSelectEvent(e)}
                        className={cn(
                          'absolute left-1 right-1 rounded-md border text-left px-2 py-1 overflow-hidden transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2',
                          t.pill,
                          t.pillText,
                          t.ring,
                        )}
                        style={{ top, height: heightPx, minHeight: 22 }}
                        title={`${e.title} — ${formatTime(e.date)}`}
                      >
                        <div className="flex items-center gap-1 text-[10px] font-semibold leading-tight">
                          <span className={cn('w-1.5 h-1.5 rounded-full', t.dot)} />
                          {formatTime(e.date)}
                        </div>
                        <div className="text-[11px] font-medium truncate">{e.title}</div>
                      </button>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Show-later button */}
      {endHour < 23 && (
        <button
          onClick={() => setEndHour(Math.min(23, endHour + 3))}
          className="w-full py-1.5 text-[10px] uppercase tracking-wider text-muted-foreground hover:bg-muted/30 border-t border-border transition-colors"
        >
          ↓ Show later hours
        </button>
      )}
    </div>
  );
}
