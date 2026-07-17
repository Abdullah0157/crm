'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { confirmToast } from '@/lib/confirm';
import {
  Receipt,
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
  FileText,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { InvoiceForm } from '@/components/crm/InvoiceForm';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Invoice {
  id: number;
  invoiceNumber: string;
  status: string;
  currency: string;
  subTotal: string;
  taxPercent: string | null;
  taxAmount: string;
  discount: string;
  totalAmount: string;
  notes: string | null;
  termsConditions: string | null;
  dueDate: string | null;
  createdOn: string;
  sentOn: string | null;
  paidOn: string | null;
  lead: {
    id: number;
    title: string;
    clientName: string | null;
    companyName: string | null;
    clientEmail: string | null;
    pipelineStage: { name: string; bgColor: string } | null;
  };
  createdBy: { id: number; fullName: string };
  items: {
    id: number;
    description: string;
    quantity: string;
    unitPrice: string;
    amount: string;
    displayOrder: number;
    service: { id: number; name: string } | null;
  }[];
}

// ─── Status helpers ───────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; className: string; icon: React.ElementType }> = {
  Draft:     { label: 'Draft',     className: 'bg-zinc-500/15 text-zinc-400',      icon: FileText },
  Sent:      { label: 'Sent',      className: 'bg-blue-500/15 text-blue-400',       icon: Send },
  Paid:      { label: 'Paid',      className: 'bg-emerald-500/15 text-emerald-400', icon: CheckCircle2 },
  Overdue:   { label: 'Overdue',   className: 'bg-red-500/15 text-red-400',         icon: AlertCircle },
  Cancelled: { label: 'Cancelled', className: 'bg-zinc-500/10 text-zinc-500',       icon: XCircle },
};

const STATUSES = ['All', 'Draft', 'Sent', 'Paid', 'Overdue', 'Cancelled'];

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

