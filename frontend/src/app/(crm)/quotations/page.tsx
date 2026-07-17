'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { confirmToast } from '@/lib/confirm';
import {
  FileText,
  Plus,
  Search,
  X,
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Trash2,
  Eye,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { QuotationForm } from '@/components/crm/QuotationForm';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Quotation {
  id: number;
  quotationNumber: string;
  status: string;
  currency: string;
  subTotal: string;
  taxPercent: string | null;
  taxAmount: string;
  discount: string;
  totalAmount: string;
  notes: string | null;
  termsConditions: string | null;
  validUntil: string | null;
  createdOn: string;
  sentOn: string | null;
  lead: {
    id: number;
    title: string;
    clientName: string | null;
    companyName: string | null;
    clientEmail: string | null;
    pipelineStage: { name: string; bgColor: string } | null;
  };
  createdBy: { id: number; fullName: string };
  items: QuotationItem[];
}

interface QuotationItem {
  id: number;
  description: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  displayOrder: number;
  service: { id: number; name: string } | null;
}

// ─── Status helpers ───────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; className: string; icon: React.ElementType }> = {
  Draft:    { label: 'Draft',    className: 'bg-zinc-500/15 text-zinc-400',    icon: FileText },
  Sent:     { label: 'Sent',     className: 'bg-blue-500/15 text-blue-400',     icon: Send },
  Accepted: { label: 'Accepted', className: 'bg-emerald-500/15 text-emerald-400', icon: CheckCircle2 },
  Rejected: { label: 'Rejected', className: 'bg-red-500/15 text-red-400',      icon: XCircle },
  Expired:  { label: 'Expired',  className: 'bg-amber-500/15 text-amber-400',  icon: AlertCircle },
  Cancelled:{ label: 'Cancelled',className: 'bg-zinc-500/10 text-zinc-500',    icon: XCircle },
};

const STATUSES = ['All', 'Draft', 'Sent', 'Accepted', 'Rejected', 'Expired', 'Cancelled'];

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, className: 'bg-zinc-500/10 text-zinc-400', icon: Clock };
  const Icon = cfg.icon;
  return (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium', cfg.className)}>
      <Icon className="w-3 h-3" />
      {cfg.label}
    </span>
  );
}

