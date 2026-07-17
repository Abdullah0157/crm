'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Target,
  Trophy,
  DollarSign,
  Calendar,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  Building2,
  Users,
  User,
  ArrowLeft,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { toast } from 'sonner';

// ── types ──────────────────────────────────────────────────────────────────────

interface ReportSummary {
  totalLeads: number;
  activeLeads: number;
  wonLeads: number;
  lostLeads: number;
  totalRevenue: number;
  collectedRevenue: number;
  pendingPayments: number;
  upcomingMeetings: number;
  pendingTasks: number;
  leadsByStage: {
    stageId: number;
    stageName: string;
    bgColor: string;
    count: number;
    value: number;
  }[];
}

interface PipelineStageReport {
  id: number;
  name: string;
  bgColor: string;
  displayOrder: number;
  count: number;
}

interface DepartmentReport {
  id: number;
  name: string;
  description: string | null;
  teamsCount: number;
  membersCount: number;
  totalLeads: number;
  wonLeads: number;
  lostLeads: number;
  activeLeads: number;
  totalRevenue: number;
  collectedRevenue: number;
}

interface TeamReport {
  id: number;
  name: string;
  description: string | null;
  departmentId: number;
  departmentName: string;
  membersCount: number;
  teamLeader: string | null;
  totalLeads: number;
  wonLeads: number;
  lostLeads: number;
  activeLeads: number;
  totalRevenue: number;
  collectedRevenue: number;
}

interface MemberReport {
  memberId: number;
  userId: number;
  fullName: string;
  workCode: string | null;
  email: string;
  crmRole: 'TeamLeader' | 'Agent' | 'Assister';
  totalLeads: number;
  wonLeads: number;
  lostLeads: number;
  activeLeads: number;
  totalRevenue: number;
  collectedRevenue: number;
  connectsUsed: number;
}

interface MemberLead {
  id: number;
  title: string;
  companyName: string | null;
  clientName: string | null;
  clientEmail: string | null;
  billingType: string | null;
  hourlyRate: number | null;
  fixedPrice: number | null;
  role: 'Agent' | 'Assister';
  pipelineStage: { id: number; name: string; bgColor: string } | null;
  source: { id: number; name: string; platform: string } | null;
  team: { id: number; name: string } | null;
  department: { id: number; name: string } | null;
  totalPayments: number;
  collected: number;
  outstanding: number;
  paymentsCount: number;
  payments: {
    id: number;
    amount: string | number;
    currency: string;
    isPaid: boolean;
    paidOn: string | null;
    paymentDate: string | null;
    dueDate: string | null;
    memo: string | null;
    paymentStructure: { id: number; name: string };
    paymentMethod: { id: number; name: string };
  }[];
}

interface MemberLeadsResponse {
  member: { id: number; fullName: string; workCode: string | null; email: string; role: string };
  summary: { leadCount: number; totalCollected: number; totalOutstanding: number };
  leads: MemberLead[];
}

// ── helpers ────────────────────────────────────────────────────────────────────

function fmt(n: number) {
  return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded bg-muted', className)} />;
}

// ── KPI card ───────────────────────────────────────────────────────────────────

interface KpiCardProps {
  icon: React.ElementType;
  iconColor: string;
  value: string;
  label: string;
  subtitle?: string;
}

function KpiCard({ icon: Icon, iconColor, value, label, subtitle }: KpiCardProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 flex items-start gap-4">
      <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center shrink-0', iconColor)}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold text-foreground leading-none">{value}</p>
        <p className="text-sm text-muted-foreground mt-1">{label}</p>
        {subtitle && (
          <p className="text-xs text-muted-foreground/70 mt-0.5">{subtitle}</p>
        )}
      </div>
    </div>
  );
}

// ── Sort helper ────────────────────────────────────────────────────────────────

type SortDir = 'asc' | 'desc';
function useSort<K extends string>(defaultKey: K) {
  const [sort, setSort] = useState<{ key: K; dir: SortDir }>({ key: defaultKey, dir: 'desc' });
  const toggle = (key: K) =>
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: 'desc' },
    );
  return { sort, toggle };
}

