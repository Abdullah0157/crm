'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Search, FileText, Receipt, FileSignature } from 'lucide-react';
import Link from 'next/link';

interface SearchResults {
  leads: Array<{ id: number; title: string; clientName: string | null; companyName: string | null; clientEmail: string | null; pipelineStage: { name: string; bgColor: string }; agent: { fullName: string } }>;
  quotations: Array<{ id: number; quotationNumber: string; status: string; totalAmount: string; currency: string; lead: { id: number; title: string } }>;
  invoices: Array<{ id: number; invoiceNumber: string; status: string; totalAmount: string; currency: string; lead: { id: number; title: string } }>;
  contracts: Array<{ id: number; contractNumber: string; title: string; status: string; lead: { id: number; title: string } }>;
}

export default function SearchPage() {
  const [q, setQ] = useState('');
  const [submitted, setSubmitted] = useState('');

  const { data, isFetching } = useQuery<SearchResults>({
    queryKey: ['search', submitted],
    queryFn: async () => {
      const res = await api.get('/search', { params: { q: submitted } });
      return res.data;
    },
    enabled: submitted.length >= 2,
  });

  const totalResults = (data?.leads.length ?? 0) + (data?.quotations.length ?? 0) +
    (data?.invoices.length ?? 0) + (data?.contracts.length ?? 0);

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Search className="w-5 h-5 text-primary" />
        <h1 className="text-lg font-semibold text-foreground">Search</h1>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); setSubmitted(q.trim()); }} className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="flex-1 bg-card border border-border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          placeholder="Search leads, quotations, invoices, contracts…"
          autoFocus
        />
        <button type="submit" className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium">
          Search
        </button>
      </form>

      {isFetching && <p className="text-sm text-muted-foreground">Searching…</p>}

      {data && submitted && (
        <p className="text-xs text-muted-foreground">
          {totalResults === 0 ? `No results for "${submitted}"` : `${totalResults} results for "${submitted}"`}
        </p>
      )}

      {data && (
        <div className="space-y-6">
          {/* Leads */}
          {data.leads.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Leads ({data.leads.length})</h2>
              <div className="bg-card border border-border rounded-xl divide-y divide-border overflow-hidden">
                {data.leads.map((lead) => (
                  <Link key={lead.id} href={`/leads/${lead.id}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-muted/20 transition-colors">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: lead.pipelineStage.bgColor }} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">{lead.title}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {lead.companyName ?? lead.clientName ?? lead.clientEmail ?? '—'} · {lead.pipelineStage.name} · {lead.agent.fullName}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Quotations */}
          {data.quotations.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" /> Quotations ({data.quotations.length})
              </h2>
              <div className="bg-card border border-border rounded-xl divide-y divide-border overflow-hidden">
                {data.quotations.map((q) => (
                  <Link key={q.id} href={`/quotations`}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/20 transition-colors">
                    <div>
                      <p className="text-sm font-mono text-primary">{q.quotationNumber}</p>
                      <p className="text-xs text-muted-foreground truncate">{q.lead.title}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-foreground">{q.currency} {Number(q.totalAmount).toLocaleString()}</p>
                      <p className={cn('text-xs', q.status === 'Accepted' ? 'text-emerald-400' : q.status === 'Rejected' ? 'text-red-400' : 'text-muted-foreground')}>
                        {q.status}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Invoices */}
          {data.invoices.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5" /> Invoices ({data.invoices.length})
              </h2>
              <div className="bg-card border border-border rounded-xl divide-y divide-border overflow-hidden">
                {data.invoices.map((inv) => (
                  <Link key={inv.id} href={`/invoices`}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/20 transition-colors">
                    <div>
                      <p className="text-sm font-mono text-primary">{inv.invoiceNumber}</p>
                      <p className="text-xs text-muted-foreground truncate">{inv.lead.title}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-foreground">{inv.currency} {Number(inv.totalAmount).toLocaleString()}</p>
                      <p className={cn('text-xs', inv.status === 'Paid' ? 'text-emerald-400' : 'text-muted-foreground')}>{inv.status}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Contracts */}
          {data.contracts.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                <FileSignature className="w-3.5 h-3.5" /> Contracts ({data.contracts.length})
              </h2>
              <div className="bg-card border border-border rounded-xl divide-y divide-border overflow-hidden">
                {data.contracts.map((c) => (
                  <Link key={c.id} href={`/contracts`}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/20 transition-colors">
                    <div>
                      <p className="text-sm font-mono text-primary">{c.contractNumber}</p>
                      <p className="text-xs text-muted-foreground truncate">{c.title} · {c.lead.title}</p>
                    </div>
                    <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full',
                      c.status === 'Signed' ? 'bg-emerald-500/15 text-emerald-400' :
                      c.status === 'Sent' ? 'bg-blue-500/15 text-blue-400' : 'bg-muted text-muted-foreground'
                    )}>
                      {c.status}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
