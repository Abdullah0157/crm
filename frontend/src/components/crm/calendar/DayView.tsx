'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Video, Phone, MapPin, Bell, CheckSquare, Calendar as CalIcon } from 'lucide-react';
import {
  CalendarEvent,
  EVENT_TOKENS,
  EventType,
  isToday,
  formatHour,
  formatTime,
} from './calendar-utils';

interface DayViewProps {
  cursor: Date;
  events: CalendarEvent[];
  visibleTypes: Set<EventType>;
  onSelectEvent: (event: CalendarEvent) => void;
  isLoading: boolean;
}

const DEFAULT_START_HOUR = 7;
const DEFAULT_END_HOUR = 22;
const HOUR_HEIGHT = 72;

function eventIcon(e: CalendarEvent) {
  if (e.type === 'Meeting') {
    const raw = e.raw as { meetingType?: string };
    const t = raw?.meetingType;
    if (t === 'Video') return <Video className="w-3.5 h-3.5" />;
    if (t === 'Call') return <Phone className="w-3.5 h-3.5" />;
    if (t === 'InPerson') return <MapPin className="w-3.5 h-3.5" />;
    return <CalIcon className="w-3.5 h-3.5" />;
  }
  if (e.type === 'FollowUp') return <Bell className="w-3.5 h-3.5" />;
  return <CheckSquare className="w-3.5 h-3.5" />;
}

export function DayView({
  cursor,
  events,
  visibleTypes,
  onSelectEvent,
  isLoading,
}: DayViewProps) {
  const [startHour, setStartHour] = useState(DEFAULT_START_HOUR);
  const [endHour, setEndHour] = useState(DEFAULT_END_HOUR);

  const dayEvents = useMemo(
    () =>
      events.filter(
        (e) =>
          visibleTypes.has(e.type) &&
          e.date.getFullYear() === cursor.getFullYear() &&
          e.date.getMonth() === cursor.getMonth() &&
          e.date.getDate() === cursor.getDate(),
      ),
    [events, visibleTypes, cursor],
  );

  const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i);
  const now = new Date();
  const currentTimeOffset = (now.getHours() - startHour + now.getMinutes() / 60) * HOUR_HEIGHT;
  const showNowLine = isToday(cursor) && now.getHours() >= startHour && now.getHours() <= endHour;

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      {startHour > 0 && (
        <button
          onClick={() => setStartHour(Math.max(0, startHour - 3))}
          className="w-full py-1.5 text-[10px] uppercase tracking-wider text-muted-foreground hover:bg-muted/30 border-b border-border transition-colors"
        >
          ↑ Show earlier hours
        </button>
      )}

      <div className="relative overflow-auto max-h-[75vh]">
        <div className="grid grid-cols-[100px_1fr] relative">
          {/* Hour column */}
          <div className="border-r border-border">
            {hours.map((h) => (
              <div
                key={h}
                className="text-xs text-muted-foreground text-right pr-3 font-medium tabular-nums"
                style={{ height: HOUR_HEIGHT }}
              >
                <span className="relative -top-2">{formatHour(h)}</span>
              </div>
            ))}
          </div>

          {/* Event column */}
          <div className="relative">
            {hours.map((h) => (
              <div key={h} className="border-b border-border/50" style={{ height: HOUR_HEIGHT }} />
            ))}

            {showNowLine && (
              <div
                className="absolute left-0 right-0 flex items-center pointer-events-none z-10"
                style={{ top: currentTimeOffset }}
              >
                <div className="w-2.5 h-2.5 rounded-full bg-primary -ml-1.5" />
                <div className="flex-1 h-px bg-primary" />
                <span className="text-[10px] font-semibold text-primary px-1.5 py-0.5 rounded bg-primary/10 mr-2">
                  Now
                </span>
              </div>
            )}

            {isLoading ? (
              <div className="absolute inset-x-3 top-4 space-y-3">
                <div className="h-14 rounded-lg bg-muted animate-pulse" />
                <div className="h-20 rounded-lg bg-muted animate-pulse" />
                <div className="h-14 rounded-lg bg-muted animate-pulse" />
              </div>
            ) : dayEvents.length === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center gap-2 text-muted-foreground/60">
                <CalIcon className="w-10 h-10 opacity-30" />
                <p className="text-sm">No events scheduled</p>
                <p className="text-xs">Enjoy your day.</p>
              </div>
            ) : (
              dayEvents.map((e) => {
                const hh = e.date.getHours() + e.date.getMinutes() / 60;
                if (hh < startHour || hh > endHour) return null;
                const top = (hh - startHour) * HOUR_HEIGHT;
                const heightPx = e.type === 'Meeting' ? (45 / 60) * HOUR_HEIGHT : (40 / 60) * HOUR_HEIGHT;
                const t = EVENT_TOKENS[e.type];
                return (
                  <button
                    key={e.id}
                    onClick={() => onSelectEvent(e)}
                    className={cn(
                      'absolute left-3 right-3 rounded-lg border text-left px-3 py-2 overflow-hidden transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2',
                      t.pill,
                      t.ring,
                    )}
                    style={{ top, height: heightPx, minHeight: 44 }}
                  >
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
                      <span className={cn('flex items-center justify-center w-4 h-4 rounded', t.dot, 'text-white')}>
                        {eventIcon(e)}
                      </span>
                      <span className={t.pillText}>{e.type === 'FollowUp' ? 'Follow-up' : e.type}</span>
                      <span className="text-muted-foreground/70">· {formatTime(e.date)}</span>
                    </div>
                    <div className="text-sm font-medium text-foreground truncate mt-0.5">{e.title}</div>
                    {e.lead && (
                      <Link
                        href={`/leads/${e.lead.id}`}
                        onClick={(ev) => ev.stopPropagation()}
                        className="text-xs text-muted-foreground hover:text-primary hover:underline truncate block mt-0.5"
                      >
                        {e.lead.title}
                      </Link>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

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