function SortHeader<K extends string>({
  label,
  colKey,
  activeKey,
  dir,
  align = 'left',
  onClick,
}: {
  label: string;
  colKey?: K;
  activeKey: K;
  dir: SortDir;
  align?: 'left' | 'center' | 'right';
  onClick?: () => void;
}) {
  const isActive = colKey && colKey === activeKey;
  return (
    <th
      onClick={colKey ? onClick : undefined}
      className={cn(
        'px-4 py-2.5 text-xs font-medium text-muted-foreground whitespace-nowrap',
        align === 'left' && 'text-left',
        align === 'center' && 'text-center',
        align === 'right' && 'text-right',
        colKey && 'cursor-pointer select-none hover:text-foreground transition-colors',
      )}
    >
      {label}
      {colKey && (
        <span className="inline-block ml-0.5 w-3 h-3">
          {isActive ? (
            dir === 'asc' ? <ChevronUp className="w-3 h-3 inline" /> : <ChevronDown className="w-3 h-3 inline" />
          ) : null}
        </span>
      )}
    </th>
  );
}

// ── Drill-down levels ──────────────────────────────────────────────────────────

type DrillLevel =
  | { level: 'departments' }
  | { level: 'teams'; departmentId: number; departmentName: string }
  | { level: 'members'; teamId: number; teamName: string; departmentId: number; departmentName: string }
  | { level: 'leads'; memberId: number; memberName: string; teamId: number; teamName: string; departmentId: number; departmentName: string };

// ── Department table ──────────────────────────────────────────────────────────

type DeptSortKey = 'name' | 'teamsCount' | 'membersCount' | 'totalLeads' | 'wonLeads' | 'activeLeads' | 'collectedRevenue';

