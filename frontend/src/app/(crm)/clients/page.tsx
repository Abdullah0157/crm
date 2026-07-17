'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';
import { Users, Search, X, Building2, Pencil, Save } from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Client {
  id: number;
  title: string;
  clientName: string | null;
  companyName: string | null;
  clientEmail: string | null;
  clientPhone: string | null;
  onboardedDate: string | null;
  agent: { id: number; fullName: string; workCode: string | null } | null;
  department: { id: number; name: string } | null;
  pipelineStage: { name: string; bgColor: string } | null;
  payments: { amount: string; currency: string; isPaid: boolean }[];
}

interface Department {
  id: number;
  name: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function computeTotalPayments(payments: Client['payments']): string {
  const byCurrency: Record<string, number> = {};
  for (const p of payments) {
    if (!p.isPaid) continue;
    byCurrency[p.currency] = (byCurrency[p.currency] ?? 0) + parseFloat(p.amount);
  }
  const entries = Object.entries(byCurrency);
  if (entries.length === 0) return '—';
  return entries.map(([cur, amt]) => `${cur} ${amt.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`).join(' + ');
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ClientsPage() {
  const user = useAuthStore((s) => s.user);
  const isPrivileged = user?.role === 'SuperAdmin' || user?.role === 'Manager';

  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (departmentId) params.set('departmentId', departmentId);

  const { data: clients = [], isLoading } = useQuery<Client[]>({
    queryKey: ['clients', search, departmentId],
    queryFn: async () => {
      const res = await api.get(`/clients?${params.toString()}`);
      return res.data;
    },
  });

  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ['departments'],
    queryFn: async () => {
      const res = await api.get('/config/departments');
      return res.data;
    },
    enabled: isPrivileged,
  });

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="border-b border-border/40 px-6 py-4">
        <div className="flex items-center gap-3 mb-4">
          <Users className="w-5 h-5 text-primary" />
          <h1 className="text-xl font-semibold text-foreground">Clients</h1>
          {clients.length > 0 && (
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
              {clients.length}
            </span>
          )}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search clients or companies…"
              className="w-full pl-8 pr-3 py-1.5 text-sm bg-muted/50 border border-border/40 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary/40"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2">
                <X className="w-3 h-3 text-muted-foreground" />
              </button>
            )}
          </div>

          {isPrivileged && departments.length > 0 && (
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="text-xs bg-muted/50 border border-border/40 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {isLoading ? (
          <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
            Loading clients…
          </div>
        ) : clients.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-60 gap-3 text-center">
            <Building2 className="w-10 h-10 text-muted-foreground/30" />
            <p className="text-sm font-medium text-muted-foreground">
              {search || departmentId ? 'No clients match your filters' : 'No clients yet'}
            </p>
            <p className="text-xs text-muted-foreground/60">
              {search || departmentId ? 'Try adjusting your search or filters' : 'Leads moved to Won will appear here'}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-border/30 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/30 bg-muted/30">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Client / Company</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Lead</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Email</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Phone</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Agent</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Onboarded</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Paid</th>
                  {isPrivileged && (
                    <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20">
                {clients.map((c) => (
                  <tr key={c.id} className="bg-card hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground text-sm">{c.clientName ?? c.companyName ?? '—'}</p>
                      {c.clientName && c.companyName && (
                        <p className="text-xs text-muted-foreground">{c.companyName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/leads/${c.id}`}
                        className="text-xs text-primary hover:underline line-clamp-1"
                      >
                        {c.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{c.clientEmail ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{c.clientPhone ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {c.agent ? (
                        <span>{c.agent.fullName}{c.agent.workCode ? ` (${c.agent.workCode})` : ''}</span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {c.onboardedDate ? fmtDate(c.onboardedDate) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-foreground text-right tabular-nums">
                      {computeTotalPayments(c.payments)}
                    </td>
                    {isPrivileged && (
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setEditingClient(c)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-primary border border-primary/30 hover:bg-primary/10 transition-colors"
                          title="Edit client details"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editingClient && (
        <EditClientModal client={editingClient} onClose={() => setEditingClient(null)} />
      )}
    </div>
  );
}

// ─── Edit Client Modal ────────────────────────────────────────────────────────

function EditClientModal({ client, onClose }: { client: Client; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    clientName: client.clientName ?? '',
    companyName: client.companyName ?? '',
    clientEmail: client.clientEmail ?? '',
    clientPhone: client.clientPhone ?? '',
  });

  useEffect(() => {
    setForm({
      clientName: client.clientName ?? '',
      companyName: client.companyName ?? '',
      clientEmail: client.clientEmail ?? '',
      clientPhone: client.clientPhone ?? '',
    });
  }, [client]);

  const mutation = useMutation({
    mutationFn: (payload: Record<string, string | null>) => api.patch(`/leads/${client.id}`, payload),
    onSuccess: () => {
      toast.success('Client updated');
      qc.invalidateQueries({ queryKey: ['clients'] });
      qc.invalidateQueries({ queryKey: ['lead', String(client.id)] });
      onClose();
    },
    onError: () => toast.error('Failed to update client'),
  });

  const handleSave = () => {
    mutation.mutate({
      clientName: form.clientName.trim() || null,
      companyName: form.companyName.trim() || null,
      clientEmail: form.clientEmail.trim() || null,
      clientPhone: form.clientPhone.trim() || null,
    });
  };

  const inputCls = 'w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40';
  const labelCls = 'text-xs font-medium text-muted-foreground';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-card rounded-2xl shadow-2xl border border-border overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Edit Client</h2>
            <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">Lead: {client.title}</p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className={labelCls}>Client Name</label>
              <input
                className={inputCls}
                value={form.clientName}
                onChange={(e) => setForm((f) => ({ ...f, clientName: e.target.value }))}
                placeholder="Full name"
              />
            </div>
            <div className="space-y-1">
              <label className={labelCls}>Company</label>
              <input
                className={inputCls}
                value={form.companyName}
                onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))}
                placeholder="Company name"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className={labelCls}>Email</label>
            <input
              className={inputCls}
              type="email"
              value={form.clientEmail}
              onChange={(e) => setForm((f) => ({ ...f, clientEmail: e.target.value }))}
              placeholder="client@example.com"
            />
          </div>
          <div className="space-y-1">
            <label className={labelCls}>Phone</label>
            <input
              className={inputCls}
              value={form.clientPhone}
              onChange={(e) => setForm((f) => ({ ...f, clientPhone: e.target.value }))}
              placeholder="+1 555 0100"
            />
          </div>
        </div>

        <div className="px-5 py-3 border-t border-border flex items-center justify-end gap-2 bg-muted/20">
          <button
            onClick={onClose}
            className="px-3 h-8 text-xs font-medium text-muted-foreground hover:text-foreground rounded-md"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={mutation.isPending}
            className="inline-flex items-center gap-1.5 px-3 h-8 text-xs font-semibold text-white bg-primary hover:bg-primary/90 rounded-md disabled:opacity-60"
          >
            <Save className="w-3 h-3" />
            {mutation.isPending ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
