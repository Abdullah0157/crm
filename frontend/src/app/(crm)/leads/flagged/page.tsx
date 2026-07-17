'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import {
  Flag,
  ChevronRight,
  AlertTriangle,
  User,
  Building2,
  Search,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface FlaggedLead {
  id: number;
  title: string;
  companyName: string | null;
  clientName: string | null;
  badRemarks: string | null;
  badRemarkImg: string | null;
  createdOn: string;
  agent: { id: number; fullName: string; workCode: string | null } | null;
  team: { id: number; name: string } | null;
  department: { id: number; name: string } | null;
  pipelineStage: { id: number; name: string; bgColor: string } | null;
  source: { id: number; name: string; platform: string } | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function FlaggedLeadsPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');

  const { data: leads = [], isLoading } = useQuery<FlaggedLead[]>({
    queryKey: ['leads', 'flagged'],
    queryFn: async () => {
      const { data } = await api.get('/leads', { params: { isBad: true } });
      return data;
    },
  });

  const filtered = leads.filter((l) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      l.title.toLowerCase().includes(q) ||
      (l.companyName ?? '').toLowerCase().includes(q) ||
      (l.clientName ?? '').toLowerCase().includes(q) ||
      (l.agent?.fullName ?? '').toLowerCase().includes(q) ||
      (l.department?.name ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-destructive/10 flex items-center justify-center">
            <Flag className="w-4 h-4 text-destructive" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-foreground">Flagged Leads</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isLoading ? 'Loading…' : `${leads.length} lead${leads.length !== 1 ? 's' : ''} flagged as bad quality`}
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search flagged leads…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 text-xs rounded-lg border border-border bg-background pl-8 pr-3 text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring/40"
          />
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-6">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3 text-center">
            <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 text-muted-foreground" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">
                {search ? 'No results found' : 'No flagged leads'}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {search ? 'Try a different search term' : 'All leads in your departments are in good standing'}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((lead) => (
              <button
                key={lead.id}
                onClick={() => router.push(`/leads/${lead.id}`)}
                className="w-full text-left border border-destructive/20 bg-destructive/5 hover:bg-destructive/10 rounded-xl p-4 transition-colors group"
              >
                <div className="flex items-start gap-4">
                  {/* Left: Flag indicator */}
                  <div className="w-8 h-8 rounded-lg bg-destructive/15 flex items-center justify-center shrink-0 mt-0.5">
                    <Flag className="w-3.5 h-3.5 text-destructive" />
                  </div>

                  {/* Center: Info */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-start gap-2 flex-wrap">
                      <p className="text-sm font-medium text-foreground leading-snug truncate">
                        {lead.title}
                      </p>
                      {lead.pipelineStage && (
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0"
                          style={{
                            backgroundColor: lead.pipelineStage.bgColor + '20',
                            color: lead.pipelineStage.bgColor,
                          }}
                        >
                          {lead.pipelineStage.name}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      {lead.agent && (
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3 shrink-0" />
                          {lead.agent.fullName}
                          {lead.agent.workCode && (
                            <span className="text-muted-foreground/60">· {lead.agent.workCode}</span>
                          )}
                        </span>
                      )}
                      {lead.department && (
                        <span className="flex items-center gap-1">
                          <Building2 className="w-3 h-3 shrink-0" />
                          {lead.department.name}
                          {lead.team && <span className="text-muted-foreground/60">· {lead.team.name}</span>}
                        </span>
                      )}
                      <span className="text-muted-foreground/50">{fmtDate(lead.createdOn)}</span>
                    </div>

                    {lead.badRemarks && (
                      <div className="flex items-start gap-1.5 mt-1.5">
                        <AlertTriangle className="w-3 h-3 text-destructive shrink-0 mt-0.5" />
                        <p className="text-xs text-destructive/80 leading-relaxed line-clamp-2">
                          {lead.badRemarks}
                        </p>
                      </div>
                    )}

                    {lead.badRemarkImg && (
                      <Badge variant="secondary" className="text-[10px] mt-1">
                        Has screenshot
                      </Badge>
                    )}
                  </div>

                  {/* Right: Arrow */}
                  <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-muted-foreground shrink-0 mt-1 transition-colors" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
