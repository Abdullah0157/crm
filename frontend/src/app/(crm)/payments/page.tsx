'use client';

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/auth.store';
import {
  CreditCard,
  DollarSign,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  Search,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Payment {
  id: number;
  amount: number | string;
  currency: string;
  isPaid: boolean;
  paidOn: string | null;
  paymentDate: string | null;
  dueDate: string | null;
  memo: string | null;
  createdOn: string;
  paymentStructure: { id: number; name: string };
  paymentMethod: { id: number; name: string };
  createdBy: { id: number; fullName: string };
  lead: {
    id: number;
    title: string;
    agent: { id: number; fullName: string } | null;
    department: { id: number; name: string } | null;
    team: { id: number; name: string } | null;
  };
}

type StatusFilter = 'all' | 'paid' | 'unpaid' | 'overdue';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtMoney(amount: number | string, currency: string) {
  return `${currency} ${Number(amount).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function fmtDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function isOverdue(payment: Payment): boolean {
  if (payment.isPaid || !payment.dueDate) return false;
  return new Date(payment.dueDate) < new Date();
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PaymentsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canWrite = user?.role === 'SuperAdmin' || user?.role === 'Manager';

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [currencyFilter, setCurrencyFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const { data: payments = [], isLoading, isError: paymentsError } = useQuery<Payment[]>({
    queryKey: ['payments'],
    queryFn: async () => {
      const res = await api.get('/payments');
      return res.data;
    },
  });

  useEffect(() => {
    if (paymentsError) toast.error('Failed to load payments');
  }, [paymentsError]);

  // ── Mark Paid mutation ─────────────────────────────────────────────────────

  const markPaid = useMutation({
    mutationFn: (id: number) => api.patch(`/payments/${id}/mark-paid`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      toast.success('Payment marked as paid');
    },
    onError: () => {
      toast.error('Failed to update payment');
    },
  });

  // ── Derived ────────────────────────────────────────────────────────────────

  const currencies = useMemo(() => {
    const set = new Set(payments.map((p) => p.currency));
    return Array.from(set).sort();
  }, [payments]);

  const filtered = useMemo(() => {
    return payments.filter((p) => {
      // Status filter
      if (statusFilter === 'paid' && !p.isPaid) return false;
      if (statusFilter === 'unpaid' && p.isPaid) return false;
      if (statusFilter === 'overdue' && !isOverdue(p)) return false;

      // Currency filter
      if (currencyFilter !== 'all' && p.currency !== currencyFilter) return false;

      // Search
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchesLead = p.lead.title.toLowerCase().includes(q);
        const matchesMemo = p.memo?.toLowerCase().includes(q) ?? false;
        if (!matchesLead && !matchesMemo) return false;
      }

      return true;
    });
  }, [payments, statusFilter, currencyFilter, search]);

  // ── Summary stats (over ALL payments, not filtered) ────────────────────────

  const stats = useMemo(() => {
    const total = payments.reduce((s, p) => s + Number(p.amount), 0);
    const collected = payments
      .filter((p) => p.isPaid)
      .reduce((s, p) => s + Number(p.amount), 0);
    const outstanding = payments
      .filter((p) => !p.isPaid)
      .reduce((s, p) => s + Number(p.amount), 0);
    const overdue = payments.filter(isOverdue).length;
    return { total, collected, outstanding, overdue };
  }, [payments]);

  // ── Filtered footer totals ─────────────────────────────────────────────────

  const footerTotal = useMemo(
    () => filtered.reduce((s, p) => s + Number(p.amount), 0),
    [filtered],
  );
  const footerCollected = useMemo(
    () =>
      filtered.filter((p) => p.isPaid).reduce((s, p) => s + Number(p.amount), 0),
    [filtered],
  );

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full pb-8">

      {/* ── Header ── */}
      <div className="px-6 py-4 border-b flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center">
            <CreditCard className="w-5 h-5 text-emerald-500" strokeWidth={1.8} />
          </div>
          <h1 className="text-lg font-semibold tracking-tight">Payments</h1>
          {!isLoading && (
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
              {payments.length}
            </span>
          )}
        </div>

        {/* Header search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search lead or memo…"
            className="pl-8 pr-3 py-1.5 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary w-56"
          />
        </div>
      </div>

      {/* ── Summary cards ── */}
      <div className="px-6 pt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
        <SummaryCard
          icon={<DollarSign className="w-4 h-4 text-slate-500" />}
          iconBg="bg-slate-500/10"
          value={fmtMoney(stats.total, currencies[0] ?? 'USD')}
          label="Total Value"
        />
        <SummaryCard
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-500" />}
          iconBg="bg-emerald-500/10"
          value={fmtMoney(stats.collected, currencies[0] ?? 'USD')}
          label="Collected"
          tint="emerald"
        />
        <SummaryCard
          icon={<Clock className="w-4 h-4 text-amber-500" />}
          iconBg="bg-amber-500/10"
          value={fmtMoney(stats.outstanding, currencies[0] ?? 'USD')}
          label="Outstanding"
          tint="amber"
        />
        <SummaryCard
          icon={<AlertCircle className="w-4 h-4 text-red-500" />}
          iconBg="bg-red-500/10"
          value={String(stats.overdue)}
          label="Overdue"
          tint="red"
        />
      </div>

      {/* ── Filters row ── */}
      <div className="px-6 py-3 border-b flex items-center gap-2 flex-wrap">
        {(['all', 'paid', 'unpaid', 'overdue'] as StatusFilter[]).map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={cn(
              'px-3 py-1 rounded-full text-xs font-medium capitalize transition-colors',
              statusFilter === s
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-accent',
            )}
          >
            {s}
          </button>
        ))}

        <div className="w-px h-4 bg-border mx-1" />

        <select
          value={currencyFilter}
          onChange={(e) => setCurrencyFilter(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary text-foreground"
        >
          <option value="all">All Currencies</option>
          {currencies.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* ── Table ── */}
      <div className="mx-6 mt-4 border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/50 border-b border-border text-left">
              <th className="px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Lead
              </th>
              <th className="px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Structure
              </th>
              <th className="px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Method
              </th>
              <th className="px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Amount
              </th>
              <th className="px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Due Date
              </th>
              <th className="px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Status
              </th>
              <th className="px-4 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <>
                {[0, 1, 2].map((i) => (
                  <tr key={i} className="border-b border-border last:border-0">
                    {[1, 2, 3, 4, 5, 6, 7].map((j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 rounded bg-muted animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))}
              </>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
                      <CreditCard className="w-6 h-6 text-muted-foreground" strokeWidth={1.5} />
                    </div>
                    <p className="text-sm font-medium">No payments found</p>
                    <p className="text-xs text-muted-foreground">
                      Try adjusting your filters or search query
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filtered.map((payment) => {
                const overdue = isOverdue(payment);
                return (
                  <tr
                    key={payment.id}
                    className={cn(
                      'border-b border-border last:border-0 hover:bg-muted/30 transition-colors',
                      overdue && 'bg-red-500/[0.03]',
                    )}
                  >
                    {/* Lead */}
                    <td className="px-4 py-3 max-w-[200px]">
                      <button
                        onClick={() => router.push(`/leads/${payment.lead.id}`)}
                        className="flex items-start gap-1 group text-left"
                      >
                        <span className="font-medium text-sm truncate group-hover:text-primary transition-colors leading-snug">
                          {payment.lead.title}
                        </span>
                        <ExternalLink className="w-3 h-3 mt-0.5 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                      {payment.lead.agent && (
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {payment.lead.agent.fullName}
                        </p>
                      )}
                    </td>

                    {/* Structure */}
                    <td className="px-4 py-3">
                      <span className="text-xs text-muted-foreground">
                        {payment.paymentStructure.name}
                      </span>
                    </td>

                    {/* Method */}
                    <td className="px-4 py-3">
                      <span className="text-xs">{payment.paymentMethod.name}</span>
                    </td>

                    {/* Amount */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-sm">
                          {Number(payment.amount).toLocaleString('en-US', {
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                        <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium">
                          {payment.currency}
                        </span>
                      </div>
                    </td>

                    {/* Due Date */}
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'text-sm',
                          overdue ? 'text-red-500 font-medium' : 'text-foreground',
                        )}
                      >
                        {fmtDate(payment.dueDate)}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3">
                      {payment.isPaid ? (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600">
                            <CheckCircle2 className="w-3 h-3" />
                            Paid
                          </span>
                          {payment.paidOn && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {fmtDate(payment.paidOn)}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium',
                            overdue
                              ? 'bg-red-500/10 text-red-600'
                              : 'bg-amber-500/10 text-amber-600',
                          )}
                        >
                          {overdue ? (
                            <AlertCircle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {overdue ? 'Overdue' : 'Unpaid'}
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {canWrite && !payment.isPaid && (
                          <button
                            onClick={() => markPaid.mutate(payment.id)}
                            disabled={markPaid.isPending}
                            className="px-2.5 py-1 text-xs font-medium rounded-lg bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 transition-colors disabled:opacity-50"
                          >
                            Mark Paid
                          </button>
                        )}
                        <button
                          onClick={() => router.push(`/leads/${payment.lead.id}`)}
                          className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                          title="View lead"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ── Footer totals ── */}
      {!isLoading && payments.length > 0 && (
        <div className="px-6 mt-3 flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
          <span>
            Showing <span className="font-medium text-foreground">{filtered.length}</span> of{' '}
            <span className="font-medium text-foreground">{payments.length}</span> payments
          </span>
          <span className="text-border">·</span>
          <span>
            Total:{' '}
            <span className="font-medium text-foreground">
              {fmtMoney(footerTotal, currencies[0] ?? 'USD')}
            </span>
          </span>
          <span className="text-border">·</span>
          <span>
            Collected:{' '}
            <span className="font-medium text-emerald-600">
              {fmtMoney(footerCollected, currencies[0] ?? 'USD')}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}

// ─── Summary Card ─────────────────────────────────────────────────────────────

function SummaryCard({
  icon,
  iconBg,
  value,
  label,
  tint,
}: {
  icon: React.ReactNode;
  iconBg: string;
  value: string;
  label: string;
  tint?: 'emerald' | 'amber' | 'red';
}) {
  const valueClass = cn(
    'text-xl font-bold tracking-tight mt-1',
    tint === 'emerald' && 'text-emerald-600',
    tint === 'amber' && 'text-amber-600',
    tint === 'red' && 'text-red-600',
    !tint && 'text-foreground',
  );

  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', iconBg)}>
        {icon}
      </div>
      <p className={valueClass}>{value}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
    </div>
  );
}
