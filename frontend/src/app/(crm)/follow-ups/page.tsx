'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  CalendarClock,
  Calendar,
  ChevronRight,
  Search,
  X,
  Filter,
  Clock,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface FollowUp {
  id: number;
  followUpDateTime: string;
  feedback: string | null;
  nextFollowUpDate: string | null;
  createdOn: string;
  lead: {
    id: number;
    title: string;
    pipelineStage: { id: number; name: string; bgColor: string } | null;
    agent: { id: number; fullName: string } | null;
    department: { id: number; name: string } | null;
    team: { id: number; name: string } | null;
  };
  user: { id: number; fullName: string };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

type Bucket = 'Overdue' | 'Today' | 'Tomorrow' | 'This Week' | 'Later';

function getBucket(iso: string): Bucket {
  const now = new Date();
  const d = new Date(iso);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = (day.getTime() - today.getTime()) / 86400000;

  if (diff < 0) return 'Overdue';
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff <= 6) return 'This Week';
  return 'Later';
}

const BUCKET_ORDER: Bucket[] = ['Overdue', 'Today', 'Tomorrow', 'This Week', 'Later'];

const BUCKET_COLORS: Record<Bucket, string> = {
  Overdue: 'text-red-400',
  Today: 'text-amber-400',
  Tomorrow: 'text-sky-400',
  'This Week': 'text-emerald-400',
  Later: 'text-zinc-400',
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function FollowUpsPage() {
  const [search, setSearch] = useState('');
  const [upcomingOnly, setUpcomingOnly] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const params = new URLSearchParams();
  if (upcomingOnly) params.set('upcoming', '1');
  if (fromDate) params.set('fromDate', fromDate);
  if (toDate) params.set('toDate', toDate);

  const { data: followUps = [], isLoading } = useQuery<FollowUp[]>({
    queryKey: ['follow-ups', upcomingOnly, fromDate, toDate],
    queryFn: async () => {
      const res = await api.get(`/follow-ups?${params.toString()}`);
      return res.data;
    },
  });

  const filtered = useMemo(() => {
    if (!search.trim()) return followUps;
    const q = search.toLowerCase();
    return followUps.filter(
      (f) =>
        f.lead.title.toLowerCase().includes(q) ||
        f.user.fullName.toLowerCase().includes(q) ||
        (f.feedback ?? '').toLowerCase().includes(q),
    );
  }, [followUps, search]);

  const grouped = useMemo(() => {
    const map: Partial<Record<Bucket, FollowUp[]>> = {};
    for (const f of filtered) {
      const b = getBucket(f.followUpDateTime);
      if (!map[b]) map[b] = [];
      map[b]!.push(f);
    }
    return map;
  }, [filtered]);

  const totalCount = followUps.length;

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="border-b border-border/40 px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <CalendarClock className="w-5 h-5 text-primary" />
            <h1 className="text-xl font-semibold text-foreground">Follow-ups</h1>
            {totalCount > 0 && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                {totalCount}
              </span>
            )}
          </div>

          {/* Upcoming toggle */}
          <button
            onClick={() => setUpcomingOnly((v) => !v)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
              upcomingOnly
                ? 'bg-primary/15 text-primary'
                : 'bg-muted/50 text-muted-foreground hover:bg-muted',
            )}
          >
            <Clock className="w-3.5 h-3.5" />
            Upcoming only
          </button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search leads or agents…"
              className="w-full pl-8 pr-3 py-1.5 text-sm bg-muted/50 border border-border/40 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary/40"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2">
                <X className="w-3 h-3 text-muted-foreground" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-muted-foreground" />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="text-xs bg-muted/50 border border-border/40 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="text-xs bg-muted/50 border border-border/40 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground"
            />
            {(fromDate || toDate) && (
              <button
                onClick={() => { setFromDate(''); setToDate(''); }}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
        {isLoading ? (
          <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
            Loading follow-ups…
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState hasFilters={!!(search || fromDate || toDate || upcomingOnly)} />
        ) : (
          BUCKET_ORDER.map((bucket) => {
            const items = grouped[bucket];
            if (!items?.length) return null;
            return (
              <BucketSection
                key={bucket}
                bucket={bucket}
                items={items}
              />
            );
          })
        )}
      </div>
    </div>
  );
}

// ─── Bucket Section ───────────────────────────────────────────────────────────

function BucketSection({ bucket, items }: { bucket: Bucket; items: FollowUp[] }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className={cn('text-xs font-semibold uppercase tracking-wider', BUCKET_COLORS[bucket])}>
          {bucket}
        </span>
        <span className="text-xs text-muted-foreground">·</span>
        <span className="text-xs text-muted-foreground">{items.length}</span>
      </div>
      <div className="space-y-1">
        {items.map((f) => (
          <FollowUpRow key={f.id} followUp={f} bucket={bucket} />
        ))}
      </div>
    </div>
  );
}

// ─── Follow-up Row ────────────────────────────────────────────────────────────

function FollowUpRow({ followUp: f, bucket }: { followUp: FollowUp; bucket: Bucket }) {
  const stageColor = f.lead.pipelineStage?.bgColor ?? '#6b7280';

  return (
    <div className="group flex items-start gap-3 px-4 py-3 rounded-xl bg-card border border-border/30 hover:border-border/60 transition-colors">
      {/* Stage color dot */}
      <div className="mt-1 w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: stageColor }} />

      {/* Main content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/leads/${f.lead.id}`}
              className="text-sm font-medium text-foreground hover:text-primary transition-colors truncate block"
            >
              {f.lead.title}
            </Link>
            {f.lead.pipelineStage && (
              <span className="text-[11px] text-muted-foreground">{f.lead.pipelineStage.name}</span>
            )}
          </div>

          {/* Date */}
          <div className="shrink-0 flex items-center gap-1 text-xs text-muted-foreground">
            <Calendar className="w-3 h-3" />
            <span className={cn(bucket === 'Overdue' && 'text-red-400 font-medium')}>
              {formatDateTime(f.followUpDateTime)}
            </span>
          </div>
        </div>

        {/* Feedback */}
        {f.feedback && (
          <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{f.feedback}</p>
        )}

        {/* Footer */}
        <div className="mt-2 flex items-center gap-3">
          {/* Agent avatar */}
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center text-[9px] font-bold text-primary">
              {getInitials(f.user.fullName)}
            </div>
            <span className="text-[11px] text-muted-foreground">{f.user.fullName}</span>
          </div>

          {/* Next follow-up chip */}
          {f.nextFollowUpDate && (
            <span className="flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded-md bg-sky-500/10 text-sky-400">
              <ChevronRight className="w-3 h-3" />
              Next: {formatDate(f.nextFollowUpDate)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyState({ hasFilters }: { hasFilters: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center h-60 gap-3 text-center">
      <CalendarClock className="w-10 h-10 text-muted-foreground/30" />
      <p className="text-sm font-medium text-muted-foreground">
        {hasFilters ? 'No follow-ups match your filters' : 'No follow-ups yet'}
      </p>
      <p className="text-xs text-muted-foreground/60">
        {hasFilters
          ? 'Try adjusting your search or date range'
          : 'Follow-ups added to leads will appear here'}
      </p>
    </div>
  );
}
