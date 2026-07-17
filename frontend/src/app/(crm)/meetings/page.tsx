'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  CalendarDays,
  Phone,
  Video,
  MapPin,
  ExternalLink,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  Link2,
  Clock,
  Users,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Meeting {
  id: number;
  title: string;
  meetingDateTime: string;
  durationMinutes: number | null;
  meetingType: 'Call' | 'Video' | 'InPerson';
  meetingLink: string | null;
  notes: string | null;
  outcome: string | null;
  isActive: boolean;
  lead: {
    id: number;
    title: string;
    source: { id: number; name: string; platform: string } | null;
    agent: { id: number; fullName: string } | null;
  };
  bookedBy: { id: number; fullName: string };
  attendees: { id: number; name: string | null; email: string }[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const DAY_LABELS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function formatTime(iso: string): string {
  const d = new Date(iso);
  let h = d.getHours();
  const m = d.getMinutes();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, '0')} ${ampm}`;
}

function formatDateTime(iso: string, isToday: boolean, isTomorrow: boolean): string {
  if (isToday || isTomorrow) return formatTime(iso);
  const d = new Date(iso);
  const mon = MONTH_NAMES[d.getMonth()].slice(0, 3);
  return `${mon} ${d.getDate()} · ${formatTime(iso)}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// ─── Mini Calendar ────────────────────────────────────────────────────────────

interface MiniCalendarProps {
  calMonth: Date;
  onPrev: () => void;
  onNext: () => void;
  selectedDay: number | null;
  onSelectDay: (day: number | null) => void;
  meetings: Meeting[];
}

function MiniCalendar({
  calMonth,
  onPrev,
  onNext,
  selectedDay,
  onSelectDay,
  meetings,
}: MiniCalendarProps) {
  const year = calMonth.getFullYear();
  const month = calMonth.getMonth();
  const today = new Date();

  const startDay = new Date(year, month, 1).getDay();
  const offset = (startDay + 6) % 7; // Monday-first
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  function meetingsOnDay(day: number): boolean {
    return meetings.some((m) => {
      const d = new Date(m.meetingDateTime);
      return d.getDate() === day && d.getMonth() === month && d.getFullYear() === year;
    });
  }

  const cells: (number | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  // Pad to complete last row
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="select-none">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={onPrev}
          className="p-1 rounded hover:bg-muted transition-colors"
          aria-label="Previous month"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-sm font-semibold">
          {MONTH_NAMES[month]} {year}
        </span>
        <button
          onClick={onNext}
          className="p-1 rounded hover:bg-muted transition-colors"
          aria-label="Next month"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Day labels */}
      <div className="grid grid-cols-7 mb-1">
        {DAY_LABELS.map((l) => (
          <div key={l} className="text-center text-[10px] font-medium text-muted-foreground py-0.5">
            {l}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-y-0.5">
        {cells.map((day, i) => {
          if (!day) return <div key={`empty-${i}`} />;

          const isToday =
            today.getDate() === day &&
            today.getMonth() === month &&
            today.getFullYear() === year;
          const isSelected = selectedDay === day;
          const hasMeeting = meetingsOnDay(day);

          return (
            <button
              key={day}
              onClick={() => onSelectDay(isSelected ? null : day)}
              className={cn(
                'flex flex-col items-center justify-center w-7 h-7 mx-auto rounded-full text-xs transition-all',
                isSelected && 'bg-primary text-primary-foreground font-semibold',
                !isSelected && isToday && 'ring-2 ring-primary ring-offset-1 font-semibold',
                !isSelected && !isToday && 'hover:bg-muted',
              )}
            >
              <span>{day}</span>
              {hasMeeting && !isSelected && (
                <span
                  className={cn(
                    'w-1 h-1 rounded-full mt-0.5',
                    isToday ? 'bg-primary' : 'bg-muted-foreground/60',
                  )}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Meeting Card ─────────────────────────────────────────────────────────────

interface MeetingCardProps {
  meeting: Meeting;
  isPast: boolean;
  isToday: boolean;
  isTomorrow: boolean;
  onNavigateLead: (id: number) => void;
}

function MeetingCard({ meeting, isPast, isToday, isTomorrow, onNavigateLead }: MeetingCardProps) {
  const TypeIcon =
    meeting.meetingType === 'Call'
      ? Phone
      : meeting.meetingType === 'Video'
      ? Video
      : MapPin;

  const iconColor =
    meeting.meetingType === 'Call'
      ? 'text-blue-500'
      : meeting.meetingType === 'Video'
      ? 'text-violet-500'
      : 'text-orange-500';

  const iconBg =
    meeting.meetingType === 'Call'
      ? 'bg-blue-500/10'
      : meeting.meetingType === 'Video'
      ? 'bg-violet-500/10'
      : 'bg-orange-500/10';

  const typeLabel =
    meeting.meetingType === 'Call'
      ? 'Call'
      : meeting.meetingType === 'Video'
      ? 'Video'
      : 'In Person';

  const displayedAttendees = meeting.attendees.slice(0, 3);
  const extraAttendees = meeting.attendees.length - 3;

  return (
    <div
      className={cn(
        'bg-card border border-border rounded-xl p-4 hover:border-primary/20 hover:shadow-sm transition-all',
        isPast && 'opacity-75',
      )}
    >
      <div className="flex items-start gap-3">
        {/* Type icon */}
        <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5', iconBg)}>
          <TypeIcon className={cn('w-4 h-4', iconColor)} strokeWidth={1.8} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <span className="font-medium text-sm leading-tight truncate">{meeting.title}</span>
            <span className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0">
              {formatDateTime(meeting.meetingDateTime, isToday, isTomorrow)}
            </span>
          </div>

          {/* Meta row */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-muted-foreground">
            <span>{typeLabel}</span>
            {meeting.durationMinutes && (
              <>
                <span>·</span>
                <span className="flex items-center gap-0.5">
                  <Clock className="w-3 h-3" />
                  {meeting.durationMinutes} min
                </span>
              </>
            )}
            {meeting.meetingLink && (
              <>
                <span>·</span>
                <a
                  href={meeting.meetingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-0.5 text-primary hover:underline"
                >
                  <Link2 className="w-3 h-3" />
                  Link
                </a>
              </>
            )}
            <span>·</span>
            <span>{meeting.bookedBy.fullName}</span>
          </div>

          {/* Lead */}
          <button
            onClick={() => onNavigateLead(meeting.lead.id)}
            className="flex items-center gap-1 mt-1.5 text-xs text-muted-foreground hover:text-primary transition-colors group"
          >
            <span className="text-muted-foreground/60 group-hover:text-primary/60">→</span>
            <span className="truncate max-w-[240px]">{meeting.lead.title}</span>
            <ExternalLink className="w-3 h-3 flex-shrink-0" />
          </button>

          {/* Attendees + outcome */}
          <div className="flex items-center justify-between mt-2">
            {meeting.attendees.length > 0 && (
              <div className="flex items-center gap-1">
                <Users className="w-3 h-3 text-muted-foreground/60" />
                <div className="flex flex-wrap gap-1">
                  {displayedAttendees.map((a) => (
                    <span
                      key={a.id}
                      className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-muted text-[10px] text-muted-foreground"
                    >
                      {a.name ?? a.email.split('@')[0]}
                    </span>
                  ))}
                  {extraAttendees > 0 && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-muted text-[10px] text-muted-foreground">
                      +{extraAttendees} more
                    </span>
                  )}
                </div>
              </div>
            )}

            {meeting.outcome && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 text-[10px] font-medium ml-auto">
                <CheckCircle2 className="w-3 h-3" />
                Done
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Section ──────────────────────────────────────────────────────────────────

interface SectionProps {
  label: string;
  meetings: Meeting[];
  sectionRef?: React.RefObject<HTMLDivElement>;
  isPast?: boolean;
  isToday?: boolean;
  isTomorrow?: boolean;
  onNavigateLead: (id: number) => void;
}

function Section({ label, meetings, sectionRef, isPast, isToday, isTomorrow, onNavigateLead }: SectionProps) {
  if (meetings.length === 0) return null;
  return (
    <div ref={sectionRef} className="mb-8">
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
        {label}
      </h3>
      <div className="flex flex-col gap-3">
        {meetings.map((m) => (
          <MeetingCard
            key={m.id}
            meeting={m}
            isPast={!!isPast}
            isToday={!!isToday}
            isTomorrow={!!isTomorrow}
            onNavigateLead={onNavigateLead}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="bg-card border border-border rounded-xl p-4 animate-pulse">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-muted flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="flex justify-between">
            <div className="h-3.5 bg-muted rounded w-1/2" />
            <div className="h-3 bg-muted rounded w-16" />
          </div>
          <div className="h-3 bg-muted rounded w-3/4" />
          <div className="h-3 bg-muted rounded w-1/3" />
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MeetingsPage() {
  const router = useRouter();

  // ── State ──
  const [search, setSearch] = useState('');
  const [showCall, setShowCall] = useState(true);
  const [showVideo, setShowVideo] = useState(true);
  const [showInPerson, setShowInPerson] = useState(true);
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [jumpTo, setJumpTo] = useState<'today' | 'upcoming' | 'past' | null>(null);

  // ── Refs for scroll ──
  const todayRef = useRef<HTMLDivElement>(null);
  const upcomingRef = useRef<HTMLDivElement>(null);
  const pastRef = useRef<HTMLDivElement>(null);

  // ── Query ──
  const { data: meetings = [], isLoading, isError } = useQuery<Meeting[]>({
    queryKey: ['meetings'],
    queryFn: async () => {
      const res = await api.get('/meetings');
      return res.data;
    },
  });

  useEffect(() => {
    if (isError) toast.error('Failed to load meetings');
  }, [isError]);

  // ── Jump to scroll ──
  useEffect(() => {
    if (!jumpTo) return;
    const refMap = {
      today: todayRef,
      upcoming: upcomingRef,
      past: pastRef,
    };
    const el = refMap[jumpTo]?.current;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setJumpTo(null);
  }, [jumpTo]);

  // ── Filtering ──
  const filtered = useMemo(() => {
    return meetings.filter((m) => {
      // Type filter
      if (m.meetingType === 'Call' && !showCall) return false;
      if (m.meetingType === 'Video' && !showVideo) return false;
      if (m.meetingType === 'InPerson' && !showInPerson) return false;

      // Selected calendar day
      if (selectedDay !== null) {
        const d = new Date(m.meetingDateTime);
        if (
          d.getDate() !== selectedDay ||
          d.getMonth() !== calMonth.getMonth() ||
          d.getFullYear() !== calMonth.getFullYear()
        ) {
          return false;
        }
      }

      // Search
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !m.title.toLowerCase().includes(q) &&
          !m.lead.title.toLowerCase().includes(q)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [meetings, showCall, showVideo, showInPerson, selectedDay, calMonth, search]);

  // ── Grouping ──
  const groups = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(startOfToday.getTime() + 86400000);
    const endOfTomorrow = new Date(endOfToday.getTime() + 86400000);
    const endOfWeek = new Date(startOfToday.getTime() + 7 * 86400000);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const sorted = [...filtered].sort(
      (a, b) => new Date(a.meetingDateTime).getTime() - new Date(b.meetingDateTime).getTime(),
    );

    const todayMeetings: Meeting[] = [];
    const tomorrowMeetings: Meeting[] = [];
    const thisWeekMeetings: Meeting[] = [];
    const thisMonthMeetings: Meeting[] = [];
    const upcomingMeetings: Meeting[] = [];
    const pastMeetings: Meeting[] = [];

    for (const m of sorted) {
      const t = new Date(m.meetingDateTime).getTime();
      if (t < startOfToday.getTime()) {
        pastMeetings.push(m);
      } else if (t < endOfToday.getTime()) {
        todayMeetings.push(m);
      } else if (t < endOfTomorrow.getTime()) {
        tomorrowMeetings.push(m);
      } else if (t < endOfWeek.getTime()) {
        thisWeekMeetings.push(m);
      } else if (t <= endOfMonth.getTime()) {
        thisMonthMeetings.push(m);
      } else {
        upcomingMeetings.push(m);
      }
    }

    // Past meetings: reverse-chronological (most recent first)
    pastMeetings.reverse();

    return {
      today: todayMeetings,
      tomorrow: tomorrowMeetings,
      thisWeek: thisWeekMeetings,
      thisMonth: thisMonthMeetings,
      upcoming: upcomingMeetings,
      past: pastMeetings,
    };
  }, [filtered]);

  // ── Upcoming count (future meetings only) ──
  const upcomingCount = useMemo(() => {
    const now = new Date();
    return meetings.filter((m) => new Date(m.meetingDateTime) >= now).length;
  }, [meetings]);

  const navigateLead = (id: number) => router.push(`/leads/${id}`);

  const prevMonth = () =>
    setCalMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const nextMonth = () =>
    setCalMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));

  // ── Selected day label ──
  const selectedDayLabel = useMemo(() => {
    if (selectedDay === null) return null;
    const d = new Date(calMonth.getFullYear(), calMonth.getMonth(), selectedDay);
    return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }, [selectedDay, calMonth]);

  const today = new Date();
  const todayLabel = today.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const hasAnyMeetings =
    groups.today.length +
      groups.tomorrow.length +
      groups.thisWeek.length +
      groups.thisMonth.length +
      groups.upcoming.length +
      groups.past.length >
    0;

  const typeFilterActive = !showCall || !showVideo || !showInPerson;
  const noneVisible = filtered.length === 0 && !isLoading;

  return (
    <div className="flex flex-col h-full">
      {/* ── Page Header ── */}
      <div className="flex items-center gap-3 px-6 py-4 border-b border-border bg-background/80 backdrop-blur-sm flex-shrink-0">
        <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center">
          <CalendarDays className="w-4 h-4 text-cyan-500" strokeWidth={1.8} />
        </div>
        <h1 className="text-base font-semibold">Meetings</h1>
        {upcomingCount > 0 && (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">
            {upcomingCount} upcoming
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search meetings…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-sm bg-muted/50 border border-border rounded-lg outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 w-52 transition-all"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="flex flex-1 overflow-hidden">
        {/* ── Left Panel ── */}
        <aside className="w-[260px] flex-shrink-0 border-r border-border bg-muted/20 flex flex-col p-4 overflow-y-auto">
          {/* Mini Calendar */}
          <MiniCalendar
            calMonth={calMonth}
            onPrev={prevMonth}
            onNext={nextMonth}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
            meetings={meetings}
          />

          <div className="border-t border-border my-4" />

          {/* Type Filters */}
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Type
            </p>
            <div className="flex flex-col gap-1.5">
              {[
                { label: 'Call', value: showCall, set: setShowCall, color: 'text-blue-500' },
                { label: 'Video', value: showVideo, set: setShowVideo, color: 'text-violet-500' },
                { label: 'In Person', value: showInPerson, set: setShowInPerson, color: 'text-orange-500' },
              ].map(({ label, value, set, color }) => (
                <label key={label} className="flex items-center gap-2 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={value}
                    onChange={(e) => set(e.target.checked)}
                    className="rounded border-border accent-primary"
                  />
                  <span className={cn('text-xs font-medium', color)}>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="border-t border-border my-4" />

          {/* Jump To */}
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Jump To
            </p>
            <div className="flex flex-col gap-1">
              {[
                { label: 'Today', key: 'today' as const },
                { label: 'Upcoming', key: 'upcoming' as const },
                { label: 'Past', key: 'past' as const },
              ].map(({ label, key }) => (
                <button
                  key={key}
                  onClick={() => setJumpTo(key)}
                  className="text-left text-xs text-muted-foreground hover:text-foreground hover:bg-muted rounded-md px-2 py-1.5 transition-colors"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* ── Right Panel ── */}
        <main className="flex-1 overflow-y-auto p-6">
          {/* Selected day banner */}
          {selectedDay !== null && selectedDayLabel && (
            <div className="flex items-center justify-between mb-6 p-3 rounded-xl bg-primary/5 border border-primary/10">
              <span className="text-sm font-medium">{selectedDayLabel}</span>
              <button
                onClick={() => setSelectedDay(null)}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
          )}

          {/* Loading skeletons */}
          {isLoading && (
            <div className="flex flex-col gap-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          )}

          {/* Empty states */}
          {!isLoading && noneVisible && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center mb-4">
                <CalendarDays className="w-6 h-6 text-muted-foreground" strokeWidth={1.5} />
              </div>
              <p className="text-sm font-medium">
                {selectedDay !== null
                  ? 'No meetings on this day'
                  : typeFilterActive
                  ? 'No meetings match the selected filters'
                  : 'No meetings found'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {selectedDay !== null
                  ? 'Select another day or clear the selection'
                  : typeFilterActive
                  ? 'Try enabling more meeting types'
                  : 'Meetings will appear here once scheduled'}
              </p>
            </div>
          )}

          {/* Grouped meetings */}
          {!isLoading && hasAnyMeetings && (
            <>
              {/* Selected day view (no grouping) */}
              {selectedDay !== null ? (
                <Section
                  label={selectedDayLabel ?? ''}
                  meetings={filtered}
                  isToday={isSameDay(
                    new Date(calMonth.getFullYear(), calMonth.getMonth(), selectedDay),
                    today,
                  )}
                  isTomorrow={isSameDay(
                    new Date(calMonth.getFullYear(), calMonth.getMonth(), selectedDay),
                    new Date(today.getTime() + 86400000),
                  )}
                  onNavigateLead={navigateLead}
                />
              ) : (
                <>
                  {groups.today.length > 0 && (
                    <Section
                      label={`Today — ${todayLabel}`}
                      meetings={groups.today}
                      sectionRef={todayRef}
                      isToday
                      onNavigateLead={navigateLead}
                    />
                  )}

                  {groups.tomorrow.length > 0 && (
                    <Section
                      label="Tomorrow"
                      meetings={groups.tomorrow}
                      isTomorrow
                      onNavigateLead={navigateLead}
                    />
                  )}

                  {groups.thisWeek.length > 0 && (
                    <Section
                      label="This Week"
                      meetings={groups.thisWeek}
                      onNavigateLead={navigateLead}
                    />
                  )}

                  {groups.thisMonth.length > 0 && (
                    <Section
                      label="This Month"
                      meetings={groups.thisMonth}
                      onNavigateLead={navigateLead}
                    />
                  )}

                  {groups.upcoming.length > 0 && (
                    <Section
                      label="Upcoming"
                      meetings={groups.upcoming}
                      sectionRef={upcomingRef}
                      onNavigateLead={navigateLead}
                    />
                  )}

                  {groups.past.length > 0 && (
                    <Section
                      label="Past"
                      meetings={groups.past}
                      sectionRef={pastRef}
                      isPast
                      onNavigateLead={navigateLead}
                    />
                  )}
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
