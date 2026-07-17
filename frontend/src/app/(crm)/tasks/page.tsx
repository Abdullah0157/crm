'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  CheckSquare,
  Search,
  X,
  Filter,
  Clock,
  Loader2,
  CheckCircle2,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Task {
  id: number;
  taskDetail: string;
  status: 'Pending' | 'InProgress' | 'Done';
  dueDate: string | null;
  completedOn: string | null;
  createdOn: string;
  lead: {
    id: number;
    title: string;
    pipelineStage: { id: number; name: string; bgColor: string } | null;
  };
  assignedTo: { id: number; fullName: string };
  assignedBy: { id: number; fullName: string };
}

// ─── Status helpers ───────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<Task['status'], { label: string; className: string; icon: React.ElementType }> = {
  Pending:    { label: 'Pending',     className: 'bg-zinc-500/15 text-zinc-400',    icon: Clock },
  InProgress: { label: 'In Progress', className: 'bg-amber-500/15 text-amber-400',  icon: Loader2 },
  Done:       { label: 'Done',        className: 'bg-emerald-500/15 text-emerald-400', icon: CheckCircle2 },
};

const STATUSES: Array<Task['status'] | 'All'> = ['All', 'Pending', 'InProgress', 'Done'];

function StatusBadge({ status }: { status: Task['status'] }) {
  const cfg = STATUS_CONFIG[status];
  const Icon = cfg.icon;
  return (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium', cfg.className)}>
      <Icon className="w-3 h-3" />
      {cfg.label}
    </span>
  );
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function TasksPage() {
  const [statusFilter, setStatusFilter] = useState<Task['status'] | 'All'>('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const params = new URLSearchParams();
  if (statusFilter !== 'All') params.set('status', statusFilter);
  if (fromDate) params.set('fromDate', fromDate);
  if (toDate) params.set('toDate', toDate);

  const { data: tasks = [], isLoading } = useQuery<Task[]>({
    queryKey: ['tasks', statusFilter, fromDate, toDate],
    queryFn: async () => {
      const res = await api.get(`/tasks?${params.toString()}`);
      return res.data;
    },
  });

  const hasFilters = statusFilter !== 'All' || !!fromDate || !!toDate;

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="border-b border-border/40 px-6 py-4">
        <div className="flex items-center gap-3 mb-4">
          <CheckSquare className="w-5 h-5 text-primary" />
          <h1 className="text-xl font-semibold text-foreground">Tasks</h1>
          {tasks.length > 0 && (
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
              {tasks.length}
            </span>
          )}
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Status pills */}
          <div className="flex items-center gap-1.5">
            {STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors',
                  statusFilter === s
                    ? 'bg-primary/15 text-primary'
                    : 'text-muted-foreground hover:bg-muted/60',
                )}
              >
                {s === 'InProgress' ? 'In Progress' : s}
              </button>
            ))}
          </div>

          {/* Date range */}
          <div className="flex items-center gap-1.5 ml-auto">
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

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
            Loading tasks…
          </div>
        ) : tasks.length === 0 ? (
          <EmptyState hasFilters={hasFilters} />
        ) : (
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted/40 border-b border-border/30">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Task</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Lead</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Assigned To</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Due Date</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/20">
              {tasks.map((task) => (
                <tr key={task.id} className="hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3 max-w-xs">
                    <p className="text-xs text-foreground line-clamp-2">{task.taskDetail}</p>
                    <p className="text-[11px] text-muted-foreground/60 mt-0.5">
                      by {task.assignedBy.fullName}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {task.lead.pipelineStage && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: task.lead.pipelineStage.bgColor }}
                        />
                      )}
                      <Link
                        href={`/leads/${task.lead.id}`}
                        className="text-xs font-medium text-foreground hover:text-primary transition-colors truncate max-w-[160px]"
                      >
                        {task.lead.title}
                      </Link>
                    </div>
                    {task.lead.pipelineStage && (
                      <p className="text-[11px] text-muted-foreground/60 mt-0.5 pl-3.5">
                        {task.lead.pipelineStage.name}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center text-[9px] font-bold text-primary shrink-0">
                        {getInitials(task.assignedTo.fullName)}
                      </div>
                      <span className="text-xs text-muted-foreground">{task.assignedTo.fullName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    <span className={cn(
                      task.dueDate && task.status !== 'Done' && new Date(task.dueDate) < new Date()
                        ? 'text-red-400 font-medium'
                        : '',
                    )}>
                      {formatDate(task.dueDate)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={task.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ─── Empty State ───────────────────────────────────────────────────────────────

function EmptyState({ hasFilters }: { hasFilters: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center h-60 gap-3 text-center">
      <CheckSquare className="w-10 h-10 text-muted-foreground/30" />
      <p className="text-sm font-medium text-muted-foreground">
        {hasFilters ? 'No tasks match your filters' : 'No tasks yet'}
      </p>
      <p className="text-xs text-muted-foreground/60">
        {hasFilters
          ? 'Try adjusting your filters or date range'
          : 'Tasks created on leads will appear here'}
      </p>
    </div>
  );
}
