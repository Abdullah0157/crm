'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';
import { confirmToast } from '@/lib/confirm';
import { cn } from '@/lib/utils';
import { FileSignature, Plus, X, Trash2, Send, CheckCircle2, XCircle } from 'lucide-react';
import Link from 'next/link';

interface Contract {
  id: number;
  contractNumber: string;
  title: string;
  status: string;
  value: string | null;
  currency: string;
  startDate: string | null;
  endDate: string | null;
  notes: string | null;
  createdOn: string;
  sentOn: string | null;
  signedOn: string | null;
  lead: { id: number; title: string; clientName: string | null; companyName: string | null };
  quotation: { id: number; quotationNumber: string; totalAmount: string; currency: string } | null;
  createdBy: { id: number; fullName: string };
}

const STATUS_STYLES: Record<string, string> = {
  Draft: 'bg-muted text-muted-foreground',
  Sent: 'bg-blue-500/15 text-blue-400',
  Signed: 'bg-emerald-500/15 text-emerald-400',
  Cancelled: 'bg-red-500/15 text-red-400',
};

const CURRENCIES = ['USD', 'PKR', 'EUR', 'GBP', 'AED'];

export default function ContractsPage() {
  const { user } = useAuthStore();
  const isAgent = user?.role === 'Agent';
  const canChangeStatus = user?.role === 'SuperAdmin' || user?.role === 'Manager';
  const qc = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ leadId: '', quotationId: '', title: '', value: '', currency: 'USD', startDate: '', endDate: '', notes: '' });

  const { data: contracts = [], isLoading } = useQuery<Contract[]>({
    queryKey: ['contracts', statusFilter],
    queryFn: async () => {
      const res = await api.get('/contracts', { params: statusFilter !== 'All' ? { status: statusFilter } : {} });
      return res.data;
    },
  });

  const createMut = useMutation({
    mutationFn: (data: any) => api.post('/contracts', data),
    onSuccess: () => { toast.success('Contract created'); qc.invalidateQueries({ queryKey: ['contracts'] }); resetForm(); },
    onError: () => toast.error('Failed to create contract'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => api.patch(`/contracts/${id}/status`, { status }),
    onSuccess: () => { toast.success('Status updated'); qc.invalidateQueries({ queryKey: ['contracts'] }); },
    onError: () => toast.error('Failed to update status'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.delete(`/contracts/${id}`),
    onSuccess: () => { toast.success('Contract deleted'); qc.invalidateQueries({ queryKey: ['contracts'] }); },
    onError: () => toast.error('Cannot delete — only Draft contracts can be deleted'),
  });

  function resetForm() {
    setShowForm(false);
    setForm({ leadId: '', quotationId: '', title: '', value: '', currency: 'USD', startDate: '', endDate: '', notes: '' });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.leadId || !form.title) { toast.error('Lead ID and Title are required'); return; }
    createMut.mutate({
      leadId: +form.leadId,
      quotationId: form.quotationId ? +form.quotationId : undefined,
      title: form.title,
      value: form.value ? +form.value : undefined,
      currency: form.currency,
      startDate: form.startDate || undefined,
      endDate: form.endDate || undefined,
      notes: form.notes || undefined,
    });
  }

  const statuses = ['All', 'Draft', 'Sent', 'Signed', 'Cancelled'];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FileSignature className="w-5 h-5 text-primary" />
          <div>
            <h1 className="text-lg font-semibold text-foreground">Contracts</h1>
            <p className="text-xs text-muted-foreground">{contracts.length} contracts</p>
          </div>
        </div>
        {!showForm && (
          <button onClick={() => setShowForm(true)} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium">
            <Plus className="w-4 h-4" /> New Contract
          </button>
        )}
      </div>

      {/* Filter */}
      <div className="flex gap-2">
        {statuses.map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className={cn('px-3 py-1 rounded-full text-xs font-medium border transition-colors',
              statusFilter === s ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:text-foreground'
            )}>
            {s}
          </button>
        ))}
      </div>

      {/* Create Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="bg-card border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">New Contract</h2>
            <button type="button" onClick={resetForm}><X className="w-4 h-4 text-muted-foreground" /></button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Lead ID *</label>
              <input value={form.leadId} onChange={(e) => setForm({ ...form, leadId: e.target.value })}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" placeholder="e.g. 42" type="number" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Quotation ID (optional)</label>
              <input value={form.quotationId} onChange={(e) => setForm({ ...form, quotationId: e.target.value })}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" placeholder="Link a quotation" type="number" />
            </div>
            <div className="col-span-2 space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Contract Title *</label>
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" placeholder="e.g. Website Development Agreement" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Contract Value</label>
              <input value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" placeholder="0.00" type="number" step="0.01" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Currency</label>
              <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm">
                {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Start Date</label>
              <input value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" type="date" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">End Date</label>
              <input value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" type="date" />
            </div>
            <div className="col-span-2 space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Notes</label>
              <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm resize-none" rows={3} />
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={createMut.isPending}
              className="px-4 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
              {createMut.isPending ? 'Creating…' : 'Create Contract'}
            </button>
            <button type="button" onClick={resetForm} className="px-4 py-1.5 rounded-lg border border-border text-sm">Cancel</button>
          </div>
        </form>
      )}

      {/* Table */}
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : contracts.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm">No contracts found</div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-xs text-muted-foreground uppercase tracking-wide">
                <th className="px-4 py-3 text-left">Contract #</th>
                <th className="px-4 py-3 text-left">Title</th>
                <th className="px-4 py-3 text-left">Lead</th>
                <th className="px-4 py-3 text-left">Value</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Created By</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {contracts.map((c) => (
                <tr key={c.id} className="hover:bg-muted/20">
                  <td className="px-4 py-3 font-mono text-xs text-primary">{c.contractNumber}</td>
                  <td className="px-4 py-3 font-medium text-foreground max-w-[180px] truncate">{c.title}</td>
                  <td className="px-4 py-3">
                    <Link href={`/leads/${c.lead.id}`} className="text-muted-foreground hover:text-primary text-xs truncate block max-w-[140px]">
                      {c.lead.companyName ?? c.lead.clientName ?? c.lead.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {c.value ? `${c.currency} ${Number(c.value).toLocaleString()}` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full', STATUS_STYLES[c.status] ?? 'bg-muted text-muted-foreground')}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">{c.createdBy.fullName}</td>
                  <td className="px-4 py-3 text-muted-foreground text-xs whitespace-nowrap">
                    {new Date(c.createdOn).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      {canChangeStatus && c.status === 'Draft' && (
                        <button onClick={() => statusMut.mutate({ id: c.id, status: 'Sent' })}
                          className="text-blue-400 hover:text-blue-300" title="Mark Sent">
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canChangeStatus && c.status === 'Sent' && (
                        <>
                          <button onClick={() => statusMut.mutate({ id: c.id, status: 'Signed' })}
                            className="text-emerald-400 hover:text-emerald-300" title="Mark Signed">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => statusMut.mutate({ id: c.id, status: 'Cancelled' })}
                            className="text-red-400 hover:text-red-300" title="Cancel">
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {!isAgent && c.status === 'Draft' && (
                        <button onClick={() => confirmToast({
                            title: 'Delete this contract?',
                            description: 'This cannot be undone.',
                            confirmLabel: 'Delete',
                            destructive: true,
                            onConfirm: () => deleteMut.mutate(c.id),
                          })}
                          className="text-muted-foreground hover:text-red-400">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
