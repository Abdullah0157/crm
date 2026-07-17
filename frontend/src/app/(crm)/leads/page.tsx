'use client';

import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { CrmLead, CrmPipelineStage } from '@/types';
import NewLeadModal from '@/components/crm/NewLeadModal';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from '@dnd-kit/core';
import { useDroppable } from '@dnd-kit/core';
import { useDraggable } from '@dnd-kit/core';
import {
  GitBranch,
  LayoutGrid,
  List,
  Search,
  Plus,
  ExternalLink,
  AlertCircle,
  X,
} from 'lucide-react';

const PRIORITY_BADGE: Record<string, string> = {
  URGENT: 'bg-red-100 text-red-700',
  HIGH:   'bg-orange-100 text-orange-700',
  MEDIUM: 'bg-blue-100 text-blue-600',
  LOW:    'bg-slate-100 text-slate-500',
};
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

// ─── Data fetching ────────────────────────────────────────────────────────────

function useLeads(search: string) {
  return useQuery({
    queryKey: ['leads', search],
    queryFn: async () => {
      const params = search ? `?search=${encodeURIComponent(search)}` : '';
      const { data } = await api.get<CrmLead[]>(`/leads${params}`);
      return data;
    },
  });
}

function useStages() {
  return useQuery({
    queryKey: ['config', 'stages'],
    queryFn: async () => {
      const { data } = await api.get<CrmPipelineStage[]>('/config/stages');
      return data;
    },
  });
}

// ─── Lead Card ────────────────────────────────────────────────────────────────

