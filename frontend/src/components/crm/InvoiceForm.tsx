'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  X,
  Plus,
  Trash2,
  Receipt,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Lead {
  id: number;
  title: string;
  clientName: string | null;
  companyName: string | null;
  clientEmail: string | null;
}

interface Service {
  id: number;
  name: string;
}

interface LineItem {
  description: string;
  serviceId: string;
  quantity: string;
  unitPrice: string;
  displayOrder: number;
}

interface ExistingInvoice {
  id: number;
  invoiceNumber?: string;
  dueDate: string | null;
  currency: string;
  taxPercent: string | null;
  discount: string;
  notes: string | null;
  termsConditions: string | null;
  lead: { id: number; title: string };
  items: {
    id: number;
    description: string;
    serviceId?: number | null;
    quantity: string;
    unitPrice: string;
    amount: string;
    displayOrder: number;
    service?: { id: number; name: string } | null;
  }[];
}

interface Props {
  initial?: ExistingInvoice;
  defaultLeadId?: number;
  onClose: () => void;
  onSaved: () => void;
}

const CURRENCIES = ['USD', 'PKR', 'EUR', 'GBP', 'AED'];

function emptyItem(order: number): LineItem {
  return { description: '', serviceId: '', quantity: '1', unitPrice: '', displayOrder: order };
}

// ─── Component ────────────────────────────────────────────────────────────────

