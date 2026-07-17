'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  Shield,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Filter,
  User,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';

// ─── Types ────────────────────────────────────────────────────────────────────

interface AuditLog {
  id: number;
  action: string;
  module: string;
  entityId: number | null;
  entityLabel: string | null;
  meta: Record<string, unknown> | null;
  createdOn: string;
  user: {
    id: number;
    fullName: string;
    workCode: string | null;
    role: string;
  };
}

interface AuditResponse {
  total: number;
  page: number;
  limit: number;
  logs: AuditLog[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const MODULES = ['Lead', 'Payment', 'Quotation', 'FollowUp', 'Meeting', 'Task', 'User'];
const ACTIONS = ['CREATE', 'UPDATE', 'DELETE', 'SEND', 'STATUS_CHANGE', 'LOGIN'];

const ACTION_STYLES: Record<string, string> = {
  CREATE:        'bg-emerald-500/15 text-emerald-400',
  UPDATE:        'bg-blue-500/15 text-blue-400',
  DELETE:        'bg-red-500/15 text-red-400',
  SEND:          'bg-purple-500/15 text-purple-400',
  STATUS_CHANGE: 'bg-amber-500/15 text-amber-400',
  LOGIN:         'bg-zinc-500/15 text-zinc-400',
};

const ROLE_STYLES: Record<string, string> = {
  SuperAdmin: 'bg-primary/20 text-primary',
  Manager:    'bg-emerald-500/20 text-emerald-400',
  Agent:      'bg-amber-500/20 text-amber-400',
};

function getInitials(name: string) {
  return name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

function formatDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

function buildDescription(log: AuditLog): string {
  const action = log.action.replace('_', ' ').toLowerCase();
  const entity = log.entityLabel ? `"${log.entityLabel}"` : `#${log.entityId}`;
  const meta = log.meta as any;

  if (log.action === 'STATUS_CHANGE' && meta?.from && meta?.to) {
    return `Changed ${log.module} ${entity} status from ${meta.from} → ${meta.to}`;
  }
  return `${action.charAt(0).toUpperCase() + action.slice(1)}d ${log.module} ${entity}`;
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AuditLogsPage() {
  const currentUser = useAuthStore((s) => s.user);
  const isSuperAdmin = currentUser?.role === 'SuperAdmin';

  const [moduleFilter, setModuleFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const LIMIT = 50;

  const params = new URLSearchParams();
  if (moduleFilter) params.set('module', moduleFilter);
  if (actionFilter) params.set('action', actionFilter);
  if (fromDate) params.set('fromDate', fromDate);
  if (toDate) params.set('toDate', toDate);
  params.set('page', String(page));
  params.set('limit', String(LIMIT));

  const { data, isLoading } = useQuery<AuditResponse>({
    queryKey: ['audit-logs', moduleFilter, actionFilter, fromDate, toDate, page],
    queryFn: async () => {
      const res = await api.get(`/audit-logs?${params.toString()}`);
      return res.data;
    },
  });

  const logs = data?.logs ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / LIMIT);

  function clearFilters() {
    setModuleFilter('');
    setActionFilter('');
    setFromDate('');
    setToDate('');
    setPage(1);
  }

  const hasFilters = !!(moduleFilter || actionFilter || fromDate || toDate);

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="border-b border-border/40 px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-primary" />
            <h1 className="text-xl font-semibold text-foreground">Audit Logs</h1>
            {total > 0 && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                {total.toLocaleString()}
              </span>
            )}
          </div>

          {hasFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-3.5 h-3.5" /> Clear filters
            </button>
          )}
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-muted-foreground" />

            <select
              value={moduleFilter}
              onChange={(e) => { setModuleFilter(e.target.value); setPage(1); }}
              className={selectCls}
            >
              <option value="">All modules</option>
              {MODULES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>

            <select
              value={actionFilter}
              onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
              className={selectCls}
            >
              <option value="">All actions</option>
              {ACTIONS.map((a) => <option key={a} value={a}>{a.replace('_', ' ')}</option>)}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
              className={inputCls}
            />
            <span className="text-xs text-muted-foreground">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => { setToDate(e.target.value); setPage(1); }}
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-40 text-sm text-muted-foreground">
            Loading audit logs…
          </div>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-60 gap-3 text-center">
            <Shield className="w-10 h-10 text-muted-foreground/30" />
            <p className="text-sm font-medium text-muted-foreground">No audit logs found</p>
            {hasFilters && (
              <p className="text-xs text-muted-foreground/60">Try adjusting your filters</p>
            )}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted/40 border-b border-border/30">
              <tr>
                <th className={thCls}>Timestamp</th>
                <th className={thCls}>User</th>
                <th className={thCls}>Action</th>
                <th className={thCls}>Module</th>
                <th className={thCls}>Description</th>
                {isSuperAdmin && <th className={thCls}>Role</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/20">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-muted/20 transition-colors">
                  {/* Timestamp */}
                  <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap font-mono">
                    {formatDateTime(log.createdOn)}
                  </td>

                  {/* User */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">
                        {getInitials(log.user.fullName)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-foreground truncate">{log.user.fullName}</p>
                        {log.user.workCode && (
                          <p className="text-[10px] text-muted-foreground">{log.user.workCode}</p>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Action badge */}
                  <td className="px-4 py-3">
                    <span className={cn(
                      'px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide',
                      ACTION_STYLES[log.action] ?? 'bg-zinc-500/10 text-zinc-400',
                    )}>
                      {log.action.replace('_', ' ')}
                    </span>
                  </td>

                  {/* Module */}
                  <td className="px-4 py-3 text-xs font-medium text-foreground">
                    {log.module}
                  </td>

                  {/* Description */}
                  <td className="px-4 py-3 text-xs text-muted-foreground max-w-sm">
                    <span className="line-clamp-2">{buildDescription(log)}</span>
                  </td>

                  {/* Role (SuperAdmin only) */}
                  {isSuperAdmin && (
                    <td className="px-4 py-3">
                      <span className={cn(
                        'px-1.5 py-0.5 rounded-full text-[10px] font-semibold',
                        ROLE_STYLES[log.user.role] ?? 'bg-zinc-500/10 text-zinc-400',
                      )}>
                        {log.user.role}
                      </span>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-6 py-3 border-t border-border/30 shrink-0">
          <p className="text-xs text-muted-foreground">
            Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, total)} of {total.toLocaleString()}
          </p>
          <div className="flex items-center gap-1.5">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className="p-1.5 rounded-lg hover:bg-muted/60 transition-colors disabled:opacity-30"
            >
              <ChevronLeft className="w-4 h-4 text-muted-foreground" />
            </button>
            <span className="text-xs text-muted-foreground px-2">
              {page} / {totalPages}
            </span>
            <button
              disabled={page === totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 rounded-lg hover:bg-muted/60 transition-colors disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const thCls = 'px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider';
const selectCls = 'text-xs bg-muted/50 border border-border/40 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground';
const inputCls = 'text-xs bg-muted/50 border border-border/40 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground';