function LeadCard({ lead, isDragging }: { lead: CrmLead; isDragging?: boolean }) {
  const services = lead.services?.map((s) => s.service) ?? [];

  return (
    <div
      className={cn(
        'bg-card border border-border rounded-lg p-3.5 space-y-2.5 cursor-grab active:cursor-grabbing select-none',
        'hover:border-primary/30 hover:shadow-sm transition-all duration-100',
        isDragging && 'opacity-50 border-primary shadow-lg',
      )}
    >
      {/* Title + Priority */}
      <div className="flex items-start gap-2">
        <p className="text-sm font-medium text-foreground leading-snug flex-1 line-clamp-2">
          {lead.title}
        </p>
        <div className="flex items-center gap-1 shrink-0">
          {lead.priority && (
            <span className={cn('text-[10px] font-semibold px-1.5 py-0.5 rounded-full', PRIORITY_BADGE[lead.priority])}>
              {lead.priority}
            </span>
          )}
          {lead.isBad && (
            <AlertCircle className="w-3.5 h-3.5 text-destructive" />
          )}
        </div>
      </div>

      {/* Client/Company */}
      {(lead.clientName || lead.companyName) && (
        <p className="text-xs text-muted-foreground truncate">
          {lead.clientName ?? lead.companyName}
          {lead.clientName && lead.companyName && ` · ${lead.companyName}`}
        </p>
      )}

      {/* Bid Profile */}
      {lead.bidProfile && (
        <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
          <ExternalLink className="w-3 h-3 shrink-0" />
          {lead.bidProfile.profileName} · {lead.bidProfile.platform}
        </p>
      )}

      {/* Services */}
      {services.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {services.slice(0, 2).map((s) => (
            <Badge key={s.id} variant="secondary" className="text-[10px] px-1.5 py-0">
              {s.name}
            </Badge>
          ))}
          {services.length > 2 && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
              +{services.length - 2}
            </Badge>
          )}
        </div>
      )}

      {/* Bottom row: Department + Agent */}
      <div className="flex items-center gap-1.5 pt-0.5 border-t border-border">
        {lead.department && (
          <span className="text-[10px] text-muted-foreground/70 truncate flex-1">
            {lead.department.name}
          </span>
        )}
        {lead.agent && (
          <div className="flex items-center gap-1 ml-auto shrink-0">
            <div className="w-4 h-4 rounded-full bg-primary/15 flex items-center justify-center">
              <span className="text-[9px] font-semibold text-primary">
                {lead.agent.fullName[0]}
              </span>
            </div>
            <span className="text-[11px] text-muted-foreground truncate max-w-[80px]">{lead.agent.fullName}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Draggable Card ───────────────────────────────────────────────────────────

function DraggableLeadCard({ lead }: { lead: CrmLead }) {
  const router = useRouter();
  const { attributes, listeners, setNodeRef, isDragging, transform } = useDraggable({
    id: `lead-${lead.id}`,
    data: { lead },
  });

  return (
    <div ref={setNodeRef} {...attributes} {...listeners}>
      <div
        onClick={() => {
          if (!transform || (transform.x === 0 && transform.y === 0)) {
            router.push(`/leads/${lead.id}`);
          }
        }}
      >
        <LeadCard lead={lead} isDragging={isDragging} />
      </div>
    </div>
  );
}

// ─── Kanban Column ────────────────────────────────────────────────────────────

function KanbanColumn({ stage, leads }: { stage: CrmPipelineStage; leads: CrmLead[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: `stage-${stage.id}` });

  return (
    <div className="flex flex-col w-72 shrink-0">
      {/* Column header */}
      <div className="flex items-center gap-2 mb-3 px-1">
        <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: stage.bgColor }} />
        <span className="text-xs font-semibold text-foreground truncate">{stage.name}</span>
        <span className="ml-auto text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5 font-medium">
          {leads.length}
        </span>
      </div>

      {/* Drop zone */}
      <div
        ref={setNodeRef}
        className={cn(
          'flex-1 min-h-[120px] rounded-xl p-2 space-y-2.5 transition-colors duration-100',
          isOver
            ? 'bg-primary/5 ring-1 ring-primary/20'
            : 'bg-muted/30',
        )}
      >
        {leads.map((lead) => (
          <DraggableLeadCard key={lead.id} lead={lead} />
        ))}
        {leads.length === 0 && (
          <div className="flex items-center justify-center h-20 text-xs text-muted-foreground/50">
            Drop here
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Table View ───────────────────────────────────────────────────────────────

function LeadsTable({ leads, stages }: { leads: CrmLead[]; stages: CrmPipelineStage[] }) {
  const router = useRouter();
  const stageMap = useMemo(() => Object.fromEntries(stages.map((s) => [s.id, s])), [stages]);

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/40">
            <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">Lead</th>
            <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">Source</th>
            <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">Stage</th>
            <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">Priority</th>
            <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">Agent</th>
            <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">Created</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead, i) => {
            const stage = stageMap[lead.pipelineStageId];
            return (
              <tr
                key={lead.id}
                onClick={() => router.push(`/leads/${lead.id}`)}
                className={cn(
                  'border-b border-border last:border-0 hover:bg-accent/40 transition-colors cursor-pointer',
                  i % 2 === 0 ? 'bg-background' : 'bg-muted/20',
                )}
              >
                <td className="px-4 py-3">
                  <div>
                    <p className="font-medium text-foreground text-sm line-clamp-1">{lead.title}</p>
                    {lead.companyName && (
                      <p className="text-xs text-muted-foreground mt-0.5">{lead.companyName}</p>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {lead.source?.platform ?? '—'}
                </td>
                <td className="px-4 py-3">
                  {stage && (
                    <Badge
                      className="text-[10px] font-medium text-white border-0"
                      style={{ backgroundColor: stage.bgColor + 'cc' }}
                    >
                      {stage.name}
                    </Badge>
                  )}
                </td>
                <td className="px-4 py-3 text-xs font-medium">
                  {lead.priority ? (
                    <span className={cn('text-[10px] font-semibold px-1.5 py-0.5 rounded-full', PRIORITY_BADGE[lead.priority])}>
                      {lead.priority}
                    </span>
                  ) : '—'}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {lead.agent?.fullName ?? '—'}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {new Date(lead.createdOn).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function LeadsPage() {
  const router = useRouter();
  const [view, setView] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [activeLeadId, setActiveLeadId] = useState<number | null>(null);
  const [showNewLead, setShowNewLead] = useState(false);

  const searchParams = useSearchParams();
  const [filterStageId, setFilterStageId] = useState<number | null>(() => {
    const v = searchParams.get('stageId');
    return v ? Number(v) : null;
  });

  // Sync filterStageId when URL changes
  useEffect(() => {
    const v = searchParams.get('stageId');
    setFilterStageId(v ? Number(v) : null);
  }, [searchParams]);

  const { data: leads = [], isLoading: leadsLoading, isError: leadsError } = useLeads(search);
  const { data: stages = [], isLoading: stagesLoading, isError: stagesError } = useStages();

  useEffect(() => {
    if (leadsError || stagesError) toast.error('Failed to load leads');
  }, [leadsError, stagesError]);

  const qc = useQueryClient();

  const moveStageMutation = useMutation({
    mutationFn: async ({ leadId, toStageId }: { leadId: number; toStageId: number }) => {
      const { data } = await api.patch(`/leads/${leadId}/stage`, { toStageId });
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leads'] });
      qc.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
    onError: () => {
      toast.error('Failed to move lead');
      qc.invalidateQueries({ queryKey: ['leads'] });
    },
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const leadsByStage = useMemo(() => {
    const map: Record<number, CrmLead[]> = {};
    for (const stage of stages) map[stage.id] = [];
    for (const lead of leads) {
      if (map[lead.pipelineStageId]) map[lead.pipelineStageId].push(lead);
      else map[lead.pipelineStageId] = [lead];
    }
    return map;
  }, [leads, stages]);

  const filteredLeads = useMemo(() => {
    if (!filterStageId) return leads;
    return leads.filter((l) => l.pipelineStageId === filterStageId);
  }, [leads, filterStageId]);

  const activeLead = useMemo(
    () => (activeLeadId ? leads.find((l) => l.id === activeLeadId) : null),
    [activeLeadId, leads],
  );

  function handleDragStart(event: DragStartEvent) {
    const { data } = event.active;
    setActiveLeadId((data.current as { lead?: CrmLead } | null)?.lead?.id ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveLeadId(null);
    const { active, over } = event;
    if (!over) return;

    const leadId = (active.data.current as { lead?: CrmLead } | null)?.lead?.id as number;
    const stageIdStr = String(over.id).replace('stage-', '');
    const toStageId = parseInt(stageIdStr, 10);

    const lead = leads.find((l) => l.id === leadId);
    if (!lead || lead.pipelineStageId === toStageId) return;

    moveStageMutation.mutate({ leadId, toStageId });
  }

  const isLoading = leadsLoading || stagesLoading;

  return (
    <div className="flex flex-col h-full">
      {/* Page header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <GitBranch className="w-4 h-4 text-primary" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-foreground">Pipeline</h1>
            <p className="text-xs text-muted-foreground">
              {filteredLeads.length}{filterStageId ? ` / ${leads.length}` : ''} {leads.length === 1 ? 'lead' : 'leads'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search leads..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 w-52 text-xs"
            />
          </div>

          {/* View toggle */}
          <div className="flex items-center border border-border rounded-md overflow-hidden">
            <button
              onClick={() => setView('kanban')}
              className={cn(
                'px-2.5 py-1.5 transition-colors',
                view === 'kanban' ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setView('table')}
              className={cn(
                'px-2.5 py-1.5 transition-colors border-l border-border',
                view === 'table' ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          <Button size="sm" className="h-8 text-xs gap-1.5" onClick={() => setShowNewLead(true)}>
            <Plus className="w-3.5 h-3.5" />
            New Lead
          </Button>
        </div>
      </div>

      {/* Filter banner */}
      {filterStageId && (() => {
        const stage = stages.find((s) => s.id === filterStageId);
        return (
          <div className="flex items-center gap-2 px-6 py-2 bg-primary/5 border-b border-primary/20 shrink-0">
            <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: stage?.bgColor }} />
            <span className="text-xs font-medium text-foreground">
              Showing: {stage?.name ?? 'Stage'} ({filteredLeads.length} lead{filteredLeads.length !== 1 ? 's' : ''})
            </span>
            <button
              onClick={() => { setFilterStageId(null); router.push('/leads'); }}
              className="ml-auto text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Clear filter
            </button>
          </div>
        );
      })()}

      {/* Content */}
      {isLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : view === 'kanban' ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex-1 overflow-x-auto">
            <div className="flex gap-4 p-6 min-w-max min-h-full">
              {(filterStageId ? stages.filter((s) => s.id === filterStageId) : stages).map((stage) => (
                <KanbanColumn
                  key={stage.id}
                  stage={stage}
                  leads={leadsByStage[stage.id] ?? []}
                />
              ))}
            </div>
          </div>

          <DragOverlay dropAnimation={null}>
            {activeLead && <LeadCard lead={activeLead} />}
          </DragOverlay>
        </DndContext>
      ) : (
        <div className="flex-1 overflow-y-auto p-6">
          {filteredLeads.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-60 text-center">
              <GitBranch className="w-8 h-8 text-muted-foreground/30 mb-3" strokeWidth={1.5} />
              <p className="text-sm text-muted-foreground">No leads yet</p>
            </div>
          ) : (
            <LeadsTable leads={filteredLeads} stages={stages} />
          )}
        </div>
      )}

      <NewLeadModal
        open={showNewLead}
        onClose={() => setShowNewLead(false)}
        onSuccess={() => {
          setShowNewLead(false);
          qc.invalidateQueries({ queryKey: ['leads'] });
          qc.invalidateQueries({ queryKey: ['dashboard-stats'] });
        }}
      />
    </div>
  );
}
