'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';
import { confirmToast } from '@/lib/confirm';
import { cn } from '@/lib/utils';
import { Target, Plus, X, Trash2, TrendingUp, CheckCircle2, AlertCircle } from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface SalesTarget {
  id: number;
  targetMonth: string;
  targetAmount: string;
  achievedAmount: number;
  currency: string;
  notes: string | null;
  createdOn: string;
  user: { id: number; fullName: string; workCode: string | null; role: string } | null;
  team: { id: number; name: string } | null;
  setBy: { id: number; fullName: string };
}

interface CrmUser {
  id: number;
  fullName: string;
  workCode: string | null;
  role: string;
  isActive: boolean;
}

interface CrmTeam {
  id: number;
  name: string;
  isActive: boolean;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtMonth(iso: string) {
  const d = new Date(iso + (iso.length === 7 ? '-01' : ''));
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function fmtAmount(n: number | string) {
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function ProgressBar({ achieved, target }: { achieved: number; target: number }) {
  const pct = target > 0 ? Math.min((achieved / target) * 100, 100) : 0;
  const realPct = target > 0 ? (achieved / target) * 100 : 0;
  const color =
    realPct >= 100 ? 'bg-emerald-500' :
    realPct >= 70  ? 'bg-amber-400' :
    realPct >= 40  ? 'bg-orange-400' :
                     'bg-red-500';

  return (
    <div className="flex items-center gap-2 min-w-[140px]">
      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <div
          className={cn('h-full rounded-full transition-all', color)}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={cn(
        'text-xs font-semibold tabular-nums w-10 text-right',
        realPct >= 100 ? 'text-emerald-500' :
        realPct >= 70  ? 'text-amber-500' :
        realPct >= 40  ? 'text-orange-400' :
                         'text-red-500',
      )}>
        {realPct.toFixed(0)}%
      </span>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SalesTargetsPage() {
  const user = useAuthStore((s) => s.user);
  const isPrivileged = user?.role === 'SuperAdmin' || user?.role === 'Manager';

  const [filterMonth, setFilterMonth] = useState('');
  const [showModal, setShowModal] = useState(false);

  const params = new URLSearchParams();
  if (filterMonth) params.set('month', filterMonth);

  const qc = useQueryClient();

  const { data: targets = [], isLoading } = useQuery<SalesTarget[]>({
    queryKey: ['sales-targets', filterMonth],
    queryFn: async () => {
      const res = await api.get(`/sales-targets?${params.toString()}`);
      return res.data;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/sales-targets/${id}`);
    },
    onSuccess: () => {
      toast.success('Target deleted');
      qc.invalidateQueries({ queryKey: ['sales-targets'] });
    },
    onError: () => toast.error('Failed to delete target'),
  });

  // Summary cards (only meaningful when showing a single month)
  const totalTarget = targets.reduce((s, t) => s + parseFloat(t.targetAmount), 0);
  const totalAchieved = targets.reduce((s, t) => s + t.achievedAmount, 0);
  const hitCount = targets.filter((t) => t.achievedAmount >= parseFloat(t.targetAmount)).length;

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="border-b border-border/40 px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Target className="w-5 h-5 text-primary" />
            <h1 className="text-xl font-semibold text-foreground">Sales Targets</h1>
            {targets.length > 0 && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                {targets.length}
              </span>
            )}
          </div>

          {isPrivileged && (
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Set Target
            </button>
          )}
        </div>

        {/* Filter */}
        <div className="flex items-center gap-3">
          <input
            type="month"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="text-xs bg-muted/50 border border-border/40 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground"
          />
          {filterMonth && (
            <button onClick={() => setFilterMonth('')} className="text-xs text-muted-foreground hover:text-foreground">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Summary cards — only when targets exist */}
      {!isLoading && targets.length > 0 && (
        <div className="px-6 py-4 grid grid-cols-3 gap-4 border-b border-border/30">
          <div className="rounded-xl border border-border/30 bg-card p-4">
            <p className="text-xs text-muted-foreground mb-1">Total Target</p>
            <p className="text-lg font-bold text-foreground tabular-nums">{fmtAmount(totalTarget)}</p>
          </div>
          <div className="rounded-xl border border-border/30 bg-card p-4">
            <p className="text-xs text-muted-foreground mb-1">Total Achieved</p>
            <p className={cn(
              'text-lg font-bold tabular-nums',
              totalAchieved >= totalTarget ? 'text-emerald-500' : 'text-foreground',
            )}>
              {fmtAmount(totalAchieved)}
            </p>
          </div>
          <div className="rounded-xl border border-border/30 bg-card p-4">
            <p className="text-xs text-muted-foreground mb-1">Targets Hit</p>
            <p className="text-lg font-bold text-foreground tabular-nums">
              {hitCount} <span className="text-sm font-normal text-muted-foreground">/ {targets.length}</span>
            </p>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {isLoading ? (
          <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
            Loading targets…
          </div>
        ) : targets.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-60 gap-3 text-center">
            <Target className="w-10 h-10 text-muted-foreground/30" />
            <p className="text-sm font-medium text-muted-foreground">
              {filterMonth ? 'No targets for this month' : 'No sales targets set'}
            </p>
            <p className="text-xs text-muted-foreground/60">
              {isPrivileged ? 'Set a target to motivate your team' : 'No targets assigned to you yet'}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-border/30 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/30 bg-muted/30">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Target For</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Month</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Target</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Achieved</th>
                  <th className="px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Progress</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Currency</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Set By</th>
                  {isPrivileged && (
                    <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20">
                {targets.map((t) => {
                  const targetAmt = parseFloat(t.targetAmount);
                  const achieved = t.achievedAmount;
                  const hit = achieved >= targetAmt;

                  return (
                    <tr key={t.id} className="bg-card hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {hit
                            ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            : <AlertCircle className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0" />
                          }
                          <div>
                            {t.user ? (
                              <>
                                <p className="text-sm font-medium text-foreground">{t.user.fullName}</p>
                                <p className="text-xs text-muted-foreground">
                                  {t.user.role}{t.user.workCode ? ` · ${t.user.workCode}` : ''}
                                </p>
                              </>
                            ) : t.team ? (
                              <>
                                <p className="text-sm font-medium text-foreground">{t.team.name}</p>
                                <p className="text-xs text-muted-foreground">Team</p>
                              </>
                            ) : (
                              <p className="text-sm text-muted-foreground">—</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground">{fmtMonth(t.targetMonth)}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-foreground text-right tabular-nums">
                        {fmtAmount(targetAmt)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <span className={cn(
                          'text-sm font-semibold',
                          hit ? 'text-emerald-500' : achieved > 0 ? 'text-amber-500' : 'text-muted-foreground',
                        )}>
                          {fmtAmount(achieved)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <ProgressBar achieved={achieved} target={targetAmt} />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{t.currency}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{t.setBy.fullName}</td>
                      {isPrivileged && (
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => confirmToast({
                              title: 'Delete this target?',
                              description: 'This cannot be undone.',
                              confirmLabel: 'Delete',
                              destructive: true,
                              onConfirm: () => deleteMutation.mutate(t.id),
                            })}
                            className="p-1.5 rounded-md text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && isPrivileged && (
        <SetTargetModal onClose={() => setShowModal(false)} />
      )}
    </div>
  );
}

// ─── Set Target Modal ─────────────────────────────────────────────────────────

function SetTargetModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [assignTo, setAssignTo] = useState<'agent' | 'team'>('agent');
  const [form, setForm] = useState({
    userId: '',
    teamId: '',
    targetMonth: '',
    targetAmount: '',
    currency: 'USD',
    notes: '',
  });
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  const { data: users = [] } = useQuery<CrmUser[]>({
    queryKey: ['users'],
    queryFn: async () => {
      const res = await api.get('/users');
      return res.data;
    },
  });

  const { data: teams = [] } = useQuery<CrmTeam[]>({
    queryKey: ['teams'],
    queryFn: async () => {
      const res = await api.get('/teams');
      return res.data;
    },
  });

  const agentUsers = users.filter((u) => u.role === 'Agent' && u.isActive);

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/sales-targets', {
        ...(assignTo === 'agent' ? { userId: Number(form.userId) } : { teamId: Number(form.teamId) }),
        targetMonth: form.targetMonth + '-01',
        targetAmount: parseFloat(form.targetAmount),
        currency: form.currency,
        ...(form.notes ? { notes: form.notes } : {}),
      });
      return res.data;
    },
    onSuccess: () => {
      toast.success('Target set');
      qc.invalidateQueries({ queryKey: ['sales-targets'] });
      onClose();
    },
    onError: () => toast.error('Failed to set target'),
  });

  function handleSubmit() {
    const errs: Record<string, boolean> = {};
    if (assignTo === 'agent' && !form.userId) errs.userId = true;
    if (assignTo === 'team' && !form.teamId) errs.teamId = true;
    if (!form.targetMonth) errs.targetMonth = true;
    if (!form.targetAmount || isNaN(parseFloat(form.targetAmount))) errs.targetAmount = true;
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    mutation.mutate();
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-background border border-border rounded-2xl shadow-2xl w-full max-w-md">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h2 className="text-sm font-semibold text-foreground">Set Sales Target</h2>
            <button onClick={onClose} className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-5 py-4 space-y-4">
            {/* Assign To toggle */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Assign To</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => { setAssignTo('agent'); setForm((f) => ({ ...f, teamId: '' })); }}
                  className={cn(
                    'flex-1 py-1.5 text-xs font-medium rounded-lg border transition-colors',
                    assignTo === 'agent' ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted',
                  )}
                >
                  Agent
                </button>
                <button
                  type="button"
                  onClick={() => { setAssignTo('team'); setForm((f) => ({ ...f, userId: '' })); }}
                  className={cn(
                    'flex-1 py-1.5 text-xs font-medium rounded-lg border transition-colors',
                    assignTo === 'team' ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted',
                  )}
                >
                  Team
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                {assignTo === 'agent' ? 'Agent *' : 'Team *'}
              </label>
              {assignTo === 'agent' ? (
                <select
                  value={form.userId}
                  onChange={(e) => setForm({ ...form, userId: e.target.value })}
                  className={cn(
                    'w-full h-9 text-sm rounded-lg border bg-background px-3 text-foreground',
                    errors.userId ? 'border-destructive' : 'border-border',
                  )}
                >
                  <option value="">— Select agent —</option>
                  {agentUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName}{u.workCode ? ` (${u.workCode})` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={form.teamId}
                  onChange={(e) => setForm({ ...form, teamId: e.target.value })}
                  className={cn(
                    'w-full h-9 text-sm rounded-lg border bg-background px-3 text-foreground',
                    errors.teamId ? 'border-destructive' : 'border-border',
                  )}
                >
                  <option value="">— Select team —</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Month *</label>
              <input
                type="month"
                value={form.targetMonth}
                onChange={(e) => setForm({ ...form, targetMonth: e.target.value })}
                className={cn(
                  'w-full h-9 text-sm rounded-lg border bg-background px-3 text-foreground',
                  errors.targetMonth ? 'border-destructive' : 'border-border',
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Target Amount *</label>
                <input
                  type="number"
                  value={form.targetAmount}
                  onChange={(e) => setForm({ ...form, targetAmount: e.target.value })}
                  placeholder="e.g. 10000"
                  className={cn(
                    'w-full h-9 text-sm rounded-lg border bg-background px-3 text-foreground',
                    errors.targetAmount ? 'border-destructive' : 'border-border',
                  )}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Currency</label>
                <select
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground"
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                  <option value="PKR">PKR</option>
                  <option value="AED">AED</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Notes</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Optional note…"
                className="w-full text-sm rounded-lg border border-border bg-background px-3 py-2 text-foreground resize-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-border">
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-xs rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={mutation.isPending}
              className="px-4 py-1.5 text-xs rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
            >
              {mutation.isPending ? 'Saving…' : 'Set Target'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