export default function InvoicesPage() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const canManage = user?.role === 'SuperAdmin' || user?.role === 'Manager';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [editInvoice, setEditInvoice] = useState<Invoice | null>(null);
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);

  const params = new URLSearchParams();
  if (statusFilter !== 'All') params.set('status', statusFilter);
  if (search) params.set('search', search);

  const { data: invoices = [], isLoading } = useQuery<Invoice[]>({
    queryKey: ['invoices', statusFilter, search],
    queryFn: async () => {
      const res = await api.get(`/invoices?${params.toString()}`);
      return res.data;
    },
  });

  const sendMutation = useMutation({
    mutationFn: async (id: number) => { const res = await api.post(`/invoices/${id}/send`, {}); return res.data; },
    onSuccess: () => {
      toast.success('Invoice sent via email');
      qc.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: () => toast.error('Failed to send invoice'),
  });

  const markPaidMutation = useMutation({
    mutationFn: async (id: number) => { const res = await api.post(`/invoices/${id}/mark-paid`, {}); return res.data; },
    onSuccess: () => {
      toast.success('Invoice marked as paid');
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
    onError: () => toast.error('Failed to mark invoice as paid'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => { const res = await api.delete(`/invoices/${id}`); return res.data; },
    onSuccess: () => {
      toast.success('Invoice deleted');
      qc.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: () => toast.error('Failed to delete invoice'),
  });

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="border-b border-border/40 px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Receipt className="w-5 h-5 text-primary" />
            <h1 className="text-xl font-semibold text-foreground">Invoices</h1>
            {invoices.length > 0 && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                {invoices.length}
              </span>
            )}
          </div>

          <button
            onClick={() => { setEditInvoice(null); setShowForm(true); }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Invoice
          </button>
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoices…"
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
            Loading invoices…
          </div>
        ) : invoices.length === 0 ? (
          <EmptyState onNew={() => setShowForm(true)} />
        ) : (
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted/40 border-b border-border/30">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Invoice #</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Lead</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Client</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Currency</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Due Date</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Created by</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/20">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-foreground font-medium">
                    {inv.invoiceNumber}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {inv.lead.pipelineStage && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: inv.lead.pipelineStage.bgColor }}
                        />
                      )}
                      <Link
                        href={`/leads/${inv.lead.id}`}
                        className="text-xs font-medium text-foreground hover:text-primary transition-colors truncate max-w-[160px]"
                      >
                        {inv.lead.title}
                      </Link>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {inv.lead.clientName ?? inv.lead.companyName ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-right text-xs font-semibold text-foreground tabular-nums">
                    {formatCurrency(inv.totalAmount, inv.currency)}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {inv.currency}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {formatDate(inv.dueDate)}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {inv.createdBy.fullName}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      {/* View */}
                      <ActionBtn
                        icon={Eye}
                        label="View"
                        onClick={() => setViewInvoice(inv)}
                      />
                      {/* Edit (Draft only) */}
                      {inv.status === 'Draft' && (
                        <ActionBtn
                          icon={FileText}
                          label="Edit"
                          onClick={() => { setEditInvoice(inv); setShowForm(true); }}
                        />
                      )}
                      {/* Send (Draft only) */}
                      {inv.status === 'Draft' && (
                        <ActionBtn
                          icon={Send}
                          label="Send"
                          onClick={() => sendMutation.mutate(inv.id)}
                          loading={sendMutation.isPending && sendMutation.variables === inv.id}
                        />
                      )}
                      {/* Mark Paid (SA+Manager, Sent only) */}
                      {canManage && inv.status === 'Sent' && (
                        <ActionBtn
                          icon={CheckCircle2}
                          label="Mark Paid"
                          className="text-emerald-400 hover:bg-emerald-500/10"
                          onClick={() => markPaidMutation.mutate(inv.id)}
                          loading={markPaidMutation.isPending && markPaidMutation.variables === inv.id}
                        />
                      )}
                      {/* Delete (SA+Manager, Draft only) */}
                      {canManage && inv.status === 'Draft' && (
                        <ActionBtn
                          icon={Trash2}
                          label="Delete"
                          className="text-red-400 hover:bg-red-500/10"
                          onClick={() => confirmToast({
                            title: 'Delete this invoice?',
                            description: 'This cannot be undone.',
                            confirmLabel: 'Delete',
                            destructive: true,
                            onConfirm: () => deleteMutation.mutate(inv.id),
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

      {/* Invoice Form */}
      {showForm && (
        <InvoiceForm
          initial={editInvoice ?? undefined}
          onClose={() => { setShowForm(false); setEditInvoice(null); }}
          onSaved={() => {
            setShowForm(false);
            setEditInvoice(null);
            qc.invalidateQueries({ queryKey: ['invoices'] });
            qc.invalidateQueries({ queryKey: ['dashboard-stats'] });
          }}
        />
      )}

      {/* View Modal */}
      {viewInvoice && (
        <InvoiceViewModal invoice={viewInvoice} onClose={() => setViewInvoice(null)} />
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

function InvoiceViewModal({ invoice: inv, onClose }: { invoice: Invoice; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border/40 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/30">
          <div>
            <h2 className="text-base font-semibold text-foreground">{inv.invoiceNumber}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {inv.lead.title} · <StatusBadge status={inv.status} />
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted/60 transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Info grid */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Client</p>
              <p className="text-foreground font-medium">{inv.lead.clientName ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Company</p>
              <p className="text-foreground font-medium">{inv.lead.companyName ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Due Date</p>
              <p className="text-foreground">{formatDate(inv.dueDate)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Currency</p>
              <p className="text-foreground">{inv.currency}</p>
            </div>
            {inv.sentOn && (
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Sent On</p>
                <p className="text-foreground">{formatDate(inv.sentOn)}</p>
              </div>
            )}
            {inv.paidOn && (
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Paid On</p>
                <p className="text-emerald-400 font-medium">{formatDate(inv.paidOn)}</p>
              </div>
            )}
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
                {inv.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2 text-xs text-foreground">{item.description}</td>
                    <td className="px-3 py-2 text-right text-xs text-muted-foreground">{item.quantity}</td>
                    <td className="px-3 py-2 text-right text-xs text-muted-foreground">
                      {formatCurrency(item.unitPrice, inv.currency)}
                    </td>
                    <td className="px-3 py-2 text-right text-xs font-medium text-foreground">
                      {formatCurrency(item.amount, inv.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex flex-col items-end gap-1 text-sm">
            <TotalRow label="Sub-total" value={formatCurrency(inv.subTotal, inv.currency)} />
            <TotalRow label="Tax" value={formatCurrency(inv.taxAmount, inv.currency)} />
            {parseFloat(inv.discount) > 0 && (
              <TotalRow label="Discount" value={`-${formatCurrency(inv.discount, inv.currency)}`} />
            )}
            <div className="flex items-center gap-6 pt-2 border-t border-border/30">
              <span className="text-xs font-semibold text-foreground uppercase tracking-wider">Total</span>
              <span className="text-base font-bold text-primary">{formatCurrency(inv.totalAmount, inv.currency)}</span>
            </div>
          </div>

          {/* Notes */}
          {inv.notes && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Notes</p>
              <p className="text-xs text-muted-foreground">{inv.notes}</p>
            </div>
          )}

          {/* Terms */}
          {inv.termsConditions && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Terms & Conditions</p>
              <p className="text-xs text-muted-foreground">{inv.termsConditions}</p>
            </div>
          )}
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

function EmptyState({ onNew }: { onNew: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-60 gap-3 text-center">
      <Receipt className="w-10 h-10 text-muted-foreground/30" />
      <p className="text-sm font-medium text-muted-foreground">No invoices yet</p>
      <p className="text-xs text-muted-foreground/60">Create your first invoice for a lead</p>
      <button
        onClick={onNew}
        className="mt-1 flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
      >
        <Plus className="w-3.5 h-3.5" />
        New Invoice
      </button>
    </div>
  );
}