function formatCurrency(amount: string, currency: string): string {
  const n = parseFloat(amount);
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(n);
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function QuotationsPage() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const canManage = user?.role === 'SuperAdmin' || user?.role === 'Manager';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [editQuotation, setEditQuotation] = useState<Quotation | null>(null);
  const [viewQuotation, setViewQuotation] = useState<Quotation | null>(null);

  const params = new URLSearchParams();
  if (statusFilter !== 'All') params.set('status', statusFilter);
  if (search) params.set('search', search);

  const { data: quotations = [], isLoading } = useQuery<Quotation[]>({
    queryKey: ['quotations', statusFilter, search],
    queryFn: async () => {
      const res = await api.get(`/quotations?${params.toString()}`);
      return res.data;
    },
  });

  const sendMutation = useMutation({
    mutationFn: async (id: number) => { const res = await api.post(`/quotations/${id}/send`, {}); return res.data; },
    onSuccess: () => {
      toast.success('Quotation sent via email');
      qc.invalidateQueries({ queryKey: ['quotations'] });
    },
    onError: () => toast.error('Failed to send quotation'),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await api.patch(`/quotations/${id}/status`, { status });
      return res.data;
    },
    onSuccess: (_, { status }) => {
      toast.success(`Quotation marked as ${status}`);
      qc.invalidateQueries({ queryKey: ['quotations'] });
    },
    onError: () => toast.error('Failed to update status'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => { const res = await api.delete(`/quotations/${id}`); return res.data; },
    onSuccess: () => {
      toast.success('Quotation deleted');
      qc.invalidateQueries({ queryKey: ['quotations'] });
    },
    onError: () => toast.error('Failed to delete quotation'),
  });

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="border-b border-border/40 px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5 text-primary" />
            <h1 className="text-xl font-semibold text-foreground">Quotations</h1>
            {quotations.length > 0 && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                {quotations.length}
              </span>
            )}
          </div>

          <button
            onClick={() => { setEditQuotation(null); setShowForm(true); }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Quotation
          </button>
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search quotations…"
              className="w-full pl-8 pr-3 py-1.5 text-sm bg-muted/50 border border-border/40 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary/40"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2">
                <X className="w-3 h-3 text-muted-foreground" />
              </button>
            )}
          </div>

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
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
            Loading quotations…
          </div>
        ) : quotations.length === 0 ? (
          <EmptyState canCreate onNew={() => setShowForm(true)} />
        ) : (
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted/40 border-b border-border/30">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Quotation #</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Lead</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Client</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Valid Until</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Created by</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/20">
              {quotations.map((q) => (
                <tr key={q.id} className="hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-foreground font-medium">
                    {q.quotationNumber}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {q.lead.pipelineStage && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: q.lead.pipelineStage.bgColor }}
                        />
                      )}
                      <Link
                        href={`/leads/${q.lead.id}`}
                        className="text-xs font-medium text-foreground hover:text-primary transition-colors truncate max-w-[160px]"
                      >
                        {q.lead.title}
                      </Link>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {q.lead.clientName ?? q.lead.companyName ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-right text-xs font-semibold text-foreground tabular-nums">
                    {formatCurrency(q.totalAmount, q.currency)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={q.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {formatDate(q.validUntil)}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {q.createdBy.fullName}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      {/* View */}
                      <ActionBtn
                        icon={Eye}
                        label="View"
                        onClick={() => setViewQuotation(q)}
                      />
                      {/* Edit (Draft only) */}
                      {q.status === 'Draft' && (
                        <ActionBtn
                          icon={FileText}
                          label="Edit"
                          onClick={() => { setEditQuotation(q); setShowForm(true); }}
                        />
                      )}
                      {/* Send (Draft only) */}
                      {q.status === 'Draft' && q.lead.clientEmail && (
                        <ActionBtn
                          icon={Send}
                          label="Send"
                          onClick={() => sendMutation.mutate(q.id)}
                          loading={sendMutation.isPending && sendMutation.variables === q.id}
                        />
                      )}
                      {/* Mark Accepted/Rejected (SA+Manager, Sent only) */}
                      {canManage && q.status === 'Sent' && (
                        <>
                          <ActionBtn
                            icon={CheckCircle2}
                            label="Accept"
                            className="text-emerald-400 hover:bg-emerald-500/10"
                            onClick={() => statusMutation.mutate({ id: q.id, status: 'Accepted' })}
                          />
                          <ActionBtn
                            icon={XCircle}
                            label="Reject"
                            className="text-red-400 hover:bg-red-500/10"
                            onClick={() => statusMutation.mutate({ id: q.id, status: 'Rejected' })}
                          />
                        </>
                      )}
                      {/* Delete (SA+Manager, Draft only) */}
                      {canManage && q.status === 'Draft' && (
                        <ActionBtn
                          icon={Trash2}
                          label="Delete"
                          className="text-red-400 hover:bg-red-500/10"
                          onClick={() => confirmToast({
                            title: 'Delete this quotation?',
                            description: 'This cannot be undone.',
                            confirmLabel: 'Delete',
                            destructive: true,
                            onConfirm: () => deleteMutation.mutate(q.id),
                          })}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Quotation Form Drawer */}
      {showForm && (
        <QuotationForm
          initial={editQuotation ?? undefined}
          onClose={() => { setShowForm(false); setEditQuotation(null); }}
          onSaved={() => {
            setShowForm(false);
            setEditQuotation(null);
            qc.invalidateQueries({ queryKey: ['quotations'] });
          }}
        />
      )}

      {/* View Modal */}
      {viewQuotation && (
        <QuotationViewModal quotation={viewQuotation} onClose={() => setViewQuotation(null)} />
      )}
    </div>
  );
}

// ─── Action Button ─────────────────────────────────────────────────────────────

function ActionBtn({
  icon: Icon,
  label,
  onClick,
  loading,
  className,
}: {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  loading?: boolean;
  className?: string;
}) {
  return (
    <button
      title={label}
      onClick={onClick}
      disabled={loading}
      className={cn(
        'p-1.5 rounded-md text-muted-foreground hover:bg-muted/60 transition-colors disabled:opacity-40',
        className,
      )}
    >
      <Icon className="w-3.5 h-3.5" />
    </button>
  );
}

// ─── View Modal ────────────────────────────────────────────────────────────────

function QuotationViewModal({ quotation: q, onClose }: { quotation: Quotation; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border/40 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/30">
          <div>
            <h2 className="text-base font-semibold text-foreground">{q.quotationNumber}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {q.lead.title} · <StatusBadge status={q.status} />
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted/60 transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Client info */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Client</p>
              <p className="text-foreground font-medium">{q.lead.clientName ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Company</p>
              <p className="text-foreground font-medium">{q.lead.companyName ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Valid Until</p>
              <p className="text-foreground">{formatDate(q.validUntil)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Currency</p>
              <p className="text-foreground">{q.currency}</p>
            </div>
          </div>

          {/* Items table */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Line Items</p>
            <table className="w-full text-sm border border-border/30 rounded-lg overflow-hidden">
              <thead className="bg-muted/40">
                <tr>
                  <th className="px-3 py-2 text-left text-xs text-muted-foreground">Description</th>
                  <th className="px-3 py-2 text-right text-xs text-muted-foreground">Qty</th>
                  <th className="px-3 py-2 text-right text-xs text-muted-foreground">Unit Price</th>
                  <th className="px-3 py-2 text-right text-xs text-muted-foreground">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20">
                {q.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2 text-xs text-foreground">{item.description}</td>
                    <td className="px-3 py-2 text-right text-xs text-muted-foreground">{item.quantity}</td>
                    <td className="px-3 py-2 text-right text-xs text-muted-foreground">
                      {formatCurrency(item.unitPrice, q.currency)}
                    </td>
                    <td className="px-3 py-2 text-right text-xs font-medium text-foreground">
                      {formatCurrency(item.amount, q.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex flex-col items-end gap-1 text-sm">
            <TotalRow label="Sub-total" value={formatCurrency(q.subTotal, q.currency)} />
            <TotalRow label="Tax" value={formatCurrency(q.taxAmount, q.currency)} />
            {parseFloat(q.discount) > 0 && (
              <TotalRow label="Discount" value={`-${formatCurrency(q.discount, q.currency)}`} />
            )}
            <div className="flex items-center gap-6 pt-2 border-t border-border/30">
              <span className="text-xs font-semibold text-foreground uppercase tracking-wider">Total</span>
              <span className="text-base font-bold text-primary">{formatCurrency(q.totalAmount, q.currency)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-6">
      <span className="text-xs text-muted-foreground w-16 text-right">{label}</span>
      <span className="text-xs text-foreground w-24 text-right">{value}</span>
    </div>
  );
}

// ─── Empty State ───────────────────────────────────────────────────────────────

function EmptyState({ canCreate, onNew }: { canCreate: boolean; onNew: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-60 gap-3 text-center">
      <FileText className="w-10 h-10 text-muted-foreground/30" />
      <p className="text-sm font-medium text-muted-foreground">No quotations yet</p>
      <p className="text-xs text-muted-foreground/60">Create your first quotation for a lead</p>
      {canCreate && (
        <button
          onClick={onNew}
          className="mt-1 flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          New Quotation
        </button>
      )}
    </div>
  );
}
