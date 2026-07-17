// ─── Types ────────────────────────────────────────────────────────────────────

export type EventType = 'Meeting' | 'FollowUp' | 'Task';

export interface RawCalendarData {
  meetings: Array<{
    id: number;
    title: string;
    meetingDateTime: string;
    meetingType: string;
    outcome: string | null;
    lead: { id: number; title: string };
    bookedBy: { id: number; fullName: string };
  }>;
  followUps: Array<{
    id: number;
    followUpDateTime: string;
    feedback: string | null;
    lead: { id: number; title: string };
    user: { id: number; fullName: string };
  }>;
  tasks: Array<{
    id: number;
    taskDetail: string;
    status: string;
    dueDate: string | null;
    lead: { id: number; title: string };
    assignedTo: { id: number; fullName: string } | null;
  }>;
}

export interface CalendarEvent {
  id: string; // unique id: `${type}-${id}`
  type: EventType;
  date: Date;
  title: string;
  subtitle: string;
  meta: string;
  lead: { id: number; title: string } | null;
  raw: unknown;
}

// ─── Color tokens per event type ──────────────────────────────────────────────
// Kept in sync with the design system: violet / blue / amber families.

export const EVENT_TOKENS: Record<
  EventType,
  {
    label: string;
    dot: string;
    pill: string;
    pillText: string;
    ring: string;
    softBg: string;
    text: string;
  }
> = {
  Meeting: {
    label: 'Meetings',
    dot: 'bg-violet-500',
    pill: 'bg-violet-500/10 border-violet-500/30',
    pillText: 'text-violet-700 dark:text-violet-300',
    ring: 'ring-violet-500/50',
    softBg: 'bg-violet-500/5',
    text: 'text-violet-600',
  },
  FollowUp: {
    label: 'Follow-ups',
    dot: 'bg-blue-500',
    pill: 'bg-blue-500/10 border-blue-500/30',
    pillText: 'text-blue-700 dark:text-blue-300',
    ring: 'ring-blue-500/50',
    softBg: 'bg-blue-500/5',
    text: 'text-blue-600',
  },
  Task: {
    label: 'Tasks',
    dot: 'bg-amber-500',
    pill: 'bg-amber-500/10 border-amber-500/30',
    pillText: 'text-amber-700 dark:text-amber-300',
    ring: 'ring-amber-500/50',
    softBg: 'bg-amber-500/5',
    text: 'text-amber-600',
  },
};

// ─── Date helpers ─────────────────────────────────────────────────────────────

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
}
export function endOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
}
export function startOfWeek(d: Date): Date {
  // Sunday as start of week
  const day = d.getDay();
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day, 0, 0, 0, 0);
  return s;
}
export function endOfWeek(d: Date): Date {
  const s = startOfWeek(d);
  return new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6, 23, 59, 59, 999);
}
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}
export function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}
export function addDays(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
}
export function addMonths(d: Date, months: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + months, 1);
}
export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
export function isToday(d: Date): boolean {
  return isSameDay(d, new Date());
}
export function isWeekend(d: Date): boolean {
  const g = d.getDay();
  return g === 0 || g === 6;
}

// ─── Formatting ───────────────────────────────────────────────────────────────

const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DAY_LABELS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAY_LABELS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function formatMonthRange(d: Date): string {
  return `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}
export function formatWeekRange(d: Date): string {
  const s = startOfWeek(d);
  const e = endOfWeek(d);
  if (s.getMonth() === e.getMonth()) {
    return `${MONTHS_SHORT[s.getMonth()]} ${s.getDate()}–${e.getDate()}, ${e.getFullYear()}`;
  }
  return `${MONTHS_SHORT[s.getMonth()]} ${s.getDate()} – ${MONTHS_SHORT[e.getMonth()]} ${e.getDate()}, ${e.getFullYear()}`;
}
export function formatDayRange(d: Date): string {
  return `${DAY_LABELS_LONG[d.getDay()]}, ${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}
export function formatHour(hour: number): string {
  const h12 = ((hour + 11) % 12) + 1;
  const ampm = hour < 12 ? 'AM' : 'PM';
  return `${h12} ${ampm}`;
}
export function formatTime(d: Date): string {
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

// ─── Data normalisation ───────────────────────────────────────────────────────
// Convert the raw backend response into a flat array of typed events.

export function normalizeEvents(raw: RawCalendarData | undefined): CalendarEvent[] {
  if (!raw) return [];
  const out: CalendarEvent[] = [];

  for (const m of raw.meetings) {
    out.push({
      id: `Meeting-${m.id}`,
      type: 'Meeting',
      date: new Date(m.meetingDateTime),
      title: m.title || 'Meeting',
      subtitle: m.meetingType || 'Meeting',
      meta: `Booked by ${m.bookedBy.fullName}`,
      lead: m.lead,
      raw: m,
    });
  }
  for (const f of raw.followUps) {
    out.push({
      id: `FollowUp-${f.id}`,
      type: 'FollowUp',
      date: new Date(f.followUpDateTime),
      title: 'Follow-up',
      subtitle: f.feedback ? f.feedback.slice(0, 80) : 'No notes',
      meta: `by ${f.user.fullName}`,
      lead: f.lead,
      raw: f,
    });
  }
  for (const t of raw.tasks) {
    if (!t.dueDate) continue;
    out.push({
      id: `Task-${t.id}`,
      type: 'Task',
      date: new Date(t.dueDate),
      title: t.taskDetail || 'Task',
      subtitle: t.status,
      meta: t.assignedTo ? `Assigned to ${t.assignedTo.fullName}` : 'Unassigned',
      lead: t.lead,
      raw: t,
    });
  }

  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}
