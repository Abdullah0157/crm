'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import {
  Target,
  CalendarDays,
  CreditCard,
  TrendingUp,
  ArrowRight,
  Clock,
  CheckCircle2,
  Users,
  AlertCircle,
  Phone,
  Video,
  MapPin,
  DollarSign,
  Activity,
  XCircle,
  Building2,
  Zap,
  PhoneCall,
  BarChart3,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import Link from 'next/link';

// ─── Types ────────────────────────────────────────────────────────────────────

interface DashboardStats {
  kpis: {
    totalLeads: number;
    activeLeads: number;
    wonLeads: number;
    conversionRate: number;
    lostLeadsCount: number;
    lossRate: number;
    collectedRevenue: number;
    thisMonthRevenue: number;
    thisYearRevenue: number;
    outstandingRevenue: number;
    upcomingMeetingsCount: number;
    overdueTasksCount: number;
    meetingsToday: number;
  };
  pipelineCounts: Array<{ stageId: number; stageName: string; bgColor: string; count: number }>;
  upcomingMeetings: Array<{
    id: number;
    title: string;
    meetingDateTime: string;
    meetingType: 'Call' | 'Video' | 'InPerson';
    leadId: number;
    leadTitle: string;
    bookedBy: string;
  }>;
  overdueTasks: Array<{
    id: number;
    taskDetail: string;
    dueDate: string;
    assignedTo: string;
    leadId: number;
    leadTitle: string;
  }>;
  topAgents: Array<{
    agentId: number;
    fullName: string;
    wonLeads: number;
    collectedRevenue: number;
  }>;
  revenueByMonth: Array<{ label: string; collected: number }>;
  recentLeads: Array<{
    id: number;
    title: string;
    companyName: string | null;
    clientName: string | null;
    budget: number | null;
    budgetCurrency: string | null;
    pipelineStage: { id: number; name: string; bgColor: string } | null;
    source: { id: number; name: string; platform: string } | null;
    agent: { id: number; fullName: string } | null;
    createdOn: string;
  }>;
  topDepartment: { name: string; wonLeads: number; collectedRevenue: number } | null;
  departmentBreakdown: Array<{
    id: number;
    name: string;
    totalLeads: number;
    activeLeads: number;
    wonLeads: number;
    lostLeads: number;
    conversionRate: number;
    collectedRevenue: number;
    outstandingRevenue: number;
    pipelineCounts: Array<{ stageId: number; stageName: string; bgColor: string; count: number }>;
  }>;
  connectsSummary: { totalBudget: number; used: number; remaining: number };
  revenueBySource: Array<{ name: string; platform: string; collected: number }>;
  revenueByService: Array<{ name: string; category: string; collected: number }>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

function fmtCurrency(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toLocaleString()}`;
}

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d === 0) return 'today';
  if (d === 1) return 'yesterday';
  return `${d}d ago`;
}

function MeetingTypeIcon({ type }: { type: 'Call' | 'Video' | 'InPerson' }) {
  if (type === 'Call') return <Phone className="w-3.5 h-3.5 text-blue-500" />;
  if (type === 'Video') return <Video className="w-3.5 h-3.5 text-violet-500" />;
  return <MapPin className="w-3.5 h-3.5 text-orange-500" />;
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  iconClass,
  loading,
  href,
  alert,
  deptBreakdown,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  iconClass: string;
  loading: boolean;
  href?: string;
  alert?: boolean;
  deptBreakdown?: Array<{ name: string; value: string }>;
}) {
  const inner = (
    <Card className={cn('p-5 flex flex-col gap-0 transition-all', href && 'hover:border-primary/30 hover:shadow-sm cursor-pointer')}>
      <div className="flex items-start gap-4">
        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', iconClass)}>
          <Icon className="w-5 h-5" strokeWidth={1.8} />
        </div>
        <div className="min-w-0 flex-1">
          {loading ? (
            <Skeleton className="h-7 w-20 mb-1.5" />
          ) : (
            <p className={cn('text-2xl font-bold', alert ? 'text-destructive' : 'text-foreground')}>{value}</p>
          )}
          <p className="text-xs text-muted-foreground mt-0.5 truncate">{label}</p>
          {sub && !loading && <p className="text-[11px] text-muted-foreground/70 mt-0.5 truncate">{sub}</p>}
        </div>
      </div>
      {deptBreakdown && deptBreakdown.length > 0 && !loading && (
        <div className="mt-3 pt-3 border-t border-border/60 space-y-1.5">
          {deptBreakdown.map((d) => (
            <div key={d.name} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="w-1.5 h-1.5 rounded-full bg-primary/50 shrink-0" />
                <span className="text-[11px] text-muted-foreground truncate">{d.name}</span>
              </div>
              <span className="text-[11px] font-semibold text-foreground shrink-0">{d.value}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

// ─── Pipeline Donut Chart ─────────────────────────────────────────────────────

function PipelineChart({ stages }: { stages: DashboardStats['pipelineCounts'] }) {
  const router = useRouter();
  const [hovered, setHovered] = useState<number | null>(null);
  const [drawn, setDrawn] = useState(false);

  // Trigger draw-in animation after first paint
  useEffect(() => {
    const t = setTimeout(() => setDrawn(true), 60);
    return () => clearTimeout(t);
  }, []);

  const total = stages.reduce((s, st) => s + st.count, 0);
  const activeStages = stages.filter((s) => s.count > 0);
  const hoveredStage = hovered !== null ? stages.find((s) => s.stageId === hovered) : null;

  // Stroke-circle approach: each segment is a <circle> with strokeDasharray
  const R = 74;             // circle radius
  const SW = 22;            // normal stroke width
  const SW_HOV = 27;        // hovered stroke width
  const C = 2 * Math.PI * R; // circumference ≈ 465
  const CX = 100, CY = 100;
  const GAP_FRAC = 0.018;   // gap between segments (fraction of circle)

  // Only insert visual gaps between segments when there's more than one segment.
  // Otherwise a single 100% stage would still get a slit subtracted from itself.
  const effectiveGap = activeStages.length > 1 ? GAP_FRAC : 0;

  let cumFrac = 0;
  const segments = activeStages.map((stage) => {
    const frac = stage.count / (total || 1);
    const dashLen = drawn ? Math.max(0, (frac - effectiveGap) * C) : 0;
    // strokeDashoffset: negative = rotate clockwise from top
    const offset = -(cumFrac * C);
    cumFrac += frac;
    return { stage, frac, dashLen, dashGap: C - dashLen, offset };
  });

  const centerCount = hoveredStage?.count ?? total;
  const centerName  = hoveredStage
    ? (hoveredStage.stageName.length > 13
        ? hoveredStage.stageName.slice(0, 12) + '…'
        : hoveredStage.stageName)
    : 'Total Leads';

  return (
    <div className="flex flex-col sm:flex-row gap-6 items-start">

      {/* ── Donut SVG ── */}
      <div className="relative shrink-0 w-52 h-52 mx-auto sm:mx-0">
        {/* SVG rotated -90° so 0° starts at 12 o'clock */}
        <svg
          viewBox="0 0 200 200"
          className="w-full h-full"
          style={{ transform: 'rotate(-90deg)' }}
          onMouseLeave={() => setHovered(null)}
        >
          {/* Muted background track */}
          <circle
            cx={CX} cy={CY} r={R}
            fill="none"
            stroke="currentColor"
            strokeWidth={SW}
            className="text-muted/30"
          />

          {total === 0 ? (
            <circle
              cx={CX} cy={CY} r={R}
              fill="none"
              stroke="currentColor"
              strokeWidth={SW}
              className="text-muted"
              strokeDasharray={`${C * 0.98} ${C * 0.02}`}
            />
          ) : segments.map(({ stage, dashLen, dashGap, offset }) => {
            const isHov = hovered === stage.stageId;
            const isDim = hovered !== null && !isHov;
            return (
              <circle
                key={stage.stageId}
                cx={CX} cy={CY} r={R}
                fill="none"
                stroke={stage.bgColor}
                strokeWidth={isHov ? SW_HOV : SW}
                strokeDasharray={`${dashLen} ${dashGap}`}
                strokeDashoffset={offset}
                style={{
                  transition: [
                    'stroke-width 0.18s ease',
                    'opacity 0.18s ease',
                    drawn ? 'stroke-dasharray 0.75s cubic-bezier(0.25,0.46,0.45,0.94)' : '',
                  ].filter(Boolean).join(', '),
                  opacity: isDim ? 0.18 : 1,
                  filter: isHov ? `drop-shadow(0 0 5px ${stage.bgColor}cc)` : 'none',
                  cursor: 'pointer',
                }}
                onMouseEnter={() => setHovered(stage.stageId)}
                onClick={() => router.push(`/leads?stageId=${stage.stageId}`)}
              />
            );
          })}
        </svg>

        {/* Center label — positioned over the SVG hole */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none">
          <span
            className="font-bold tabular-nums leading-none text-foreground"
            style={{ fontSize: total > 999 ? '1.6rem' : '2rem', transition: 'font-size 0.1s' }}
          >
            {centerCount}
          </span>
          <span className="text-[11px] text-muted-foreground mt-1 text-center leading-tight max-w-[72px]">
            {centerName}
          </span>
        </div>
      </div>

      {/* ── Legend ── */}
      <div className="flex-1 w-full space-y-0.5 self-center min-w-0">
        {stages.map((stage) => {
          const pct  = total > 0 ? (stage.count / total) * 100 : 0;
          const isHov = hovered === stage.stageId;
          const empty = stage.count === 0;
          return (
            <button
              key={stage.stageId}
              type="button"
              className={cn(
                'w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-all duration-150',
                isHov ? 'bg-muted' : 'hover:bg-muted/50',
                empty && 'opacity-35',
              )}
              onMouseEnter={() => setHovered(stage.stageId)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => router.push(`/leads?stageId=${stage.stageId}`)}
            >
              {/* Color dot */}
              <span
                className="w-2 h-2 rounded-full shrink-0 transition-transform duration-150"
                style={{
                  backgroundColor: stage.bgColor,
                  transform: isHov ? 'scale(1.4)' : 'scale(1)',
                  boxShadow: isHov ? `0 0 6px ${stage.bgColor}` : 'none',
                }}
              />

              {/* Stage name */}
              <span className="text-xs text-foreground truncate flex-1 min-w-0 font-medium">
                {stage.stageName}
              </span>

              {/* Mini bar */}
              <span className="w-16 shrink-0 hidden md:block">
                <span className="block h-1 rounded-full bg-muted overflow-hidden">
                  <span
                    className="block h-full rounded-full transition-all duration-700"
                    style={{ width: `${drawn ? pct : 0}%`, backgroundColor: stage.bgColor }}
                  />
                </span>
              </span>

              {/* Count */}
              <span className={cn(
                'text-xs tabular-nums font-semibold shrink-0 w-5 text-right transition-colors',
                isHov ? 'text-foreground' : 'text-muted-foreground',
              )}>
                {stage.count}
              </span>

              {/* Percent */}
              <span className="text-[11px] tabular-nums text-muted-foreground shrink-0 w-9 text-right">
                {pct > 0 ? `${Math.round(pct)}%` : '—'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Horizontal Bar Chart (source / service) ─────────────────────────────────

const BAR_COLORS = [
  '#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b',
  '#ef4444', '#ec4899', '#14b8a6', '#f97316', '#84cc16',
];

function HorizontalBarChart({
  data,
}: {
  data: Array<{ label: string; sub?: string; collected: number }>;
}) {
  const max = Math.max(...data.map((d) => d.collected), 1);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDrawn(true), 80);
    return () => clearTimeout(t);
  }, []);

  if (data.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-muted-foreground">
        No revenue data yet
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {data.map((item, i) => {
        const pct = (item.collected / max) * 100;
        const color = BAR_COLORS[i % BAR_COLORS.length];
        return (
          <div key={item.label} className="flex items-center gap-3">
            <div className="w-28 shrink-0 text-right">
              <p className="text-xs text-foreground font-medium truncate leading-tight">{item.label}</p>
              {item.sub && <p className="text-[10px] text-muted-foreground truncate">{item.sub}</p>}
            </div>
            <div className="flex-1 h-5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700 ease-out"
                style={{ width: drawn ? `${pct}%` : '0%', backgroundColor: color }}
              />
            </div>
            <span className="text-xs font-semibold tabular-nums w-16 shrink-0 text-right">
              {fmtCurrency(item.collected)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ─── Connects Budget Strip ────────────────────────────────────────────────────

function ConnectsBudgetStrip({
  summary,
}: {
  summary: DashboardStats['connectsSummary'];
}) {
  const { totalBudget, used, remaining } = summary;
  const pct = totalBudget > 0 ? Math.min(100, Math.round((used / totalBudget) * 100)) : 0;
  const isOver = used > totalBudget && totalBudget > 0;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Monthly Budget', value: totalBudget, sub: 'connects allocated' },
          { label: 'Used This Month', value: used, sub: 'from leads' },
          { label: 'Remaining', value: remaining, sub: isOver ? 'over budget!' : 'available', alert: isOver },
        ].map(({ label, value, sub, alert }) => (
          <div key={label} className="text-center p-3 rounded-xl bg-muted/40">
            <p className={cn('text-xl font-bold tabular-nums', alert ? 'text-destructive' : 'text-foreground')}>
              {value.toLocaleString()}
            </p>
            <p className="text-[11px] font-medium text-foreground mt-0.5">{label}</p>
            <p className={cn('text-[10px] mt-0.5', alert ? 'text-destructive' : 'text-muted-foreground')}>{sub}</p>
          </div>
        ))}
      </div>
      {totalBudget > 0 && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Usage</span>
            <span className={cn('font-medium', isOver ? 'text-destructive' : 'text-foreground')}>
              {pct}%{isOver ? ' (over budget)' : ''}
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div
              className={cn('h-full rounded-full transition-all duration-700', isOver ? 'bg-destructive' : 'bg-primary')}
              style={{ width: `${Math.min(pct, 100)}%` }}
            />
          </div>
        </div>
      )}
      {totalBudget === 0 && (
        <p className="text-xs text-muted-foreground text-center">
          No connects budget set for this month.{' '}
          <Link href="/settings/connects-budget" className="text-primary hover:underline">Set one →</Link>
        </p>
      )}
    </div>
  );
}

// ─── Skeleton Section ─────────────────────────────────────────────────────────

function SectionSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-14 rounded-xl" />
      ))}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const isSuperAdmin = user?.role === 'SuperAdmin';

  const { data: stats, isLoading, isError } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const { data } = await api.get('/dashboard/stats');
      return data;
    },
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (isError) toast.error('Failed to load dashboard');
  }, [isError]);

  const kpis = stats?.kpis;
  const loading = isLoading;

  const depts = stats?.departmentBreakdown ?? [];

  return (
    <div className="p-6 max-w-[1500px] space-y-5">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">
            Good {getGreeting()},{' '}
            <span className="text-primary">{user?.fullName.split(' ')[0]}</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Here&apos;s your CRM overview for today.
          </p>
        </div>
        <Badge variant="outline" className="text-xs font-medium hidden sm:flex">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </Badge>
      </div>

      {/* ── KPI Cards (4 key numbers, all roles) ── */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Total Leads"
          value={kpis ? kpis.totalLeads.toString() : '—'}
          sub={kpis ? `${kpis.activeLeads} active in pipeline` : undefined}
          icon={Target}
          iconClass="text-primary bg-primary/10"
          loading={loading}
          href="/leads"
          deptBreakdown={isSuperAdmin && depts.length > 0
            ? depts.map((d) => ({ name: d.name, value: d.totalLeads.toString() }))
            : undefined}
        />
        <KpiCard
          label="Won / Onboarded"
          value={kpis ? kpis.wonLeads.toString() : '—'}
          sub={kpis ? `${kpis.conversionRate}% conversion rate` : undefined}
          icon={TrendingUp}
          iconClass="text-emerald-500 bg-emerald-500/10"
          loading={loading}
          deptBreakdown={isSuperAdmin && depts.length > 0
            ? depts.map((d) => ({ name: d.name, value: `${d.wonLeads} (${d.conversionRate}%)` }))
            : undefined}
        />
        <KpiCard
          label="Revenue Collected"
          value={kpis ? fmtCurrency(kpis.collectedRevenue) : '—'}
          sub={kpis ? `${fmtCurrency(kpis.thisMonthRevenue)} this month` : undefined}
          icon={CreditCard}
          iconClass="text-cyan-500 bg-cyan-500/10"
          loading={loading}
          href="/payments"
          deptBreakdown={isSuperAdmin && depts.length > 0
            ? depts.map((d) => ({ name: d.name, value: fmtCurrency(d.collectedRevenue) }))
            : undefined}
        />
        <KpiCard
          label="Outstanding"
          value={kpis ? fmtCurrency(kpis.outstandingRevenue) : '—'}
          sub="unpaid across all leads"
          icon={DollarSign}
          iconClass="text-amber-500 bg-amber-500/10"
          loading={loading}
          href="/payments"
          deptBreakdown={isSuperAdmin && depts.length > 0
            ? depts.map((d) => ({ name: d.name, value: fmtCurrency(d.outstandingRevenue) }))
            : undefined}
        />
      </div>

      {/* ── Main + Sidebar layout ── */}
      <div className="flex gap-6 items-start">

        {/* ════ Main column ════ */}
        <div className="flex-1 min-w-0 space-y-5">

          {/* Pipeline Breakdown */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Pipeline Breakdown</h2>
              <Link href="/leads" className="text-xs text-primary hover:underline flex items-center gap-1">
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <Card className="p-5">
              {loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-48 w-48 rounded-full mx-auto" />
                  {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-8 rounded-lg" />)}
                </div>
              ) : (
                <PipelineChart stages={stats?.pipelineCounts ?? []} />
              )}
            </Card>
          </div>

          {/* Department Breakdown (SuperAdmin only) */}
          {isSuperAdmin && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold text-foreground">Department Breakdown</h2>
              </div>
              {loading ? (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {Array.from({ length: 2 }).map((_, i) => (
                    <Card key={i} className="p-4"><SectionSkeleton rows={3} /></Card>
                  ))}
                </div>
              ) : (stats?.departmentBreakdown ?? []).length === 0 ? (
                <Card className="p-5">
                  <p className="text-xs text-muted-foreground text-center py-3">No department data yet</p>
                </Card>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {(stats?.departmentBreakdown ?? []).map((dept, idx) => (
                    <Card key={dept.id} className="p-4 space-y-3">
                      {/* Header */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            {idx === 0 ? (
                              <span className="text-base">🏆</span>
                            ) : (
                              <Building2 className="w-4 h-4 text-primary" />
                            )}
                          </div>
                          <p className="text-sm font-semibold text-foreground truncate">{dept.name}</p>
                        </div>
                        {idx === 0 && (
                          <Badge className="bg-amber-400/15 text-amber-700 dark:text-amber-400 border-0 shrink-0 ml-2">
                            #1
                          </Badge>
                        )}
                      </div>

                      {/* Lead stats row */}
                      <div className="grid grid-cols-3 gap-2">
                        <div className="bg-muted/40 rounded-lg p-2 text-center">
                          <p className="text-base font-bold text-foreground">{dept.totalLeads}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">Total Leads</p>
                        </div>
                        <div className="bg-muted/40 rounded-lg p-2 text-center">
                          <p className="text-base font-bold text-foreground">{dept.activeLeads}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">Active</p>
                        </div>
                        <div className="bg-emerald-500/10 rounded-lg p-2 text-center">
                          <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">{dept.wonLeads}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">Won</p>
                        </div>
                      </div>

                      {/* Revenue + conversion row */}
                      <div className="grid grid-cols-3 gap-2">
                        <div className="bg-muted/40 rounded-lg p-2 text-center">
                          <p className="text-sm font-bold text-foreground truncate">{fmtCurrency(dept.collectedRevenue)}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">Collected</p>
                        </div>
                        <div className="bg-muted/40 rounded-lg p-2 text-center">
                          <p className="text-sm font-bold text-foreground truncate">{fmtCurrency(dept.outstandingRevenue)}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">Outstanding</p>
                        </div>
                        <div className="bg-muted/40 rounded-lg p-2 text-center">
                          <p className="text-base font-bold text-foreground">{dept.conversionRate}%</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">Conversion</p>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Recent Leads */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Recent Leads</h2>
              <Link href="/leads" className="text-xs text-primary hover:underline flex items-center gap-1">
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <Card className="divide-y divide-border overflow-hidden">
              {loading && <SectionSkeleton />}
              {!loading && (stats?.recentLeads.length === 0) && (
                <div className="px-4 py-8 text-center">
                  <Target className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" strokeWidth={1.5} />
                  <p className="text-xs text-muted-foreground">No leads yet</p>
                  <Link href="/leads" className="text-xs text-primary hover:underline mt-1 inline-block">
                    Create your first lead →
                  </Link>
                </div>
              )}
              {!loading && (stats?.recentLeads ?? []).map((lead) => (
                <Link
                  key={lead.id}
                  href={`/leads/${lead.id}`}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-accent/40 transition-colors group"
                >
                  <div
                    className="w-1.5 h-8 rounded-full shrink-0"
                    style={{ backgroundColor: lead.pipelineStage?.bgColor ?? '#6366f1' }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-foreground truncate group-hover:text-primary transition-colors">
                      {lead.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {lead.companyName ?? lead.clientName ?? lead.source?.platform ?? '—'}
                      {lead.agent && ` · ${lead.agent.fullName}`}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {lead.budget && (
                      <p className="text-xs font-semibold text-foreground">{fmtCurrency(Number(lead.budget))}</p>
                    )}
                    <p className="text-[11px] text-muted-foreground mt-0.5">{lead.pipelineStage?.name ?? '—'}</p>
                  </div>
                </Link>
              ))}
            </Card>
          </div>

          {/* SA: Revenue by Source + Revenue by Service */}
          {isSuperAdmin && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-muted-foreground" />
                  <h2 className="text-sm font-semibold text-foreground">Revenue by Source</h2>
                </div>
                <Card className="p-5">
                  {loading ? <SectionSkeleton rows={5} /> : (
                    <HorizontalBarChart
                      data={(stats?.revenueBySource ?? []).map((s) => ({
                        label: s.name, sub: s.platform, collected: s.collected,
                      }))}
                    />
                  )}
                </Card>
              </div>
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-muted-foreground" />
                  <h2 className="text-sm font-semibold text-foreground">Revenue by Service</h2>
                </div>
                <Card className="p-5">
                  {loading ? <SectionSkeleton rows={5} /> : (
                    <HorizontalBarChart
                      data={(stats?.revenueByService ?? []).map((s) => ({
                        label: s.name, sub: s.category, collected: s.collected,
                      }))}
                    />
                  )}
                </Card>
              </div>
            </div>
          )}
        </div>

        {/* ════ Right Sidebar ════ */}
        <div className="w-72 xl:w-80 shrink-0 space-y-4">

          {/* SA: compact stat strip */}
          {isSuperAdmin && (
            <Card className="p-4 space-y-3">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
                Company Overview
              </p>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: 'This Year', value: kpis ? fmtCurrency(kpis.thisYearRevenue) : '—', color: 'text-indigo-500' },
                  {
                    label: 'Lost Leads',
                    value: kpis ? `${kpis.lostLeadsCount}` : '—',
                    sub: kpis ? `${kpis.lossRate}%` : undefined,
                    color: kpis && kpis.lossRate > 30 ? 'text-destructive' : 'text-foreground',
                  },
                  { label: 'Meetings Today', value: kpis ? `${kpis.meetingsToday}` : '—', color: 'text-sky-500' },
                ].map(({ label, value, sub, color }) => (
                  <div key={label} className="rounded-lg bg-muted/40 p-2">
                    <p className={cn('text-base font-bold tabular-nums leading-none', color)}>{value}</p>
                    {sub && <p className="text-[10px] text-muted-foreground mt-0.5">{sub} rate</p>}
                    <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{label}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Top Agents */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 px-1">
              <Users className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">Top Agents</h2>
            </div>
            <Card className="divide-y divide-border overflow-hidden">
              {loading && <SectionSkeleton rows={4} />}
              {!loading && (stats?.topAgents.length === 0) && (
                <p className="px-4 py-6 text-center text-xs text-muted-foreground">No won leads yet</p>
              )}
              {!loading && (stats?.topAgents ?? []).map((agent, i) => (
                <div key={agent.agentId} className="flex items-center gap-3 px-4 py-2.5">
                  <div className={cn(
                    'w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0',
                    i === 0 ? 'bg-amber-400/20 text-amber-600 dark:text-amber-400' :
                    i === 1 ? 'bg-slate-300/30 text-slate-600 dark:text-slate-400' :
                    i === 2 ? 'bg-orange-400/20 text-orange-600 dark:text-orange-400' :
                    'bg-muted text-muted-foreground',
                  )}>
                    {i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">{agent.fullName}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {agent.wonLeads} won · {fmtCurrency(agent.collectedRevenue)}
                    </p>
                  </div>
                  {i === 0 && <span className="text-xs">🏆</span>}
                </div>
              ))}
            </Card>
          </div>

          {/* Upcoming Meetings */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold text-foreground">Upcoming Meetings</h2>
              </div>
              <Link href="/meetings" className="text-xs text-primary hover:underline">
                View all
              </Link>
            </div>
            <Card className="divide-y divide-border overflow-hidden">
              {loading && <SectionSkeleton rows={3} />}
              {!loading && (stats?.upcomingMeetings.length === 0) && (
                <div className="px-4 py-6 text-center">
                  <CalendarDays className="w-6 h-6 text-muted-foreground/30 mx-auto mb-1.5" strokeWidth={1.5} />
                  <p className="text-xs text-muted-foreground">No meetings in the next 7 days</p>
                </div>
              )}
              {!loading && (stats?.upcomingMeetings ?? []).map((m) => (
                <Link
                  key={m.id}
                  href={`/leads/${m.leadId}`}
                  className="flex items-start gap-2.5 px-3 py-2.5 hover:bg-accent/40 transition-colors group"
                >
                  <div className="mt-0.5 shrink-0"><MeetingTypeIcon type={m.meetingType} /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-foreground truncate group-hover:text-primary transition-colors">
                      {m.title}
                    </p>
                    <p className="text-[10px] text-muted-foreground truncate">{m.leadTitle}</p>
                    <p className="text-[10px] text-muted-foreground/70 mt-0.5">{fmtDateTime(m.meetingDateTime)}</p>
                  </div>
                </Link>
              ))}
            </Card>
          </div>

          {/* Overdue Tasks */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 px-1">
              <Clock className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">Overdue Tasks</h2>
              {!loading && kpis && kpis.overdueTasksCount > 0 && (
                <Badge className="bg-destructive/15 text-destructive border-0 text-[10px]">
                  {kpis.overdueTasksCount}
                </Badge>
              )}
            </div>
            <Card className="divide-y divide-border overflow-hidden">
              {loading && <SectionSkeleton rows={3} />}
              {!loading && (stats?.overdueTasks.length === 0) && (
                <div className="px-4 py-6 text-center">
                  <CheckCircle2 className="w-6 h-6 text-muted-foreground/30 mx-auto mb-1.5" strokeWidth={1.5} />
                  <p className="text-xs text-muted-foreground">All clear — no overdue tasks!</p>
                </div>
              )}
              {!loading && (stats?.overdueTasks ?? []).map((t) => (
                <Link
                  key={t.id}
                  href={`/leads/${t.leadId}`}
                  className="flex items-start gap-2.5 px-3 py-2.5 hover:bg-accent/40 transition-colors group"
                >
                  <AlertCircle className="w-3.5 h-3.5 text-destructive mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-foreground truncate group-hover:text-primary transition-colors">
                      {t.taskDetail}
                    </p>
                    <p className="text-[10px] text-muted-foreground truncate">{t.leadTitle}</p>
                    <p className="text-[10px] text-destructive mt-0.5">Due {fmtDate(t.dueDate!)}</p>
                  </div>
                </Link>
              ))}
            </Card>
          </div>


        </div>
      </div>
    </div>
  );
}
