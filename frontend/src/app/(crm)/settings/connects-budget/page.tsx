'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';
import { confirmToast } from '@/lib/confirm';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Plus, X, Pencil, Trash2, Zap } from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ConnectsBudget {
  id: number;
  team: { id: number; name: string } | null;
  agent: { id: number; fullName: string } | null;
  source: { id: number; name: string; platform: string };
  month: string;
  totalBudget: number;
  usedConnects: number;
  remaining: number;
  createdBy: { id: number; fullName: string };
  createdOn: string;
}

interface Source {
  id: number;
  name: string;
  platform: string;
  hasConnects: boolean;
  isActive: boolean;
}

interface Team {
  id: number;
  name: string;
  department: { id: number; name: string };
}

interface Agent {
  id: number;
  fullName: string;
  workCode: string | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtMonth(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function UsageBar({ used, total }: { used: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const color =
    pct >= 90 ? 'bg-destructive' : pct >= 70 ? 'bg-yellow-500' : 'bg-green-500';
  return (
    <div className="flex items-center gap-2 min-w-0">
      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
        <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[11px] text-muted-foreground shrink-0 tabular-nums">
        {used}/{total}
      </span>
    </div>
  );
}

// ─── Add / Edit Drawer ────────────────────────────────────────────────────────

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  editing: ConnectsBudget | null;
}

function BudgetDrawer({ open, onClose, editing }: DrawerProps) {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canPickTeam = user?.role === 'SuperAdmin' || user?.role === 'Manager';

  const [targetType, setTargetType] = useState<'team' | 'agent'>('team');
  const [form, setForm] = useState({
    crmTeamId: '',
    agentId: '',
    sourceId: '',
    month: new Date().toISOString().slice(0, 7),
    totalBudget: '',
  });

  const { data: sources = [] } = useQuery({
    queryKey: ['config', 'sources'],
    queryFn: async () => {
      const { data } = await api.get<Source[]>('/config/sources');
      return data.filter((s) => s.hasConnects && s.isActive);
    },
    enabled: open,
  });

  const { data: teams = [] } = useQuery<Team[]>({
    queryKey: ['teams-for-budget'],
    queryFn: async () => {
      const { data } = await api.get<{ id: number; name: string; department: { id: number; name: string } }[]>('/teams');
      return data;
    },
    enabled: open && canPickTeam && targetType === 'team',
  });

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ['agents-for-budget'],
    queryFn: async () => {
      const { data } = await api.get<{ id: number; fullName: string; workCode: string | null; role: string }[]>('/users');
      return data.filter((u) => u.role === 'Agent');
    },
    enabled: open && canPickTeam && targetType === 'agent',
  });

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post('/connects-budget', payload).then((r) => r.data),
    onSuccess: () => {
      toast.success('Budget created');
      qc.invalidateQueries({ queryKey: ['connects-budget'] });
      onClose();
      reset();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Failed to create budget'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, totalBudget }: { id: number; totalBudget: number }) =>
      api.patch(`/connects-budget/${id}`, { totalBudget }).then((r) => r.data),
    onSuccess: () => {
      toast.success('Budget updated');
      qc.invalidateQueries({ queryKey: ['connects-budget'] });
      onClose();
    },
    onError: () => toast.error('Failed to update budget'),
  });

  function reset() {
    setForm({ crmTeamId: '', agentId: '', sourceId: '', month: new Date().toISOString().slice(0, 7), totalBudget: '' });
    setTargetType('team');
  }

  function handleSubmit() {
    if (!form.sourceId) { toast.error('Source is required'); return; }
    if (!form.totalBudget || isNaN(Number(form.totalBudget))) { toast.error('Budget amount is required'); return; }

    if (editing) {
      updateMutation.mutate({ id: editing.id, totalBudget: Number(form.totalBudget) });
      return;
    }

    if (targetType === 'team' && !form.crmTeamId) { toast.error('Team is required'); return; }
    if (targetType === 'agent' && !form.agentId) { toast.error('Agent is required'); return; }

    const payload: Record<string, unknown> = {
      sourceId: Number(form.sourceId),
      month: `${form.month}-01`,
      totalBudget: Number(form.totalBudget),
    };
    if (targetType === 'team') payload.crmTeamId = Number(form.crmTeamId);
    else payload.agentId = Number(form.agentId);

    createMutation.mutate(payload);
  }

  // When editing, pre-fill totalBudget
  const displayBudget = editing ? (form.totalBudget || String(editing.totalBudget)) : form.totalBudget;

  if (!open) return null;

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      <div className="fixed right-0 top-0 h-full w-[440px] bg-background border-l border-border z-50 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <h2 className="text-sm font-semibold text-foreground">{editing ? 'Edit Budget' : 'Set Connects Budget'}</h2>
          <button onClick={onClose} className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {!editing && canPickTeam && (
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Budget for</label>
              <div className="flex gap-2">
                {(['team', 'agent'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTargetType(t)}
                    className={cn(
                      'flex-1 h-8 rounded-lg text-xs font-medium border transition-colors',
                      targetType === t
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground',
                    )}
                  >
                    {t === 'team' ? 'Team' : 'Individual Agent'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!editing && canPickTeam && targetType === 'team' && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Team *</label>
              <select
                value={form.crmTeamId}
                onChange={(e) => setForm((f) => ({ ...f, crmTeamId: e.target.value }))}
                className="w-full h-9 text-sm border border-border rounded-lg px-2.5 bg-background text-foreground"
              >
                <option value="">Select team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} — {t.department?.name}</option>
                ))}
              </select>
            </div>
          )}

          {!editing && canPickTeam && targetType === 'agent' && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Agent *</label>
              <select
                value={form.agentId}
                onChange={(e) => setForm((f) => ({ ...f, agentId: e.target.value }))}
                className="w-full h-9 text-sm border border-border rounded-lg px-2.5 bg-background text-foreground"
              >
                <option value="">Select agent</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>{a.fullName}{a.workCode ? ` (${a.workCode})` : ''}</option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Source *</label>
            <select
              value={editing ? String(editing.source.id) : form.sourceId}
              onChange={(e) => setForm((f) => ({ ...f, sourceId: e.target.value }))}
              disabled={!!editing}
              className="w-full h-9 text-sm border border-border rounded-lg px-2.5 bg-background text-foreground disabled:opacity-60"
            >
              <option value="">Select source</option>
              {sources.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.platform})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Month *</label>
              <input
                type="month"
                value={editing ? editing.month.slice(0, 7) : form.month}
                onChange={(e) => setForm((f) => ({ ...f, month: e.target.value }))}
                disabled={!!editing}
                className="w-full h-9 text-sm border border-border rounded-lg px-2.5 bg-background text-foreground disabled:opacity-60"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Connects Budget *</label>
              <input
                type="number"
                value={displayBudget}
                onChange={(e) => setForm((f) => ({ ...f, totalBudget: e.target.value }))}
                placeholder="e.g. 80"
                min={1}
                className="w-full h-9 text-sm border border-border rounded-lg px-2.5 bg-background text-foreground"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border shrink-0">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button size="sm" onClick={handleSubmit} disabled={isPending}>
            {isPending ? 'Saving…' : editing ? 'Save Changes' : 'Create Budget'}
          </Button>
        </div>
      </div>
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ConnectsBudgetPage() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ConnectsBudget | null>(null);

  const canWrite = user?.role === 'SuperAdmin' || user?.role === 'Manager';

  const { data: budgets = [], isLoading } = useQuery<ConnectsBudget[]>({
    queryKey: ['connects-budget'],
    queryFn: async () => {
      const { data } = await api.get('/connects-budget');
      return data;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/connects-budget/${id}`),
    onSuccess: () => {
      toast.success('Budget deleted');
      qc.invalidateQueries({ queryKey: ['connects-budget'] });
    },
    onError: () => toast.error('Failed to delete budget'),
  });

  function openEdit(b: ConnectsBudget) {
    setEditing(b);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setEditing(null);
  }

  const totalBudget = budgets.reduce((s, b) => s + b.totalBudget, 0);
  const totalUsed = budgets.reduce((s, b) => s + b.usedConnects, 0);

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-foreground">Connects Budget</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Set monthly connect allocations per team or agent and track usage</p>
        </div>
        {canWrite && (
          <Button size="sm" onClick={() => setDrawerOpen(true)}>
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            Set Budget
          </Button>
        )}
      </div>

      {/* KPI strip */}
      {budgets.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total Budget', value: totalBudget.toLocaleString(), sub: 'this month across all' },
            { label: 'Used', value: totalUsed.toLocaleString(), sub: `${totalBudget > 0 ? Math.round((totalUsed / totalBudget) * 100) : 0}% consumed` },
            { label: 'Remaining', value: Math.max(0, totalBudget - totalUsed).toLocaleString(), sub: 'connects left' },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-xl border border-border bg-card p-4 space-y-1">
              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">{kpi.label}</p>
              <div className="flex items-baseline gap-1.5">
                <Zap className="w-4 h-4 text-primary" />
                <span className="text-xl font-semibold text-foreground tabular-nums">{kpi.value}</span>
              </div>
              <p className="text-[11px] text-muted-foreground">{kpi.sub}</p>
            </div>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              <th className="px-4 py-3 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Target</th>
              <th className="px-4 py-3 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Source</th>
              <th className="px-4 py-3 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Month</th>
              <th className="px-4 py-3 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider w-52">Usage</th>
              {canWrite && <th className="px-4 py-3 w-20" />}
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-sm text-muted-foreground">
                  Loading…
                </td>
              </tr>
            )}
            {!isLoading && budgets.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
                      <Zap className="w-6 h-6 text-muted-foreground" strokeWidth={1.5} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">No budgets set</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Set a monthly connects budget for a team or agent to track usage</p>
                    </div>
                    {canWrite && (
                      <Button size="sm" variant="outline" onClick={() => setDrawerOpen(true)}>
                        <Plus className="w-3.5 h-3.5 mr-1.5" /> Set First Budget
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            )}
            {budgets.map((b) => (
              <tr key={b.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3">
                  {b.team ? (
                    <div>
                      <p className="text-xs font-medium text-foreground">{b.team.name}</p>
                      <Badge variant="secondary" className="text-[10px] mt-0.5">Team</Badge>
                    </div>
                  ) : b.agent ? (
                    <div>
                      <p className="text-xs font-medium text-foreground">{b.agent.fullName}</p>
                      <Badge variant="outline" className="text-[10px] mt-0.5">Agent</Badge>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <p className="text-xs font-medium text-foreground">{b.source.name}</p>
                  <p className="text-[11px] text-muted-foreground">{b.source.platform}</p>
                </td>
                <td className="px-4 py-3 text-xs text-foreground">{fmtMonth(b.month)}</td>
                <td className="px-4 py-3">
                  <UsageBar used={b.usedConnects} total={b.totalBudget} />
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {b.remaining >= 0 ? `${b.remaining} remaining` : `${Math.abs(b.remaining)} over budget`}
                  </p>
                </td>
                {canWrite && (
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      <button
                        onClick={() => openEdit(b)}
                        className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => confirmToast({
                          title: 'Delete this budget?',
                          description: 'This cannot be undone.',
                          confirmLabel: 'Delete',
                          destructive: true,
                          onConfirm: () => deleteMutation.mutate(b.id),
                        })}
                        className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <BudgetDrawer open={drawerOpen} onClose={closeDrawer} editing={editing} />
    </div>
  );
}
