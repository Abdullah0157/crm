'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { X, ExternalLink, Calendar as CalIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  CalendarEvent,
  EVENT_TOKENS,
  EventType,
  formatDayRange,
  formatTime,
  isSameDay,
} from './calendar-utils';

interface EventDetailSheetProps {
  open: boolean;
  onClose: () => void;
  selectedDate: Date | null;
  focusedEvent: CalendarEvent | null;
  events: CalendarEvent[];
}

const TYPE_ORDER: EventType[] = ['Meeting', 'FollowUp', 'Task'];

export function EventDetailSheet({
  open,
  onClose,
  selectedDate,
  focusedEvent,
  events,
}: EventDetailSheetProps) {
  // Close on escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const dateForList = focusedEvent?.date ?? selectedDate ?? new Date();
  const listEvents = events.filter((e) => isSameDay(e.date, dateForList));
  const grouped: Record<EventType, CalendarEvent[]> = { Meeting: [], FollowUp: [], Task: [] };
  for (const e of listEvents) grouped[e.type].push(e);

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      {/* Panel */}
      <aside
        className="fixed right-0 top-0 bottom-0 z-50 w-full sm:w-[400px] bg-card border-l border-border shadow-2xl flex flex-col animate-in slide-in-from-right duration-200"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-border flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Schedule for
            </p>
            <h2 className="text-base font-semibold text-foreground truncate">
              {formatDayRange(dateForList)}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {listEvents.length} event{listEvents.length !== 1 ? 's' : ''}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground p-1 rounded-md hover:bg-muted transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {listEvents.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-2 text-center text-muted-foreground/70 px-6">
              <CalIcon className="w-10 h-10 opacity-30" />
              <p className="text-sm font-medium">No events on this day</p>
              <p className="text-xs">Add a meeting, follow-up, or task from a lead.</p>
            </div>
          ) : (
            <div className="p-5 space-y-6">
              {TYPE_ORDER.map((type) => {
                const group = grouped[type];
                if (group.length === 0) return null;
                const t = EVENT_TOKENS[type];
                return (
                  <section key={type}>
                    <div className="flex items-center gap-2 mb-2">
                      <span className={cn('w-1.5 h-1.5 rounded-full', t.dot)} />
                      <h3 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {t.label} ({group.length})
                      </h3>
                    </div>
                    <div className="space-y-2">
                      {group.map((e) => {
                        const focused = focusedEvent?.id === e.id;
                        return (
                          <div
                            key={e.id}
                            className={cn(
                              'rounded-lg border p-3 space-y-1.5 transition-colors',
                              t.softBg,
                              'border-border',
                              focused && 'ring-2 ' + t.ring,
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-medium text-foreground truncate">
                                {e.title}
                              </span>
                              <span className={cn('text-[10px] font-semibold tabular-nums', t.text)}>
                                {formatTime(e.date)}
                              </span>
                            </div>
                            {e.subtitle && (
                              <p className="text-xs text-muted-foreground line-clamp-2">
                                {e.subtitle}
                              </p>
                            )}
                            <div className="flex items-center justify-between gap-2 pt-1">
                              <span className="text-[11px] text-muted-foreground/70 truncate">
                                {e.meta}
                              </span>
                              {e.lead && (
                                <Link
                                  href={`/leads/${e.lead.id}`}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline shrink-0"
                                >
                                  {e.lead.title}
                                  <ExternalLink className="w-3 h-3" />
                                </Link>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
