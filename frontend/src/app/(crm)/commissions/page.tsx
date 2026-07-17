'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';
import { confirmToast } from '@/lib/confirm';
import { cn } from '@/lib/utils';
import { Percent, Plus, X, Trash2 } from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Commission {
  id: number;
  rate: string;
  amount: string;
  currency: string;
  notes: string | null;
  createdOn: string;
  user: { id: number; fullName: string; workCode: string | null };
  setBy: { id: number; fullName: string };
  payment: { id: number; amount: string; currency: string; lead: { id: number; title: string } };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CommissionsPage() {
  const user = useAuthStore((s) => s.user);
  const isPrivileged = user?.role === 'SuperAdmin' || user?.role === 'Manager';

  const [showModal, setShowModal] = useState(false);
  const qc = useQueryClient();

  const { data: commissions = [], isLoading } = useQuery<Commission[]>({
    queryKey: ['commissions'],
    queryFn: async () => {
      const res = await api.get('/commissions');
      return res.data;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/commissions/${id}`);
    },
    onSuccess: () => {
      toast.success('Commission deleted');
      qc.invalidateQueries({ queryKey: ['commissions'] });
    },
    onError: () => toast.error('Failed to delete commission'),
  });

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="border-b border-border/40 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Percent className="w-5 h-5 text-primary" />
            <h1 className="text-xl font-semibold text-foreground">Commissions</h1>
            {commissions.length > 0 && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                {commissions.length}
              </span>
            )}
          </div>

          {isPrivileged && (
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Commission
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {isLoading ? (
          <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
            Loading commissions…
          </div>
        ) : commissions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-60 gap-3 text-center">
            <Percent className="w-10 h-10 text-muted-foreground/30" />
            <p className="text-sm font-medium text-muted-foreground">No commissions recorded</p>
            <p className="text-xs text-muted-foreground/60">Add a commission against a payment to track agent earnings</p>
          </div>
        ) : (
          <div className="rounded-xl border border-border/30 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/30 bg-muted/30">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Agent</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Payment</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Rate %</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Commission</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Currency</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Set By</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Date</th>
                  {isPrivileged && (
                    <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20">
                {commissions.map((c) => (
                  <tr key={c.id} className="bg-card hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-foreground">{c.user.fullName}</p>
                      {c.user.workCode && <p className="text-xs text-muted-foreground">{c.user.workCode}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs text-foreground line-clamp-1">{c.payment.lead.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.payment.currency} {parseFloat(c.payment.amount).toLocaleString()}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-foreground text-right tabular-nums">
                      {parseFloat(c.rate).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-sm font-semibold text-emerald-400 text-right tabular-nums">
                      {parseFloat(c.amount).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{c.currency}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{c.setBy.fullName}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{fmtDate(c.createdOn)}</td>
                    {isPrivileged && (
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => {
                            confirmToast({
                              title: 'Delete this commission?',
                              description: 'This cannot be undone.',
                              confirmLabel: 'Delete',
                              destructive: true,
                              onConfirm: () => deleteMutation.mutate(c.id),
                            });
                          }}
                          className="p-1.5 rounded-md text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* Modal */}
      {showModal && isPrivileged && (
        <AddCommissionModal onClose={() => setShowModal(false)} />
      )}
    </div>
  );
}

// ─── Add Commission Modal ─────────────────────────────────────────────────────

function AddCommissionModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    paymentId: '',
    rate: '',
    notes: '',
  });
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/commissions', {
        paymentId: Number(form.paymentId),
        rate: parseFloat(form.rate),
        ...(form.notes ? { notes: form.notes } : {}),
      });
      return res.data;
    },
    onSuccess: () => {
      toast.success('Commission added');
      qc.invalidateQueries({ queryKey: ['commissions'] });
      onClose();
    },
    onError: () => toast.error('Failed to add commission'),
  });

  function handleSubmit() {
    const errs: Record<string, boolean> = {};
    if (!form.paymentId || isNaN(Number(form.paymentId))) errs.paymentId = true;
    if (!form.rate || isNaN(parseFloat(form.rate))) errs.rate = true;
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    mutation.mutate();
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-background border border-border rounded-2xl shadow-2xl w-full max-w-sm">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h2 className="text-sm font-semibold text-foreground">Add Commission</h2>
            <button onClick={onClose} className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-5 py-4 space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Payment ID *</label>
              <input
                type="number"
                value={form.paymentId}
                onChange={(e) => setForm({ ...form, paymentId: e.target.value })}
                placeholder="e.g. 42"
                className={cn(
                  'w-full h-9 text-sm rounded-lg border bg-background px-3 text-foreground',
                  errors.paymentId ? 'border-destructive' : 'border-border',
                )}
              />
              <p className="text-[11px] text-muted-foreground">Enter the numeric payment ID</p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Commission Rate % *</label>
              <input
                type="number"
                step="0.1"
                value={form.rate}
                onChange={(e) => setForm({ ...form, rate: e.target.value })}
                placeholder="e.g. 10"
                className={cn(
                  'w-full h-9 text-sm rounded-lg border bg-background px-3 text-foreground',
                  errors.rate ? 'border-destructive' : 'border-border',
                )}
              />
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
              {mutation.isPending ? 'Saving…' : 'Add Commission'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