function DepartmentsTable({
  onDrill,
}: {
  onDrill: (dept: DepartmentReport) => void;
}) {
  const { sort, toggle } = useSort<DeptSortKey>('totalLeads');

  const { data = [], isLoading, isError } = useQuery<DepartmentReport[]>({
    queryKey: ['reports', 'departments'],
    queryFn: () => api.get('/reports/departments').then((r) => r.data),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (isError) toast.error('Failed to load department reports');
  }, [isError]);

  const sorted = [...data].sort((a, b) => {
    if (sort.key === 'name') {
      return sort.dir === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
    }
    const av = a[sort.key] as number;
    const bv = b[sort.key] as number;
    return sort.dir === 'asc' ? av - bv : bv - av;
  });

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <SortHeader label="Department" colKey="name" activeKey={sort.key} dir={sort.dir} onClick={() => toggle('name')} />
              <SortHeader label="Teams" colKey="teamsCount" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('teamsCount')} />
              <SortHeader label="Members" colKey="membersCount" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('membersCount')} />
              <SortHeader label="Total Leads" colKey="totalLeads" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('totalLeads')} />
              <SortHeader label="Won" colKey="wonLeads" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('wonLeads')} />
              <SortHeader label="Active" colKey="activeLeads" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('activeLeads')} />
              <SortHeader label="Collected Rev." colKey="collectedRevenue" activeKey={sort.key} dir={sort.dir} align="right" onClick={() => toggle('collectedRevenue')} />
              <th className="px-4 py-2.5 w-8" />
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No departments yet
                </td>
              </tr>
            )}
            {sorted.map((d) => (
              <tr
                key={d.id}
                onClick={() => onDrill(d)}
                className="border-b border-border/50 last:border-0 hover:bg-accent/30 transition-colors cursor-pointer"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">{d.name}</p>
                      {d.description && (
                        <p className="text-xs text-muted-foreground truncate">{d.description}</p>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-center text-muted-foreground">{d.teamsCount}</td>
                <td className="px-4 py-3 text-center text-muted-foreground">{d.membersCount}</td>
                <td className="px-4 py-3 text-center">{d.totalLeads}</td>
                <td className="px-4 py-3 text-center">
                  <span className="text-emerald-600 font-semibold">{d.wonLeads}</span>
                </td>
                <td className="px-4 py-3 text-center">{d.activeLeads}</td>
                <td className="px-4 py-3 text-right font-semibold text-foreground">{fmt(d.collectedRevenue)}</td>
                <td className="px-4 py-3 text-muted-foreground">
                  <ChevronRight className="w-4 h-4" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Teams table ────────────────────────────────────────────────────────────────

type TeamSortKey = 'name' | 'membersCount' | 'totalLeads' | 'wonLeads' | 'activeLeads' | 'collectedRevenue';

function TeamsTable({
  departmentId,
  onDrill,
}: {
  departmentId: number;
  onDrill: (team: TeamReport) => void;
}) {
  const { sort, toggle } = useSort<TeamSortKey>('totalLeads');

  const { data, isLoading, isError } = useQuery<{ department: { id: number; name: string }; teams: TeamReport[] }>({
    queryKey: ['reports', 'teams', departmentId],
    queryFn: () => api.get(`/reports/departments/${departmentId}/teams`).then((r) => r.data),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (isError) toast.error('Failed to load team reports');
  }, [isError]);

  const teams = data?.teams ?? [];
  const sorted = [...teams].sort((a, b) => {
    if (sort.key === 'name') {
      return sort.dir === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
    }
    const av = a[sort.key] as number;
    const bv = b[sort.key] as number;
    return sort.dir === 'asc' ? av - bv : bv - av;
  });

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <SortHeader label="Team" colKey="name" activeKey={sort.key} dir={sort.dir} onClick={() => toggle('name')} />
              <SortHeader label="Team Leader" activeKey={sort.key} dir={sort.dir} />
              <SortHeader label="Members" colKey="membersCount" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('membersCount')} />
              <SortHeader label="Total Leads" colKey="totalLeads" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('totalLeads')} />
              <SortHeader label="Won" colKey="wonLeads" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('wonLeads')} />
              <SortHeader label="Active" colKey="activeLeads" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('activeLeads')} />
              <SortHeader label="Collected Rev." colKey="collectedRevenue" activeKey={sort.key} dir={sort.dir} align="right" onClick={() => toggle('collectedRevenue')} />
              <th className="px-4 py-2.5 w-8" />
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No teams in this department
                </td>
              </tr>
            )}
            {sorted.map((t) => (
              <tr
                key={t.id}
                onClick={() => onDrill(t)}
                className="border-b border-border/50 last:border-0 hover:bg-accent/30 transition-colors cursor-pointer"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4 text-blue-500" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">{t.name}</p>
                      {t.description && (
                        <p className="text-xs text-muted-foreground truncate">{t.description}</p>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{t.teamLeader ?? '—'}</td>
                <td className="px-4 py-3 text-center text-muted-foreground">{t.membersCount}</td>
                <td className="px-4 py-3 text-center">{t.totalLeads}</td>
                <td className="px-4 py-3 text-center">
                  <span className="text-emerald-600 font-semibold">{t.wonLeads}</span>
                </td>
                <td className="px-4 py-3 text-center">{t.activeLeads}</td>
                <td className="px-4 py-3 text-right font-semibold text-foreground">{fmt(t.collectedRevenue)}</td>
                <td className="px-4 py-3 text-muted-foreground">
                  <ChevronRight className="w-4 h-4" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Members table ─────────────────────────────────────────────────────────────

type MemberSortKey = 'fullName' | 'crmRole' | 'totalLeads' | 'wonLeads' | 'activeLeads' | 'collectedRevenue' | 'connectsUsed';

function MembersTable({
  teamId,
  onDrill,
}: {
  teamId: number;
  onDrill: (m: MemberReport) => void;
}) {
  const { sort, toggle } = useSort<MemberSortKey>('totalLeads');

  const { data, isLoading, isError } = useQuery<{ team: { id: number; name: string }; members: MemberReport[] }>({
    queryKey: ['reports', 'members', teamId],
    queryFn: () => api.get(`/reports/teams/${teamId}/members`).then((r) => r.data),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (isError) toast.error('Failed to load member reports');
  }, [isError]);

  const members = data?.members ?? [];
  const sorted = [...members].sort((a, b) => {
    if (sort.key === 'fullName' || sort.key === 'crmRole') {
      const av = a[sort.key] as string;
      const bv = b[sort.key] as string;
      return sort.dir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
    }
    const av = a[sort.key] as number;
    const bv = b[sort.key] as number;
    return sort.dir === 'asc' ? av - bv : bv - av;
  });

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <SortHeader label="Member" colKey="fullName" activeKey={sort.key} dir={sort.dir} onClick={() => toggle('fullName')} />
              <SortHeader label="Position" colKey="crmRole" activeKey={sort.key} dir={sort.dir} onClick={() => toggle('crmRole')} />
              <SortHeader label="Total Leads" colKey="totalLeads" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('totalLeads')} />
              <SortHeader label="Won" colKey="wonLeads" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('wonLeads')} />
              <SortHeader label="Active" colKey="activeLeads" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('activeLeads')} />
              <SortHeader label="Collected Rev." colKey="collectedRevenue" activeKey={sort.key} dir={sort.dir} align="right" onClick={() => toggle('collectedRevenue')} />
              <SortHeader label="Connects" colKey="connectsUsed" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('connectsUsed')} />
              <th className="px-4 py-2.5 w-8" />
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No members in this team
                </td>
              </tr>
            )}
            {sorted.map((m) => (
              <tr
                key={m.memberId}
                onClick={() => onDrill(m)}
                className="border-b border-border/50 last:border-0 hover:bg-accent/30 transition-colors cursor-pointer"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center shrink-0 text-xs font-semibold text-primary">
                      {m.fullName.split(' ').slice(0, 2).map((w) => w[0]).join('')}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">{m.fullName}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {m.workCode ? `${m.workCode} · ` : ''}{m.email}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
                      m.crmRole === 'TeamLeader' && 'bg-violet-500/15 text-violet-700',
                      m.crmRole === 'Agent' && 'bg-sky-500/15 text-sky-700',
                      m.crmRole === 'Assister' && 'bg-slate-500/15 text-slate-600',
                    )}
                  >
                    {m.crmRole}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">{m.totalLeads}</td>
                <td className="px-4 py-3 text-center">
                  <span className="text-emerald-600 font-semibold">{m.wonLeads}</span>
                </td>
                <td className="px-4 py-3 text-center">{m.activeLeads}</td>
                <td className="px-4 py-3 text-right font-semibold text-foreground">{fmt(m.collectedRevenue)}</td>
                <td className="px-4 py-3 text-center text-muted-foreground">{m.connectsUsed}</td>
                <td className="px-4 py-3 text-muted-foreground">
                  <ChevronRight className="w-4 h-4" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Member's Leads (level 4 — deepest drill) ─────────────────────────────────

type LeadSortKey = 'title' | 'stage' | 'collected' | 'outstanding' | 'paymentsCount';

function MemberLeadsTable({ memberId }: { memberId: number }) {
  const router = useRouter();
  const { sort, toggle } = useSort<LeadSortKey>('collected');
  const [expandedLeadId, setExpandedLeadId] = useState<number | null>(null);

  const { data, isLoading, isError } = useQuery<MemberLeadsResponse>({
    queryKey: ['reports', 'member-leads', memberId],
    queryFn: () => api.get(`/reports/members/${memberId}/leads`).then((r) => r.data),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (isError) toast.error("Failed to load member's leads");
  }, [isError]);

  const leads = data?.leads ?? [];
  const summary = data?.summary;

  const sorted = [...leads].sort((a, b) => {
    if (sort.key === 'title') {
      return sort.dir === 'asc' ? a.title.localeCompare(b.title) : b.title.localeCompare(a.title);
    }
    if (sort.key === 'stage') {
      const av = a.pipelineStage?.name ?? '';
      const bv = b.pipelineStage?.name ?? '';
      return sort.dir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
    }
    const av =
      sort.key === 'collected' ? a.collected :
      sort.key === 'outstanding' ? a.outstanding :
      a.paymentsCount;
    const bv =
      sort.key === 'collected' ? b.collected :
      sort.key === 'outstanding' ? b.outstanding :
      b.paymentsCount;
    return sort.dir === 'asc' ? av - bv : bv - av;
  });

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Revenue summary card */}
      {summary && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-border bg-card p-3">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Leads</p>
            <p className="text-xl font-bold text-foreground mt-0.5">{summary.leadCount}</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-3">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Collected</p>
            <p className="text-xl font-bold text-emerald-600 mt-0.5">{fmt(summary.totalCollected)}</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-3">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Outstanding</p>
            <p className="text-xl font-bold text-amber-600 mt-0.5">{fmt(summary.totalOutstanding)}</p>
          </div>
        </div>
      )}

      {/* Leads table */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <SortHeader label="Lead" colKey="title" activeKey={sort.key} dir={sort.dir} onClick={() => toggle('title')} />
                <SortHeader label="Stage" colKey="stage" activeKey={sort.key} dir={sort.dir} onClick={() => toggle('stage')} />
                <SortHeader label="Source" activeKey={sort.key} dir={sort.dir} />
                <SortHeader label="Role" activeKey={sort.key} dir={sort.dir} />
                <SortHeader label="Collected" colKey="collected" activeKey={sort.key} dir={sort.dir} align="right" onClick={() => toggle('collected')} />
                <SortHeader label="Outstanding" colKey="outstanding" activeKey={sort.key} dir={sort.dir} align="right" onClick={() => toggle('outstanding')} />
                <SortHeader label="Pmts" colKey="paymentsCount" activeKey={sort.key} dir={sort.dir} align="center" onClick={() => toggle('paymentsCount')} />
                <th className="px-4 py-2.5 w-8" />
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    No leads for this member
                  </td>
                </tr>
              )}
              {sorted.map((lead) => (
                <>
                  <tr
                    key={lead.id}
                    onClick={() =>
                      setExpandedLeadId(expandedLeadId === lead.id ? null : lead.id)
                    }
                    className="border-b border-border/50 last:border-0 hover:bg-accent/30 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate">{lead.title}</p>
                        {(lead.companyName || lead.clientName) && (
                          <p className="text-xs text-muted-foreground truncate">
                            {lead.clientName ?? lead.companyName}
                            {lead.clientName && lead.companyName && ` · ${lead.companyName}`}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {lead.pipelineStage && (
                        <span
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium text-white"
                          style={{ backgroundColor: lead.pipelineStage.bgColor }}
                        >
                          {lead.pipelineStage.name}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {lead.source?.platform ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
                          lead.role === 'Agent' ? 'bg-sky-500/15 text-sky-700' : 'bg-slate-500/15 text-slate-600',
                        )}
                      >
                        {lead.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-600">{fmt(lead.collected)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-amber-600">{fmt(lead.outstanding)}</td>
                    <td className="px-4 py-3 text-center text-muted-foreground">{lead.paymentsCount}</td>
                    <td className="px-4 py-3">
                      <ChevronRight
                        className={cn(
                          'w-4 h-4 text-muted-foreground transition-transform',
                          expandedLeadId === lead.id && 'rotate-90',
                        )}
                      />
                    </td>
                  </tr>

                  {/* Expanded payment detail row */}
                  {expandedLeadId === lead.id && (
                    <tr key={`${lead.id}-details`} className="border-b border-border/50 bg-muted/20">
                      <td colSpan={8} className="px-4 py-4">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                              Payments ({lead.payments.length})
                            </p>
                            <button
                              onClick={(e) => { e.stopPropagation(); router.push(`/leads/${lead.id}`); }}
                              className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                            >
                              Open lead detail <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                          {lead.payments.length === 0 ? (
                            <p className="text-xs text-muted-foreground italic">No payments recorded yet.</p>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {lead.payments.map((p) => (
                                <div
                                  key={p.id}
                                  className="rounded-lg border border-border bg-card p-3 space-y-1"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="text-sm font-semibold text-foreground">
                                      {p.currency} {Number(p.amount).toLocaleString()}
                                    </span>
                                    {p.isPaid ? (
                                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700">
                                        Paid
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700">
                                        Unpaid
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-muted-foreground">
                                    {p.paymentStructure.name} · {p.paymentMethod.name}
                                  </p>
                                  <div className="text-[11px] text-muted-foreground flex flex-wrap gap-2">
                                    {p.paymentDate && <span>Paid on {new Date(p.paymentDate).toLocaleDateString()}</span>}
                                    {p.dueDate && <span>Due {new Date(p.dueDate).toLocaleDateString()}</span>}
                                  </div>
                                  {p.memo && <p className="text-[11px] italic text-muted-foreground">{p.memo}</p>}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Breadcrumb ────────────────────────────────────────────────────────────────

function Breadcrumb({
  drill,
  onNavigate,
}: {
  drill: DrillLevel;
  onNavigate: (next: DrillLevel) => void;
}) {
  return (
    <div className="flex items-center gap-1.5 text-sm mb-4">
      <button
        onClick={() => onNavigate({ level: 'departments' })}
        className={cn(
          'inline-flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors',
          drill.level === 'departments'
            ? 'text-foreground font-medium bg-muted'
            : 'text-muted-foreground hover:text-foreground hover:bg-muted/60',
        )}
      >
        <Building2 className="w-3.5 h-3.5" />
        All Departments
      </button>

      {drill.level !== 'departments' && (
        <>
          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50" />
          <button
            onClick={() =>
              onNavigate({
                level: 'teams',
                departmentId: drill.departmentId,
                departmentName: drill.departmentName,
              })
            }
            className={cn(
              'inline-flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors',
              drill.level === 'teams'
                ? 'text-foreground font-medium bg-muted'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/60',
            )}
          >
            <Users className="w-3.5 h-3.5" />
            {drill.departmentName}
          </button>
        </>
      )}

      {(drill.level === 'members' || drill.level === 'leads') && (
        <>
          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50" />
          <button
            onClick={() =>
              onNavigate({
                level: 'members',
                teamId: drill.teamId,
                teamName: drill.teamName,
                departmentId: drill.departmentId,
                departmentName: drill.departmentName,
              })
            }
            className={cn(
              'inline-flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors',
              drill.level === 'members'
                ? 'text-foreground font-medium bg-muted'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/60',
            )}
          >
            <User className="w-3.5 h-3.5" />
            {drill.teamName}
          </button>
        </>
      )}

      {drill.level === 'leads' && (
        <>
          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50" />
          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-foreground font-medium bg-muted">
            <DollarSign className="w-3.5 h-3.5" />
            {drill.memberName}
          </span>
        </>
      )}
    </div>
  );
}

// ── Overview section ──────────────────────────────────────────────────────────

function OverviewSection() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [appliedRange, setAppliedRange] = useState<{ start: string; end: string } | null>(null);

  function applyPreset(preset: 'thisMonth' | 'lastMonth' | 'thisYear' | 'all') {
    const now = new Date();
    if (preset === 'thisMonth') {
      const s = new Date(now.getFullYear(), now.getMonth(), 1);
      const e = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setStartDate(s.toISOString().slice(0, 10));
      setEndDate(e.toISOString().slice(0, 10));
      setAppliedRange({ start: s.toISOString().slice(0, 10), end: e.toISOString().slice(0, 10) });
    } else if (preset === 'lastMonth') {
      const s = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const e = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(s.toISOString().slice(0, 10));
      setEndDate(e.toISOString().slice(0, 10));
      setAppliedRange({ start: s.toISOString().slice(0, 10), end: e.toISOString().slice(0, 10) });
    } else if (preset === 'thisYear') {
      const s = new Date(now.getFullYear(), 0, 1);
      const e = new Date(now.getFullYear(), 11, 31);
      setStartDate(s.toISOString().slice(0, 10));
      setEndDate(e.toISOString().slice(0, 10));
      setAppliedRange({ start: s.toISOString().slice(0, 10), end: e.toISOString().slice(0, 10) });
    } else {
      setStartDate('');
      setEndDate('');
      setAppliedRange(null);
    }
  }

  const summaryParams = appliedRange
    ? `?startDate=${appliedRange.start}&endDate=${appliedRange.end}`
    : '';

  const { data: summary, isLoading: summaryLoading, isError: summaryError } = useQuery<ReportSummary>({
    queryKey: ['reports', 'summary', appliedRange],
    queryFn: () => api.get(`/reports/summary${summaryParams}`).then((r) => r.data),
    staleTime: 60_000,
  });

  const { data: pipeline = [], isLoading: pipelineLoading, isError: pipelineError } = useQuery<PipelineStageReport[]>({
    queryKey: ['reports', 'pipeline'],
    queryFn: () => api.get('/reports/pipeline').then((r) => r.data),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (summaryError || pipelineError) toast.error('Failed to load report data');
  }, [summaryError, pipelineError]);

  const totalPipelineLeads = pipeline.reduce((s, p) => s + p.count, 0);

  return (
    <div className="space-y-8">
      {/* Date range filter */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex gap-1.5">
          {(['thisMonth', 'lastMonth', 'thisYear', 'all'] as const).map((p) => (
            <button
              key={p}
              onClick={() => applyPreset(p)}
              className={cn(
                'px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors',
                (p === 'all' && !appliedRange) || (appliedRange && (
                  (p === 'thisMonth' && startDate === new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)) ||
                  (p === 'lastMonth' && startDate === new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toISOString().slice(0, 10)) ||
                  (p === 'thisYear' && startDate === `${new Date().getFullYear()}-01-01`)
                ))
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted',
              )}
            >
              {p === 'thisMonth' ? 'This Month' : p === 'lastMonth' ? 'Last Month' : p === 'thisYear' ? 'This Year' : 'All Time'}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-8 text-xs rounded-lg border border-border bg-background px-2 text-foreground"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-8 text-xs rounded-lg border border-border bg-background px-2 text-foreground"
          />
          <button
            onClick={() => setAppliedRange(startDate && endDate ? { start: startDate, end: endDate } : null)}
            className="h-8 px-3 text-xs font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Apply
          </button>
        </div>
      </div>

      {/* KPI cards */}
      {summaryLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : summary ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard icon={Target} iconColor="bg-blue-500" value={String(summary.totalLeads)} label="Total Leads" subtitle={`${summary.activeLeads} active`} />
          <KpiCard icon={Trophy} iconColor="bg-amber-500" value={String(summary.wonLeads)} label="Won" subtitle={`of ${summary.totalLeads} total`} />
          <KpiCard icon={DollarSign} iconColor="bg-emerald-500" value={fmt(summary.collectedRevenue)} label="Revenue Collected" subtitle={`${summary.pendingPayments} pending payments`} />
          <KpiCard icon={Calendar} iconColor="bg-violet-500" value={String(summary.upcomingMeetings)} label="Upcoming Meetings" subtitle={`${summary.pendingTasks ?? 0} pending tasks`} />
        </div>
      ) : null}

      {/* Pipeline Funnel */}
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3">Pipeline Funnel</h3>
        {pipelineLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Stage</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Leads</th>
                  <th className="px-4 py-2.5 text-xs font-medium text-muted-foreground w-48">% of Total</th>
                </tr>
              </thead>
              <tbody>
                {pipeline.map((stage) => {
                  const pct = totalPipelineLeads > 0 ? Math.round((stage.count / totalPipelineLeads) * 100) : 0;
                  return (
                    <tr key={stage.id} className="border-b border-border/50 last:border-0 hover:bg-accent/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: stage.bgColor }} />
                          <span className="text-foreground font-medium">{stage.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-foreground">{stage.count}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: stage.bgColor }} />
                          </div>
                          <span className="text-xs text-muted-foreground w-8 text-right">{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Revenue section (hierarchical drill-down) ────────────────────────────────

function RevenueSection() {
  const [drill, setDrill] = useState<DrillLevel>({ level: 'departments' });

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-foreground">
          {drill.level === 'departments' && 'Revenue by Department'}
          {drill.level === 'teams' && `Revenue by Team — ${drill.departmentName}`}
          {drill.level === 'members' && `Revenue by Member — ${drill.teamName}`}
          {drill.level === 'leads' && `${drill.memberName}'s Leads & Revenue`}
        </h3>
        {drill.level !== 'departments' && (
          <button
            onClick={() => {
              if (drill.level === 'leads') {
                setDrill({
                  level: 'members',
                  teamId: drill.teamId,
                  teamName: drill.teamName,
                  departmentId: drill.departmentId,
                  departmentName: drill.departmentName,
                });
              } else if (drill.level === 'members') {
                setDrill({
                  level: 'teams',
                  departmentId: drill.departmentId,
                  departmentName: drill.departmentName,
                });
              } else {
                setDrill({ level: 'departments' });
              }
            }}
            className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3 h-3" /> Back
          </button>
        )}
      </div>

      <Breadcrumb drill={drill} onNavigate={setDrill} />

      {drill.level === 'departments' && (
        <DepartmentsTable
          onDrill={(d) =>
            setDrill({ level: 'teams', departmentId: d.id, departmentName: d.name })
          }
        />
      )}
      {drill.level === 'teams' && (
        <TeamsTable
          departmentId={drill.departmentId}
          onDrill={(t) =>
            setDrill({
              level: 'members',
              teamId: t.id,
              teamName: t.name,
              departmentId: drill.departmentId,
              departmentName: drill.departmentName,
            })
          }
        />
      )}
      {drill.level === 'members' && (
        <MembersTable
          teamId={drill.teamId}
          onDrill={(m) =>
            setDrill({
              level: 'leads',
              memberId: m.userId,
              memberName: m.fullName,
              teamId: drill.teamId,
              teamName: drill.teamName,
              departmentId: drill.departmentId,
              departmentName: drill.departmentName,
            })
          }
        />
      )}
      {drill.level === 'leads' && <MemberLeadsTable memberId={drill.memberId} />}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

type ReportTab = 'overview' | 'revenue';

export default function ReportsPage() {
  const searchParams = useSearchParams();
  const tab = (searchParams.get('tab') as ReportTab) || 'overview';

  return (
    <div className="p-6 overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-foreground">
          {tab === 'overview' && 'Reports · Overview'}
          {tab === 'revenue' && 'Reports · Revenue'}
        </h2>
      </div>

      {tab === 'overview' && <OverviewSection />}
      {tab === 'revenue' && <RevenueSection />}
    </div>
  );
}