export function InvoiceForm({ initial, defaultLeadId, onClose, onSaved }: Props) {
  const isEdit = !!initial;

  const [leadId, setLeadId] = useState<string>(
    initial ? String(initial.lead.id) : defaultLeadId ? String(defaultLeadId) : '',
  );
  const [dueDate, setDueDate] = useState(initial?.dueDate?.slice(0, 10) ?? '');
  const [quotationId, setQuotationId] = useState('');
  const [currency, setCurrency] = useState(initial?.currency ?? 'USD');
  const [taxPercent, setTaxPercent] = useState(initial?.taxPercent ?? '0');
  const [discount, setDiscount] = useState(initial?.discount ?? '0');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [termsConditions, setTermsConditions] = useState(initial?.termsConditions ?? '');
  const [items, setItems] = useState<LineItem[]>(
    initial?.items.length
      ? initial.items.map((it) => ({
          description: it.description,
          serviceId: it.service ? String(it.service.id) : '',
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          displayOrder: it.displayOrder,
        }))
      : [emptyItem(0)],
  );

  const { data: leads = [] } = useQuery<Lead[]>({
    queryKey: ['leads-for-invoice'],
    queryFn: async () => { const res = await api.get('/leads'); return res.data; },
    enabled: !isEdit && !defaultLeadId,
  });

  const { data: services = [] } = useQuery<Service[]>({
    queryKey: ['services-for-invoice'],
    queryFn: async () => { const res = await api.get('/config/services'); return res.data; },
  });

  type Quotation = { id: number; quotationNumber: string; totalAmount: string; currency: string; status: string; items: { description: string; quantity: string; unitPrice: string; amount: string }[] };
  const [expandedQuotationId, setExpandedQuotationId] = useState<number | null>(null);
  const { data: leadQuotations = [] } = useQuery<Quotation[]>({
    queryKey: ['lead-quotations-invoice', leadId],
    queryFn: async () => { const res = await api.get(`/quotations/lead/${leadId}`); return res.data; },
    enabled: !!leadId && !isEdit,
  });

  // ── Computed totals ─────────────────────────────────────────────────────────
  const subTotal = useMemo(() => {
    return items.reduce((acc, it) => {
      const q = parseFloat(it.quantity) || 0;
      const u = parseFloat(it.unitPrice) || 0;
      return acc + q * u;
    }, 0);
  }, [items]);

  const taxAmt = useMemo(() => subTotal * ((parseFloat(taxPercent) || 0) / 100), [subTotal, taxPercent]);
  const totalAmt = useMemo(() => subTotal + taxAmt - (parseFloat(discount) || 0), [subTotal, taxAmt, discount]);

  // ── Mutations ───────────────────────────────────────────────────────────────
  const mutation = useMutation({
    mutationFn: async (body: object) => {
      const res = isEdit
        ? await api.patch(`/invoices/${initial!.id}`, body)
        : await api.post('/invoices', body);
      return res.data;
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Invoice updated' : 'Invoice created');
      onSaved();
    },
    onError: (err: any) => {
      toast.error(err?.message ?? 'Failed to save invoice');
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!leadId && !isEdit) {
      toast.error('Please select a lead');
      return;
    }

    const validItems = items.filter((it) => it.description.trim() && parseFloat(it.unitPrice) >= 0);
    if (!validItems.length) {
      toast.error('Add at least one line item');
      return;
    }

    const body: Record<string, any> = {
      dueDate: dueDate || undefined,
      currency,
      taxPercent: parseFloat(taxPercent) || 0,
      discount: parseFloat(discount) || 0,
      notes: notes || undefined,
      termsConditions: termsConditions || undefined,
      items: validItems.map((it, idx) => ({
        description: it.description.trim(),
        serviceId: it.serviceId ? parseInt(it.serviceId) : undefined,
        quantity: parseFloat(it.quantity) || 1,
        unitPrice: parseFloat(it.unitPrice) || 0,
        displayOrder: idx,
      })),
    };

    if (!isEdit) {
      body.leadId = parseInt(leadId);
      if (quotationId) body.quotationId = parseInt(quotationId);
    }

    mutation.mutate(body);
  }

  // ── Line item helpers ───────────────────────────────────────────────────────
  function addItem() {
    setItems((prev) => [...prev, emptyItem(prev.length)]);
  }

  function removeItem(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateItem(idx: number, field: keyof LineItem, value: string) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  }

  function applyService(idx: number, serviceId: string) {
    const svc = services.find((s) => String(s.id) === serviceId);
    setItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? { ...it, serviceId, description: svc?.name ?? it.description }
          : it,
      ),
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border/40 rounded-t-2xl sm:rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/30">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-primary" />
            <h2 className="text-base font-semibold text-foreground">
              {isEdit ? `Edit ${initial!.invoiceNumber ?? 'Invoice'}` : 'New Invoice'}
            </h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted/60 transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Form body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Lead selector (create mode only) */}
          {!isEdit && !defaultLeadId && (
            <Field label="Lead *">
              <select
                value={leadId}
                onChange={(e) => setLeadId(e.target.value)}
                required
                className={selectCls}
              >
                <option value="">Select a lead…</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </Field>
          )}

          {/* Basic fields */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Due Date">
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Currency">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className={selectCls}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Tax (%)">
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={taxPercent}
                onChange={(e) => setTaxPercent(e.target.value)}
                className={inputCls}
              />
            </Field>
          </div>

          {/* Linked Quotations (create mode only — shown when lead is selected) */}
          {!isEdit && leadId && leadQuotations.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Quotations for this Lead
              </p>
              <div className="space-y-1.5">
                {leadQuotations.map((q) => (
                  <div key={q.id} className="border border-border rounded-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setExpandedQuotationId(expandedQuotationId === q.id ? null : q.id)}
                      className={cn(
                        'w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-muted/50 transition-colors',
                        quotationId === String(q.id) && 'bg-primary/10',
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="quotationId"
                          checked={quotationId === String(q.id)}
                          onChange={() => setQuotationId(quotationId === String(q.id) ? '' : String(q.id))}
                          onClick={(e) => e.stopPropagation()}
                          className="text-primary"
                        />
                        <span className="font-medium">{q.quotationNumber}</span>
                        <span className={cn(
                          'px-1.5 py-0.5 rounded-full text-[10px] font-semibold',
                          q.status === 'Accepted' ? 'bg-emerald-100 text-emerald-700' :
                          q.status === 'Sent' ? 'bg-blue-100 text-blue-700' :
                          'bg-muted text-muted-foreground',
                        )}>{q.status}</span>
                      </div>
                      <span className="font-semibold text-foreground">{q.currency} {Number(q.totalAmount).toLocaleString()}</span>
                    </button>
                    {expandedQuotationId === q.id && (
                      <div className="px-3 py-2 border-t border-border bg-muted/20">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-muted-foreground">
                              <th className="text-left pb-1">Description</th>
                              <th className="text-right pb-1">Qty</th>
                              <th className="text-right pb-1">Unit</th>
                              <th className="text-right pb-1">Amount</th>
                            </tr>
                          </thead>
                          <tbody>
                            {q.items.map((item, i) => (
                              <tr key={i} className="border-t border-border/50">
                                <td className="py-1 pr-2">{item.description}</td>
                                <td className="py-1 text-right">{item.quantity}</td>
                                <td className="py-1 text-right">{Number(item.unitPrice).toLocaleString()}</td>
                                <td className="py-1 text-right font-medium">{Number(item.amount).toLocaleString()}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          {!isEdit && !leadId && (
            <Field label="From Quotation # (optional)">
              <input
                type="number"
                min="1"
                placeholder="Select a lead first to see its quotations"
                value={quotationId}
                onChange={(e) => setQuotationId(e.target.value)}
                className={inputCls}
                disabled
              />
            </Field>
          )}

          {/* Line items */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Line Items
              </p>
              <button
                type="button"
                onClick={addItem}
                className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add item
              </button>
            </div>

            {/* Table header */}
            <div className="grid grid-cols-[2fr_1.5fr_0.8fr_0.8fr_0.8fr_auto] gap-2 px-2 mb-1">
              {['Description', 'Service', 'Qty', 'Unit Price', 'Amount', ''].map((h) => (
                <span key={h} className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                  {h}
                </span>
              ))}
            </div>

            <div className="space-y-1.5">
              {items.map((item, idx) => {
                const amt = (parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0);
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-[2fr_1.5fr_0.8fr_0.8fr_0.8fr_auto] gap-2 items-center"
                  >
                    <input
                      placeholder="Description…"
                      value={item.description}
                      onChange={(e) => updateItem(idx, 'description', e.target.value)}
                      className={inputCls}
                      required
                    />
                    <select
                      value={item.serviceId}
                      onChange={(e) => applyService(idx, e.target.value)}
                      className={selectCls}
                    >
                      <option value="">No service</option>
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="1"
                      value={item.quantity}
                      onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                      className={inputCls}
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                      className={inputCls}
                    />
                    <span className="text-xs font-medium text-foreground text-right tabular-nums px-2">
                      {amt.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      disabled={items.length === 1}
                      className="p-1 rounded hover:bg-red-500/10 text-muted-foreground hover:text-red-400 transition-colors disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Totals summary */}
          <div className="flex flex-col items-end gap-1 py-3 border-t border-border/30 text-sm">
            <TotalLine label="Sub-total" value={`${currency} ${subTotal.toFixed(2)}`} />
            <TotalLine label={`Tax (${taxPercent}%)`} value={`${currency} ${taxAmt.toFixed(2)}`} />
            <Field label="Discount">
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className={cn(inputCls, 'w-32 text-right')}
              />
            </Field>
            <div className="flex items-center gap-6 pt-2 border-t border-border/30 mt-1">
              <span className="text-xs font-bold text-foreground uppercase tracking-wider">Total</span>
              <span className="text-base font-bold text-primary">{currency} {totalAmt.toFixed(2)}</span>
            </div>
          </div>

          {/* Notes & Terms */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Notes">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="Internal or client-facing notes…"
                className={cn(inputCls, 'resize-none')}
              />
            </Field>
            <Field label="Terms & Conditions">
              <textarea
                value={termsConditions}
                onChange={(e) => setTermsConditions(e.target.value)}
                rows={3}
                placeholder="Payment terms, delivery, etc…"
                className={cn(inputCls, 'resize-none')}
              />
            </Field>
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border/30">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm text-muted-foreground hover:bg-muted/60 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit as any}
            disabled={mutation.isPending}
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Invoice'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Shared UI ─────────────────────────────────────────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

function TotalLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-6">
      <span className="text-xs text-muted-foreground w-20 text-right">{label}</span>
      <span className="text-xs text-foreground w-28 text-right tabular-nums">{value}</span>
    </div>
  );
}

const inputCls =
  'w-full px-3 py-1.5 text-sm bg-muted/50 border border-border/40 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground placeholder:text-muted-foreground/50';

const selectCls =
  'w-full px-3 py-1.5 text-sm bg-muted/50 border border-border/40 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground';
