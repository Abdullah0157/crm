'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';
import { confirmToast } from '@/lib/confirm';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ChevronLeft,
  ChevronDown,
  Phone,
  Video,
  MapPin,
  Calendar,
  DollarSign,
  User,
  Clock,
  ExternalLink,
  Plus,
  CheckCircle2,
  Circle,
  AlertCircle,
  Mail,
  Building2,
  Link2,
  Pencil,
  X,
  Flag,
  ShieldX,
  ImageIcon,
  UserCog,
  FileText,
  Send,
  XCircle,
  Trash2,
  Eye,
  Paperclip,
  Upload,
  Download,
} from 'lucide-react';
import type { CrmSource, CrmPipelineStage } from '@/types';
import { QuotationForm } from '@/components/crm/QuotationForm';

// ─── Types ────────────────────────────────────────────────────────────────────

interface LeadDetail {
  id: number;
  title: string;
  source: { id: number; name: string; platform: string } | null;
  pipelineStage: { id: number; name: string; bgColor: string } | null;
  agent: { id: number; fullName: string; workCode: string | null } | null;
  assister: { id: number; fullName: string } | null;
  team: {
    id: number;
    name: string;
    members?: Array<{
      id: number;
      crmRole: 'TeamLeader' | 'Agent' | 'Assister';
      user: { id: number; fullName: string; workCode: string | null };
    }>;
  } | null;
  department: {
    id: number;
    name: string;
    managers?: Array<{
      id: number;
      user: { id: number; fullName: string; workCode: string | null };
    }>;
  } | null;
  companyName: string | null;
  clientName: string | null;
  clientEmail: string | null;
  clientPhone: string | null;
  clientLocation: string | null;
  chatLink: string | null;
  billingType: string | null;
  hourlyRate: number | null;
  fixedPrice: number | null;
  priority: string | null;
  status: 'Contacted' | 'Interested' | 'FollowUp' | 'ProposalSent' | null;
  jobUrl: string | null;
  proposalUrl: string | null;
  linkedinUrl: string | null;
  description: string | null;
  memo: string | null;
  connectsUsed: number | null;
  isBad: boolean;
  badRemarks: string | null;
  badRemarkImg: string | null;
  createdOn: string;
  createdBy: { id: number; fullName: string; role: string } | null;
  services: Array<{ service: { id: number; name: string; category: string } }>;
  stageHistory: Array<{
    id: number;
    fromStage: { id: number; name: string; bgColor: string } | null;
    toStage: { id: number; name: string; bgColor: string };
    changedOn: string;
    changedBy: { id: number; fullName: string };
    notes: string | null;
  }>;
  followUps: Array<{
    id: number;
    followUpDateTime: string;
    feedback: string;
    nextFollowUpDate: string | null;
    user: { id: number; fullName: string };
    createdOn: string;
  }>;
  tasks: Array<{
    id: number;
    taskDetail: string;
    assignedTo: { id: number; fullName: string };
    assignedBy: { id: number; fullName: string };
    dueDate: string | null;
    status: 'Pending' | 'InProgress' | 'Done';
    completedOn: string | null;
    createdOn: string;
  }>;
  meetings: Array<{
    id: number;
    title: string;
    meetingDateTime: string;
    durationMinutes: number | null;
    meetingType: 'Call' | 'Video' | 'InPerson';
    meetingLink: string | null;
    notes: string | null;
    assistorNotes: string | null;
    outcome: string | null;
    bookedBy: { id: number; fullName: string };
    attendees: Array<{ id: number; name: string | null; email: string }>;
    createdOn: string;
  }>;
  payments: Array<{
    id: number;
    amount: number;
    currency: string;
    isPaid: boolean;
    paidOn: string | null;
    paymentDate: string | null;
    dueDate: string | null;
    memo: string | null;
    paymentStructure: { id: number; name: string };
    paymentMethod: { id: number; name: string };
    createdBy: { id: number; fullName: string };
    createdOn: string;
  }>;
  attachments: Array<{
    id: number;
    originalName: string;
    fileType: string;
    fileSizeKb: number;
    uploadedBy: { id: number; fullName: string };
    uploadedOn: string;
  }>;
}

type TabId = 'activities' | 'followups' | 'tasks' | 'meetings' | 'payments' | 'history' | 'quotations' | 'attachments';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function Avatar({ name, size = 'sm' }: { name: string; size?: 'sm' | 'md' }) {
  const cls = size === 'sm' ? 'w-6 h-6 text-[10px]' : 'w-8 h-8 text-xs';
  return (
    <div className={cn('rounded-full bg-primary/15 flex items-center justify-center shrink-0 font-semibold text-primary', cls)}>
      {name[0]?.toUpperCase()}
    </div>
  );
}

const STATUS_CYCLE: Record<string, 'Pending' | 'InProgress' | 'Done'> = {
  Pending: 'InProgress',
  InProgress: 'Done',
  Done: 'Pending',
};

function StatusBadge({ status }: { status: 'Pending' | 'InProgress' | 'Done' }) {
  if (status === 'Done') return <Badge className="bg-green-500/15 text-green-700 dark:text-green-400 border-0 text-[10px]">Done</Badge>;
  if (status === 'InProgress') return <Badge className="bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-0 text-[10px]">In Progress</Badge>;
  return <Badge variant="secondary" className="text-[10px]">Pending</Badge>;
}

function MeetingTypeIcon({ type }: { type: 'Call' | 'Video' | 'InPerson' }) {
  if (type === 'Call') return <Phone className="w-4 h-4 text-blue-500" />;
  if (type === 'Video') return <Video className="w-4 h-4 text-violet-500" />;
  return <MapPin className="w-4 h-4 text-orange-500" />;
}

// ─── Stage Picker ─────────────────────────────────────────────────────────────

function StagePicker({ lead, onRefresh }: { lead: LeadDetail; onRefresh: () => void }) {
  const [open, setOpen] = useState(false);
  const [pendingStage, setPendingStage] = useState<CrmPipelineStage | null>(null);
  const [notes, setNotes] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();

  const { data: stages = [] } = useQuery({
    queryKey: ['config', 'stages'],
    queryFn: async () => {
      const { data } = await api.get<CrmPipelineStage[]>('/config/stages');
      return data;
    },
  });

  const mutation = useMutation({
    mutationFn: ({ toStageId, notes }: { toStageId: number; notes?: string }) =>
      api.patch(`/leads/${lead.id}/stage`, { toStageId, notes }).then((r) => r.data),
    onSuccess: () => {
      toast.success('Stage updated');
      qc.invalidateQueries({ queryKey: ['lead', String(lead.id)] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      qc.invalidateQueries({ queryKey: ['dashboard-stats'] });
      onRefresh();
      setOpen(false);
      setPendingStage(null);
      setNotes('');
    },
    onError: () => toast.error('Failed to move stage'),
  });

  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
        setPendingStage(null);
        setNotes('');
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  function handleStageClick(stage: CrmPipelineStage) {
    if (lead.pipelineStage?.id === stage.id) return;
    if (stage.name === 'Lost / Dead') {
      setPendingStage(stage);
    } else {
      mutation.mutate({ toStageId: stage.id });
    }
  }

  function confirmLost() {
    if (!pendingStage) return;
    mutation.mutate({ toStageId: pendingStage.id, notes: notes.trim() || undefined });
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => { setOpen(!open); setPendingStage(null); setNotes(''); }}
        disabled={mutation.isPending}
        className={cn(
          'flex items-center gap-1.5 rounded-full pl-2 pr-2.5 py-1 text-xs font-medium border transition-colors',
          'bg-muted/50 border-border hover:bg-muted text-foreground',
          mutation.isPending && 'opacity-60 cursor-not-allowed',
        )}
      >
        {lead.pipelineStage ? (
          <>
            <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: lead.pipelineStage.bgColor }} />
            {lead.pipelineStage.name}
          </>
        ) : (
          <span className="text-muted-foreground">No stage</span>
        )}
        <ChevronDown className={cn('w-3 h-3 text-muted-foreground ml-0.5 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 w-56 bg-popover border border-border rounded-xl shadow-xl z-50 py-1 overflow-hidden">
          {pendingStage ? (
            <div className="px-3 py-3 space-y-2.5">
              <p className="text-xs font-medium text-foreground">Moving to Lost / Dead</p>
              <p className="text-[11px] text-muted-foreground">Optionally add a reason for losing this lead.</p>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Reason for loss (optional)"
                className="w-full text-xs rounded-md border border-border bg-background px-2.5 py-2 text-foreground resize-none"
                autoFocus
              />
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" className="flex-1 h-7 text-xs" onClick={() => setPendingStage(null)}>
                  Back
                </Button>
                <Button size="sm" className="flex-1 h-7 text-xs bg-destructive hover:bg-destructive/90 text-destructive-foreground" onClick={confirmLost} disabled={mutation.isPending}>
                  {mutation.isPending ? 'Moving…' : 'Confirm Lost'}
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Move to stage</div>
              {stages.map((stage) => {
                const isCurrent = lead.pipelineStage?.id === stage.id;
                return (
                  <button
                    key={stage.id}
                    disabled={isCurrent || mutation.isPending}
                    onClick={() => handleStageClick(stage)}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-3 py-2 text-xs text-left transition-colors',
                      isCurrent
                        ? 'text-foreground bg-accent font-medium cursor-default'
                        : 'text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer',
                    )}
                  >
                    <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: stage.bgColor }} />
                    {stage.name}
                    {isCurrent && <CheckCircle2 className="w-3 h-3 ml-auto text-primary" />}
                  </button>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── IsBad Panel ──────────────────────────────────────────────────────────────

function IsBadPanel({ lead, onRefresh }: { lead: LeadDetail; onRefresh: () => void }) {
  const user = useAuthStore((s) => s.user);
  const [expanded, setExpanded] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();

  const canFlag = user?.role === 'SuperAdmin' || user?.role === 'Manager';

  const flagMutation = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      formData.append('isBad', 'true');
      formData.append('badRemarks', remarks);
      if (imageFile) formData.append('image', imageFile);
      return api.patch(`/leads/${lead.id}/flag`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      toast.success('Lead flagged as bad');
      qc.invalidateQueries({ queryKey: ['lead', String(lead.id)] });
      onRefresh();
      setExpanded(false);
      setRemarks('');
      setImageFile(null);
      setImagePreview(null);
    },
    onError: () => toast.error('Failed to flag lead'),
  });

  const unflagMutation = useMutation({
    mutationFn: () => api.patch(`/leads/${lead.id}/flag`, { isBad: false }),
    onSuccess: () => {
      toast.success('Flag removed');
      qc.invalidateQueries({ queryKey: ['lead', String(lead.id)] });
      onRefresh();
    },
    onError: () => toast.error('Failed to remove flag'),
  });

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    const url = URL.createObjectURL(file);
    setImagePreview(url);
  }

  if (!canFlag) return null;

  if (lead.isBad) {
    return (
      <div className="space-y-2">
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-destructive">
            <ShieldX className="w-3.5 h-3.5 shrink-0" />
            Flagged as Bad Lead
          </div>
          {lead.badRemarks && (
            <p className="text-[11px] text-muted-foreground leading-relaxed pl-5">{lead.badRemarks}</p>
          )}
          {lead.badRemarkImg && (
            <div className="pl-5">
              <img
                src={`/api/uploads/${lead.badRemarkImg}`}
                alt="QA screenshot"
                className="mt-1 max-h-32 rounded-md border border-border object-cover"
              />
            </div>
          )}
        </div>
        <Button
          size="sm"
          variant="outline"
          className="w-full text-xs h-7 border-destructive/30 text-destructive hover:bg-destructive/10"
          onClick={() => unflagMutation.mutate()}
          disabled={unflagMutation.isPending}
        >
          {unflagMutation.isPending ? 'Removing…' : 'Remove Flag'}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {!expanded ? (
        <Button
          size="sm"
          variant="outline"
          className="w-full text-xs h-8 border-border text-muted-foreground hover:text-destructive hover:border-destructive/40"
          onClick={() => setExpanded(true)}
        >
          <Flag className="w-3.5 h-3.5 mr-1.5" />
          Flag as Bad Lead
        </Button>
      ) : (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 space-y-3">
          <p className="text-xs font-medium text-destructive flex items-center gap-1.5">
            <Flag className="w-3.5 h-3.5" />
            Flag as Bad Lead
          </p>
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-muted-foreground">Remarks *</label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Describe the quality issue..."
              className="w-full text-xs rounded-md border border-border bg-background px-2.5 py-2 text-foreground resize-none"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-muted-foreground">Screenshot (optional)</label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageChange}
            />
            {imagePreview ? (
              <div className="relative">
                <img src={imagePreview} alt="Preview" className="max-h-24 rounded-md border border-border object-cover w-full" />
                <button
                  onClick={() => { setImageFile(null); setImagePreview(null); }}
                  className="absolute top-1 right-1 w-5 h-5 bg-background rounded-full flex items-center justify-center border border-border hover:bg-muted"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 h-16 rounded-md border border-dashed border-border text-muted-foreground hover:border-primary/50 hover:bg-primary/5 transition-colors text-xs"
              >
                <ImageIcon className="w-4 h-4" />
                Upload screenshot
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" className="flex-1 h-7 text-xs" onClick={() => { setExpanded(false); setRemarks(''); setImageFile(null); setImagePreview(null); }}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="flex-1 h-7 text-xs bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              onClick={() => { if (!remarks.trim()) { toast.error('Remarks are required'); return; } flagMutation.mutate(); }}
              disabled={flagMutation.isPending}
            >
              {flagMutation.isPending ? 'Flagging…' : 'Flag Lead'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Edit Lead Drawer ─────────────────────────────────────────────────────────

interface EditLeadDrawerProps {
  lead: LeadDetail;
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface EditFormState {
  title: string;
  sourceId: string;
  pipelineStageId: string;
  clientName: string;
  companyName: string;
  clientEmail: string;
  clientPhone: string;
  clientLocation: string;
  billingType: string;
  hourlyRate: string;
  fixedPrice: string;
  priority: string;
  status: string;
  jobUrl: string;
  proposalUrl: string;
  linkedinUrl: string;
  chatLink: string;
  connectsUsed: string;
  description: string;
  memo: string;
}

function EditLeadDrawer({ lead, open, onClose, onSuccess }: EditLeadDrawerProps) {
  const [form, setForm] = useState<EditFormState>({
    title: lead.title ?? '',
    sourceId: lead.source ? String(lead.source.id) : '',
    pipelineStageId: lead.pipelineStage ? String(lead.pipelineStage.id) : '',
    clientName: lead.clientName ?? '',
    companyName: lead.companyName ?? '',
    clientEmail: lead.clientEmail ?? '',
    clientPhone: lead.clientPhone ?? '',
    clientLocation: lead.clientLocation ?? '',
    billingType: lead.billingType ?? '',
    hourlyRate: lead.hourlyRate != null ? String(lead.hourlyRate) : '',
    fixedPrice: lead.fixedPrice != null ? String(lead.fixedPrice) : '',
    priority: lead.priority ?? '',
    status: lead.status ?? '',
    jobUrl: lead.jobUrl ?? '',
    proposalUrl: lead.proposalUrl ?? '',
    linkedinUrl: lead.linkedinUrl ?? '',
    chatLink: lead.chatLink ?? '',
    connectsUsed: lead.connectsUsed != null ? String(lead.connectsUsed) : '',
    description: lead.description ?? '',
    memo: lead.memo ?? '',
  });
  const [titleError, setTitleError] = useState(false);

  // Reset form whenever the drawer opens (picks up latest lead data)
  useEffect(() => {
    if (open) {
      setForm({
        title: lead.title ?? '',
        sourceId: lead.source ? String(lead.source.id) : '',
        pipelineStageId: lead.pipelineStage ? String(lead.pipelineStage.id) : '',
        clientName: lead.clientName ?? '',
        companyName: lead.companyName ?? '',
        clientEmail: lead.clientEmail ?? '',
        clientPhone: lead.clientPhone ?? '',
        clientLocation: lead.clientLocation ?? '',
        billingType: lead.billingType ?? '',
        hourlyRate: lead.hourlyRate != null ? String(lead.hourlyRate) : '',
        fixedPrice: lead.fixedPrice != null ? String(lead.fixedPrice) : '',
        priority: lead.priority ?? '',
        status: lead.status ?? '',
        jobUrl: lead.jobUrl ?? '',
        proposalUrl: lead.proposalUrl ?? '',
        linkedinUrl: lead.linkedinUrl ?? '',
        chatLink: lead.chatLink ?? '',
        connectsUsed: lead.connectsUsed != null ? String(lead.connectsUsed) : '',
        description: lead.description ?? '',
        memo: lead.memo ?? '',
      });
      setTitleError(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const { data: sources = [] } = useQuery({
    queryKey: ['config', 'sources'],
    queryFn: async () => {
      const { data } = await api.get<CrmSource[]>('/config/sources');
      return data;
    },
    enabled: open,
  });

  const { data: stages = [] } = useQuery({
    queryKey: ['config', 'stages'],
    queryFn: async () => {
      const { data } = await api.get<CrmPipelineStage[]>('/config/stages');
      return data;
    },
    enabled: open,
  });

  const selectedSource = sources.find((s) => String(s.id) === form.sourceId);
  const showConnects = !!selectedSource?.hasConnects;

  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.patch(`/leads/${lead.id}`, payload).then((r) => r.data),
    onSuccess: () => {
      toast.success('Lead updated');
      onSuccess();
    },
    onError: () => toast.error('Failed to update lead'),
  });

  function set(key: keyof EditFormState) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setForm((f) => ({ ...f, [key]: e.target.value }));
      if (key === 'title') setTitleError(false);
    };
  }

  function handleSubmit() {
    if (!form.title.trim()) { setTitleError(true); return; }
    const payload: Record<string, unknown> = {};
    if (form.title) payload.title = form.title;
    if (form.sourceId) payload.sourceId = Number(form.sourceId);
    if (form.pipelineStageId) payload.pipelineStageId = Number(form.pipelineStageId);
    if (form.clientName) payload.clientName = form.clientName;
    if (form.companyName) payload.companyName = form.companyName;
    if (form.clientEmail) payload.clientEmail = form.clientEmail;
    if (form.clientPhone) payload.clientPhone = form.clientPhone;
    if (form.clientLocation) payload.clientLocation = form.clientLocation;
    if (form.billingType) payload.billingType = form.billingType;
    if (form.billingType === 'HOURLY' && form.hourlyRate) payload.hourlyRate = Number(form.hourlyRate);
    if (form.billingType === 'FIXED' && form.fixedPrice) payload.fixedPrice = Number(form.fixedPrice);
    if (form.priority) payload.priority = form.priority;
    if (form.status) payload.status = form.status;
    if (form.jobUrl) payload.jobUrl = form.jobUrl;
    if (form.proposalUrl) payload.proposalUrl = form.proposalUrl;
    if (form.linkedinUrl) payload.linkedinUrl = form.linkedinUrl;
    if (form.chatLink) payload.chatLink = form.chatLink;
    if (showConnects && form.connectsUsed) payload.connectsUsed = Number(form.connectsUsed);
    if (form.description) payload.description = form.description;
    if (form.memo) payload.memo = form.memo;
    mutation.mutate(payload);
  }

  if (!open) return null;

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />

      {/* Panel */}
      <div className="fixed right-0 top-0 h-full w-[560px] bg-background border-l border-border z-50 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <h2 className="text-sm font-semibold text-foreground">Edit Lead</h2>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

          {/* Section: Lead Info */}
          <div className="space-y-4">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Lead Info</p>

            {/* Title */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground mb-1">Title <span className="text-destructive">*</span></label>
              <input
                type="text"
                value={form.title}
                onChange={set('title')}
                placeholder="e.g. Web Development Project — Acme Corp"
                className={cn(
                  'w-full h-9 text-sm rounded-lg border bg-background px-3 text-foreground placeholder:text-muted-foreground/50',
                  titleError ? 'border-destructive ring-1 ring-destructive/30' : 'border-border focus:border-ring focus:ring-1 focus:ring-ring/30',
                )}
              />
            </div>

            {/* Source + Stage */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Source</label>
                <select
                  value={form.sourceId}
                  onChange={set('sourceId')}
                  className="h-9 text-sm border border-input rounded-md px-2.5 bg-background w-full outline-none text-foreground"
                >
                  <option value="">Select source</option>
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Pipeline Stage</label>
                <select
                  value={form.pipelineStageId}
                  onChange={set('pipelineStageId')}
                  className="h-9 text-sm border border-input rounded-md px-2.5 bg-background w-full outline-none text-foreground"
                >
                  <option value="">Select stage</option>
                  {stages.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="border-t border-border" />

          {/* Section: Client */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Client</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Client Name</label>
                <input type="text" value={form.clientName} onChange={set('clientName')} placeholder="Jane Doe" className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Company Name</label>
                <input type="text" value={form.companyName} onChange={set('companyName')} placeholder="Acme Corp" className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Email</label>
                <input type="email" value={form.clientEmail} onChange={set('clientEmail')} placeholder="jane@acme.com" className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Phone</label>
                <input type="tel" value={form.clientPhone} onChange={set('clientPhone')} placeholder="+1 555 000 0000" className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
              <div className="col-span-2 space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Location</label>
                <input type="text" value={form.clientLocation} onChange={set('clientLocation')} placeholder="New York, USA" className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
            </div>
          </div>

          <div className="border-t border-border" />

          {/* Section: Financial */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Financial</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Priority</label>
                <select value={form.priority} onChange={set('priority')} className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground">
                  <option value="">No priority</option>
                  <option value="URGENT">Urgent</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Status</label>
                <select value={form.status} onChange={set('status')} className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground">
                  <option value="">No status</option>
                  <option value="Contacted">Contacted</option>
                  <option value="Interested">Interested</option>
                  <option value="FollowUp">Follow Up</option>
                  <option value="ProposalSent">Proposal Sent</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Billing Type</label>
                <select value={form.billingType} onChange={set('billingType')} className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground">
                  <option value="">None</option>
                  <option value="HOURLY">Hourly</option>
                  <option value="FIXED">Fixed</option>
                </select>
              </div>
            </div>
            {form.billingType === 'HOURLY' && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Hourly Rate (USD)</label>
                <input type="number" value={form.hourlyRate} onChange={set('hourlyRate')} placeholder="e.g. 50" className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground" />
              </div>
            )}
            {form.billingType === 'FIXED' && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Fixed Price (USD)</label>
                <input type="number" value={form.fixedPrice} onChange={set('fixedPrice')} placeholder="e.g. 5000" className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground" />
              </div>
            )}
            {showConnects && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Connects Used</label>
                <input type="number" value={form.connectsUsed} onChange={set('connectsUsed')} placeholder="e.g. 6" className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground" />
              </div>
            )}
          </div>

          <div className="border-t border-border" />

          {/* Section: URLs */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">URLs</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Job URL</label>
                <input type="url" value={form.jobUrl} onChange={set('jobUrl')} placeholder="https://..." className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Proposal URL</label>
                <input type="url" value={form.proposalUrl} onChange={set('proposalUrl')} placeholder="https://..." className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">LinkedIn URL</label>
                <input type="url" value={form.linkedinUrl} onChange={set('linkedinUrl')} placeholder="https://linkedin.com/..." className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground mb-1">Chat Link</label>
                <input type="url" value={form.chatLink} onChange={set('chatLink')} placeholder="https://..." className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
            </div>
          </div>

          <div className="border-t border-border" />

          {/* Section: Notes */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Notes</p>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground mb-1">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={set('description')}
                placeholder="Add context about this lead..."
                className="w-full text-sm rounded-lg border border-border bg-background px-3 py-2 text-foreground placeholder:text-muted-foreground/50 resize-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground mb-1">Memo</label>
              <textarea
                rows={2}
                value={form.memo}
                onChange={set('memo')}
                placeholder="Internal notes..."
                className="w-full text-sm rounded-lg border border-border bg-background px-3 py-2 text-foreground placeholder:text-muted-foreground/50 resize-none"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border shrink-0">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSubmit} disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Save Changes'}
          </Button>
        </div>
      </div>
    </>
  );
}

// ─── Agent Reassign Panel ─────────────────────────────────────────────────────

interface AgentUser {
  id: number;
  fullName: string;
  workCode: string | null;
  role: string;
  isActive: boolean;
}

function AgentReassignPanel({ lead, onRefresh }: { lead: LeadDetail; onRefresh: () => void }) {
  const user = useAuthStore((s) => s.user);
  const [editing, setEditing] = useState(false);
  const [agentId, setAgentId] = useState('');
  const qc = useQueryClient();

  const canReassign = user?.role === 'SuperAdmin' || user?.role === 'Manager';

  const { data: users = [] } = useQuery<AgentUser[]>({
    queryKey: ['users', 'all'],
    queryFn: async () => {
      const { data } = await api.get('/users/all');
      return data;
    },
    enabled: editing,
  });

  const agents = users.filter((u) => u.role === 'Agent' && u.isActive);

  const mutation = useMutation({
    mutationFn: () =>
      api.patch(`/leads/${lead.id}`, { agentId: Number(agentId) }).then((r) => r.data),
    onSuccess: () => {
      toast.success('Agent reassigned');
      qc.invalidateQueries({ queryKey: ['lead', String(lead.id)] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      onRefresh();
      setEditing(false);
      setAgentId('');
    },
    onError: () => toast.error('Failed to reassign agent'),
  });

  if (!canReassign) return null;

  if (!editing) {
    return (
      <Button
        size="sm"
        variant="outline"
        className="w-full text-xs h-8 border-border text-muted-foreground hover:text-foreground"
        onClick={() => {
          setAgentId(lead.agent ? String(lead.agent.id) : '');
          setEditing(true);
        }}
      >
        <UserCog className="w-3.5 h-3.5 mr-1.5" />
        Reassign Agent
      </Button>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-2.5">
      <p className="text-xs font-medium text-foreground flex items-center gap-1.5">
        <UserCog className="w-3.5 h-3.5 text-muted-foreground" />
        Reassign Agent
      </p>
      <select
        value={agentId}
        onChange={(e) => setAgentId(e.target.value)}
        className="w-full h-8 text-xs rounded-md border border-border bg-background px-2.5 text-foreground"
      >
        <option value="">— Select agent —</option>
        {agents.map((a) => (
          <option key={a.id} value={a.id}>
            {a.fullName}{a.workCode ? ` (${a.workCode})` : ''}
          </option>
        ))}
      </select>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="ghost"
          className="flex-1 h-7 text-xs"
          onClick={() => { setEditing(false); setAgentId(''); }}
        >
          Cancel
        </Button>
        <Button
          size="sm"
          className="flex-1 h-7 text-xs"
          onClick={() => {
            if (!agentId) { toast.error('Select an agent'); return; }
            mutation.mutate();
          }}
          disabled={mutation.isPending || !agentId}
        >
          {mutation.isPending ? 'Saving…' : 'Reassign'}
        </Button>
      </div>
    </div>
  );
}

// ─── Sidebar ─────────────────────────────────────────────────────────────────

function LeadSidebar({ lead, onEdit, onRefresh }: { lead: LeadDetail; onEdit: () => void; onRefresh: () => void }) {
  const services = lead.services.map((s) => s.service);
  const queryClient = useQueryClient();

  type CfField = { id: number; label: string; fieldType: string; isRequired: boolean; options: string | null; value: string | null };
  const { data: customFields = [] } = useQuery<CfField[]>({
    queryKey: ['custom-fields-values', lead.id],
    queryFn: async () => {
      const { data } = await api.get(`/custom-fields/lead/${lead.id}/values`);
      return data;
    },
  });

  const [fieldValues, setFieldValues] = useState<Record<number, string>>({});
  useEffect(() => {
    const initial: Record<number, string> = {};
    customFields.forEach((f) => { initial[f.id] = f.value ?? ''; });
    setFieldValues(initial);
  }, [customFields]);

  const updateStatusMut = useMutation({
    mutationFn: (status: string | null) =>
      api.patch(`/leads/${lead.id}`, { status }),
    onSuccess: () => {
      toast.success('Status updated');
      queryClient.invalidateQueries({ queryKey: ['lead', String(lead.id)] });
    },
    onError: () => toast.error('Failed to update status'),
  });

  const saveField = useMutation({
    mutationFn: async ({ fieldId, value }: { fieldId: number; value: string }) => {
      await api.patch(`/custom-fields/lead/${lead.id}/values/${fieldId}`, { value });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['custom-fields-values', lead.id] }),
    onError: () => toast.error('Failed to save field'),
  });

  return (
    <div className="w-80 shrink-0 border-r border-border bg-muted/20 overflow-y-auto">
      <div className="p-5 space-y-5">
        {/* Title + stage */}
        <div className="space-y-2">
          <h2 className="text-base font-semibold text-foreground leading-snug">{lead.title}</h2>

          <StagePicker lead={lead} onRefresh={onRefresh} />

          {lead.source && (
            <div className="flex items-center gap-1.5">
              <ExternalLink className="w-3 h-3 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">{lead.source.name} · {lead.source.platform}</span>
            </div>
          )}
        </div>

        <div className="border-t border-border" />

        {/* Client info */}
        <div className="space-y-2.5">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Client</p>
          {lead.clientName && (
            <div className="flex items-center gap-2 text-xs text-foreground">
              <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              {lead.clientName}
            </div>
          )}
          {lead.companyName && (
            <div className="flex items-center gap-2 text-xs text-foreground">
              <Building2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              {lead.companyName}
            </div>
          )}
          {lead.clientEmail && (
            <div className="flex items-center gap-2 text-xs text-foreground">
              <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <a href={`mailto:${lead.clientEmail}`} className="hover:text-primary truncate">{lead.clientEmail}</a>
            </div>
          )}
          {lead.clientPhone && (
            <div className="flex items-center gap-2 text-xs text-foreground">
              <Phone className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              {lead.clientPhone}
            </div>
          )}
          {lead.clientLocation && (
            <div className="flex items-center gap-2 text-xs text-foreground">
              <MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              {lead.clientLocation}
            </div>
          )}
        </div>

        {/* Billing / Priority */}
        {(lead.billingType || lead.priority || lead.connectsUsed != null) && (
          <>
            <div className="border-t border-border" />
            <div className="space-y-1.5">
              {lead.priority && (
                <div className="flex items-center gap-1.5">
                  <span className={cn(
                    'text-[10px] font-semibold px-2 py-0.5 rounded-full',
                    lead.priority === 'URGENT' && 'bg-red-100 text-red-700',
                    lead.priority === 'HIGH' && 'bg-orange-100 text-orange-700',
                    lead.priority === 'MEDIUM' && 'bg-blue-100 text-blue-600',
                    lead.priority === 'LOW' && 'bg-slate-100 text-slate-500',
                  )}>
                    {lead.priority}
                  </span>
                </div>
              )}
              {lead.billingType && (
                <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <DollarSign className="w-4 h-4 text-muted-foreground" />
                  {lead.billingType === 'HOURLY'
                    ? `$${lead.hourlyRate ?? 0}/hr`
                    : `$${(lead.fixedPrice ?? 0).toLocaleString()} fixed`}
                </div>
              )}
              {lead.connectsUsed != null && (
                <p className="text-xs text-muted-foreground">Connects used: {lead.connectsUsed}</p>
              )}
            </div>
          </>
        )}

        {/* Status (inline editable) */}
        <div className="border-t border-border" />
        <div className="space-y-1.5">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Status</p>
          <select
            value={lead.status ?? ''}
            onChange={(e) => updateStatusMut.mutate(e.target.value || null)}
            disabled={updateStatusMut.isPending}
            className="w-full h-8 text-xs rounded-md border border-border bg-background px-2 text-foreground disabled:opacity-60"
          >
            <option value="">— No status —</option>
            <option value="Contacted">Contacted</option>
            <option value="Interested">Interested</option>
            <option value="FollowUp">Follow Up</option>
            <option value="ProposalSent">Proposal Sent</option>
          </select>
        </div>

        {/* Services */}
        {services.length > 0 && (
          <>
            <div className="border-t border-border" />
            <div className="space-y-2">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Services</p>
              <div className="flex flex-wrap gap-1.5">
                {services.map((s) => (
                  <Badge key={s.id} variant="secondary" className="text-[10px]">{s.name}</Badge>
                ))}
              </div>
            </div>
          </>
        )}

        {/* URLs */}
        {(lead.jobUrl || lead.proposalUrl || lead.linkedinUrl || lead.chatLink) && (
          <>
            <div className="border-t border-border" />
            <div className="space-y-2">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Links</p>
              <div className="space-y-1.5">
                {lead.jobUrl && (
                  <a href={lead.jobUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs text-primary hover:underline">
                    <ExternalLink className="w-3 h-3 shrink-0" /> Job URL
                  </a>
                )}
                {lead.proposalUrl && (
                  <a href={lead.proposalUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs text-primary hover:underline">
                    <Link2 className="w-3 h-3 shrink-0" /> Proposal
                  </a>
                )}
                {lead.linkedinUrl && (
                  <a href={lead.linkedinUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs text-primary hover:underline">
                    <ExternalLink className="w-3 h-3 shrink-0" /> LinkedIn
                  </a>
                )}
                {lead.chatLink && (
                  <a href={lead.chatLink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs text-primary hover:underline">
                    <Link2 className="w-3 h-3 shrink-0" /> Chat
                  </a>
                )}
              </div>
            </div>
          </>
        )}

        {/* Team & Managers */}
        <div className="border-t border-border" />
        <div className="space-y-3">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Team</p>

          {/* Team name + Department */}
          {lead.team && (
            <p className="text-xs text-muted-foreground">
              {lead.team.name}{lead.department ? ` · ${lead.department.name}` : ''}
            </p>
          )}

          {/* Managers (of the department) */}
          {lead.department?.managers && lead.department.managers.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[9px] font-semibold text-muted-foreground/70 uppercase tracking-wider">
                Manager{lead.department.managers.length > 1 ? 's' : ''}
              </p>
              {lead.department.managers.map((m) => (
                <div key={m.id} className="flex items-center gap-2">
                  <Avatar name={m.user.fullName} />
                  <div>
                    <p className="text-xs font-medium text-foreground">{m.user.fullName}</p>
                    <p className="text-[10px] text-muted-foreground">
                      Manager{m.user.workCode ? ` · ${m.user.workCode}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Team members (with assigned agent highlighted) */}
          {lead.team?.members && lead.team.members.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[9px] font-semibold text-muted-foreground/70 uppercase tracking-wider">
                Team Members ({lead.team.members.length})
              </p>
              {lead.team.members.map((m) => {
                const isAssister = m.user.id === lead.assister?.id;
                return (
                  <div key={m.id} className="flex items-center gap-2">
                    <Avatar name={m.user.fullName} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-foreground flex items-center gap-1.5">
                        {m.user.fullName}
                        {isAssister && (
                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 uppercase tracking-wider">
                            Assister
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {m.crmRole}{m.user.workCode ? ` · ${m.user.workCode}` : ''}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Fallback: if no team but lead has assigned agent, show them alone */}
          {(!lead.team?.members || lead.team.members.length === 0) && lead.agent && (
            <div className="flex items-center gap-2">
              <Avatar name={lead.agent.fullName} />
              <div>
                <p className="text-xs font-medium text-foreground">{lead.agent.fullName}</p>
                <p className="text-[10px] text-muted-foreground">
                  Assigned Agent{lead.agent.workCode ? ` · ${lead.agent.workCode}` : ''}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Description / Memo */}
        {lead.description && (
          <>
            <div className="border-t border-border" />
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Description</p>
              <p className="text-xs text-muted-foreground leading-relaxed">{lead.description}</p>
            </div>
          </>
        )}
        {lead.memo && (
          <>
            <div className="border-t border-border" />
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Memo</p>
              <p className="text-xs text-muted-foreground leading-relaxed">{lead.memo}</p>
            </div>
          </>
        )}

        {/* Custom Fields */}
        {customFields.length > 0 && (
          <>
            <div className="border-t border-border" />
            <div className="space-y-3">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Custom Fields</p>
              {customFields.map((field) => (
                <div key={field.id} className="space-y-1">
                  <label className="text-[10px] font-medium text-muted-foreground">
                    {field.label}{field.isRequired ? ' *' : ''}
                  </label>
                  {field.fieldType === 'BOOLEAN' ? (
                    <input
                      type="checkbox"
                      checked={fieldValues[field.id] === 'true'}
                      onChange={(e) => {
                        const val = e.target.checked ? 'true' : 'false';
                        setFieldValues((v) => ({ ...v, [field.id]: val }));
                        saveField.mutate({ fieldId: field.id, value: val });
                      }}
                      className="rounded border-border text-primary"
                    />
                  ) : field.fieldType === 'SELECT' ? (
                    <select
                      value={fieldValues[field.id] ?? ''}
                      onChange={(e) => {
                        setFieldValues((v) => ({ ...v, [field.id]: e.target.value }));
                        saveField.mutate({ fieldId: field.id, value: e.target.value });
                      }}
                      className="w-full h-8 text-xs rounded-md border border-border bg-background px-2 text-foreground"
                    >
                      <option value="" />
                      {(field.options ?? '').split(',').map((o) => o.trim()).filter(Boolean).map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={field.fieldType === 'NUMBER' ? 'number' : field.fieldType === 'DATE' ? 'date' : 'text'}
                      value={fieldValues[field.id] ?? ''}
                      onChange={(e) => setFieldValues((v) => ({ ...v, [field.id]: e.target.value }))}
                      onBlur={() => saveField.mutate({ fieldId: field.id, value: fieldValues[field.id] ?? '' })}
                      className="w-full h-8 text-xs rounded-md border border-border bg-background px-2 text-foreground"
                    />
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        <div className="border-t border-border" />
        <div className="space-y-0.5">
          <p className="text-[10px] text-muted-foreground">Created {fmtDate(lead.createdOn)}</p>
          {lead.createdBy && (
            <p className="text-[10px] text-muted-foreground">
              by <span className="font-medium text-foreground">{lead.createdBy.fullName}</span>
              <span className="ml-1 text-muted-foreground/70">({lead.createdBy.role})</span>
            </p>
          )}
        </div>

        <Button
          size="sm"
          variant="outline"
          className="w-full"
          onClick={onEdit}
        >
          <Pencil className="w-3.5 h-3.5 mr-1.5" />
          Edit Lead
        </Button>

        <AgentReassignPanel lead={lead} onRefresh={onRefresh} />

        <IsBadPanel lead={lead} onRefresh={onRefresh} />
      </div>
    </div>
  );
}

// ─── Follow-ups Tab ───────────────────────────────────────────────────────────

function FollowUpsTab({ lead }: { lead: LeadDetail }) {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ followUpDateTime: '', feedback: '', nextFollowUpDate: '' });
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  const mutation = useMutation({
    mutationFn: (body: typeof form) =>
      api.post(`/leads/${lead.id}/follow-ups`, {
        followUpDateTime: body.followUpDateTime,
        feedback: body.feedback,
        ...(body.nextFollowUpDate ? { nextFollowUpDate: body.nextFollowUpDate } : {}),
      }),
    onSuccess: () => {
      toast.success('Follow-up added');
      qc.invalidateQueries({ queryKey: ['lead', String(lead.id)] });
      setShowForm(false);
      setForm({ followUpDateTime: '', feedback: '', nextFollowUpDate: '' });
    },
    onError: () => toast.error('Failed to add follow-up'),
  });

  function handleSubmit() {
    const errs: Record<string, boolean> = {};
    if (!form.followUpDateTime) errs.followUpDateTime = true;
    if (!form.feedback) errs.feedback = true;
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    mutation.mutate(form);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">{lead.followUps.length} follow-up{lead.followUps.length !== 1 ? 's' : ''}</p>
        <Button size="sm" variant="outline" onClick={() => setShowForm(!showForm)}>
          <Plus className="w-3.5 h-3.5" /> Add follow-up
        </Button>
      </div>

      {showForm && (
        <div className="border border-border rounded-xl p-4 bg-muted/30 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Date & Time *</label>
              <input
                type="datetime-local"
                value={form.followUpDateTime}
                onChange={(e) => setForm({ ...form, followUpDateTime: e.target.value })}
                className={cn(
                  'w-full h-8 text-xs rounded-md border bg-background px-2.5 text-foreground',
                  errors.followUpDateTime ? 'border-destructive' : 'border-border',
                )}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Next follow-up</label>
              <input
                type="date"
                value={form.nextFollowUpDate}
                onChange={(e) => setForm({ ...form, nextFollowUpDate: e.target.value })}
                className="w-full h-8 text-xs rounded-md border border-border bg-background px-2.5 text-foreground"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Feedback *</label>
            <textarea
              rows={3}
              value={form.feedback}
              onChange={(e) => setForm({ ...form, feedback: e.target.value })}
              placeholder="What happened during this follow-up?"
              className={cn(
                'w-full text-xs rounded-md border bg-background px-2.5 py-2 text-foreground resize-none',
                errors.feedback ? 'border-destructive' : 'border-border',
              )}
            />
          </div>
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSubmit} disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {lead.followUps.length === 0 && !showForm && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
            <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
              <Calendar className="w-6 h-6 text-muted-foreground" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">No follow-ups yet</p>
              <p className="text-xs text-muted-foreground mt-0.5">Log your first follow-up to track client contact</p>
            </div>
          </div>
        )}
        {[...lead.followUps].reverse().map((fu) => (
          <div key={fu.id} className="border border-border rounded-xl p-4 bg-card space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Calendar className="w-3.5 h-3.5" />
                {fmtDateTime(fu.followUpDateTime)}
              </div>
              <div className="flex items-center gap-1.5">
                <Avatar name={fu.user.fullName} size="sm" />
                <span className="text-xs text-muted-foreground">{fu.user.fullName}</span>
              </div>
            </div>
            <p className="text-sm text-foreground">{fu.feedback}</p>
            {fu.nextFollowUpDate && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="w-3 h-3" />
                Next: {fmtDate(fu.nextFollowUpDate)}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Tasks Tab ────────────────────────────────────────────────────────────────

interface ActiveUser {
  id: number;
  fullName: string;
  workCode: string | null;
  role: string;
}

function TasksTab({ lead }: { lead: LeadDetail }) {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ taskDetail: '', assignedToId: '', dueDate: '' });
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  const { data: activeUsers = [] } = useQuery<ActiveUser[]>({
    queryKey: ['users', 'active'],
    queryFn: async () => {
      const { data } = await api.get('/users');
      return data;
    },
    enabled: showForm,
  });

  const createMutation = useMutation({
    mutationFn: (body: typeof form) =>
      api.post(`/leads/${lead.id}/tasks`, {
        taskDetail: body.taskDetail,
        assignedToId: Number(body.assignedToId),
        ...(body.dueDate ? { dueDate: body.dueDate } : {}),
      }),
    onSuccess: () => {
      toast.success('Task created');
      qc.invalidateQueries({ queryKey: ['lead', String(lead.id)] });
      setShowForm(false);
      setForm({ taskDetail: '', assignedToId: '', dueDate: '' });
    },
    onError: () => toast.error('Failed to create task'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: number; status: 'Pending' | 'InProgress' | 'Done' }) =>
      api.patch(`/leads/${lead.id}/tasks/${taskId}/status`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['lead', String(lead.id)] }),
    onError: () => toast.error('Failed to update task status'),
  });

  function handleSubmit() {
    const errs: Record<string, boolean> = {};
    if (!form.taskDetail) errs.taskDetail = true;
    if (!form.assignedToId) errs.assignedToId = true;
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    createMutation.mutate(form);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">{lead.tasks.length} task{lead.tasks.length !== 1 ? 's' : ''}</p>
        <Button size="sm" variant="outline" onClick={() => setShowForm(!showForm)}>
          <Plus className="w-3.5 h-3.5" /> Add task
        </Button>
      </div>

      {showForm && (
        <div className="border border-border rounded-xl p-4 bg-muted/30 space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Task detail *</label>
            <textarea
              rows={2}
              value={form.taskDetail}
              onChange={(e) => setForm({ ...form, taskDetail: e.target.value })}
              placeholder="Describe the task..."
              className={cn(
                'w-full text-xs rounded-md border bg-background px-2.5 py-2 text-foreground resize-none',
                errors.taskDetail ? 'border-destructive' : 'border-border',
              )}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Assigned to *</label>
              <select
                value={form.assignedToId}
                onChange={(e) => setForm({ ...form, assignedToId: e.target.value })}
                className={cn(
                  'w-full h-8 text-xs rounded-md border bg-background px-2.5 text-foreground',
                  errors.assignedToId ? 'border-destructive' : 'border-border',
                )}
              >
                <option value="">— Select user —</option>
                {activeUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName}{u.workCode ? ` (${u.workCode})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Due date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full h-8 text-xs rounded-md border border-border bg-background px-2.5 text-foreground"
              />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSubmit} disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {lead.tasks.length === 0 && !showForm && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
            <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-muted-foreground" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">No tasks yet</p>
              <p className="text-xs text-muted-foreground mt-0.5">Create a task to track action items for this lead</p>
            </div>
          </div>
        )}
        {lead.tasks.map((task) => (
          <div key={task.id} className="border border-border rounded-xl p-4 bg-card flex items-start gap-3">
            <button
              className="mt-0.5 shrink-0"
              onClick={() => statusMutation.mutate({ taskId: task.id, status: STATUS_CYCLE[task.status] })}
              title="Cycle status"
            >
              {task.status === 'Done' ? (
                <CheckCircle2 className="w-4 h-4 text-green-500" />
              ) : task.status === 'InProgress' ? (
                <Circle className="w-4 h-4 text-yellow-500" />
              ) : (
                <Circle className="w-4 h-4 text-muted-foreground" />
              )}
            </button>
            <div className="flex-1 min-w-0 space-y-1.5">
              <p className={cn('text-sm text-foreground', task.status === 'Done' && 'line-through text-muted-foreground')}>
                {task.taskDetail}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <StatusBadge status={task.status} />
                <span className="flex items-center gap-1">
                  <User className="w-3 h-3" /> {task.assignedTo.fullName}
                </span>
                {task.dueDate && (
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Due {fmtDate(task.dueDate)}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Meetings Tab ─────────────────────────────────────────────────────────────

function MeetingsTab({ lead }: { lead: LeadDetail }) {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: '',
    meetingDateTime: '',
    meetingType: 'Call' as 'Call' | 'Video' | 'InPerson',
    durationMinutes: '',
    meetingLink: '',
    notes: '',
    assistorNotes: '',
    attendees: '',
  });
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  const mutation = useMutation({
    mutationFn: () =>
      api.post('/meetings', {
        leadId: lead.id,
        title: form.title,
        meetingDateTime: form.meetingDateTime,
        meetingType: form.meetingType,
        ...(form.durationMinutes ? { durationMinutes: Number(form.durationMinutes) } : {}),
        ...(form.meetingLink ? { meetingLink: form.meetingLink } : {}),
        ...(form.notes ? { notes: form.notes } : {}),
        ...(form.assistorNotes ? { assistorNotes: form.assistorNotes } : {}),
        ...(form.attendees
          ? {
              attendees: form.attendees.split(',').map((e) => ({ email: e.trim() })).filter((a) => a.email),
            }
          : {}),
      }),
    onSuccess: () => {
      toast.success('Meeting booked');
      qc.invalidateQueries({ queryKey: ['lead', String(lead.id)] });
      setShowForm(false);
      setForm({ title: '', meetingDateTime: '', meetingType: 'Call', durationMinutes: '', meetingLink: '', notes: '', assistorNotes: '', attendees: '' });
    },
    onError: () => toast.error('Failed to book meeting'),
  });

  function handleSubmit() {
    const errs: Record<string, boolean> = {};
    if (!form.title) errs.title = true;
    if (!form.meetingDateTime) errs.meetingDateTime = true;
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    mutation.mutate();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">{lead.meetings.length} meeting{lead.meetings.length !== 1 ? 's' : ''}</p>
        <Button size="sm" variant="outline" onClick={() => setShowForm(!showForm)}>
          <Plus className="w-3.5 h-3.5" /> Add meeting
        </Button>
      </div>

      {showForm && (
        <div className="border border-border rounded-xl p-4 bg-muted/30 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1 col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Title *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Meeting title"
                className={cn(
                  'w-full h-8 text-xs rounded-md border bg-background px-2.5 text-foreground',
                  errors.title ? 'border-destructive' : 'border-border',
                )}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Date & Time *</label>
              <input
                type="datetime-local"
                value={form.meetingDateTime}
                onChange={(e) => setForm({ ...form, meetingDateTime: e.target.value })}
                className={cn(
                  'w-full h-8 text-xs rounded-md border bg-background px-2.5 text-foreground',
                  errors.meetingDateTime ? 'border-destructive' : 'border-border',
                )}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Type</label>
              <select
                value={form.meetingType}
                onChange={(e) => setForm({ ...form, meetingType: e.target.value as 'Call' | 'Video' | 'InPerson' })}
                className="w-full h-8 text-xs rounded-md border border-border bg-background px-2.5 text-foreground"
              >
                <option value="Call">Call</option>
                <option value="Video">Video</option>
                <option value="InPerson">In Person</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Duration (min)</label>
              <input
                type="number"
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                placeholder="e.g. 30"
                className="w-full h-8 text-xs rounded-md border border-border bg-background px-2.5 text-foreground"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Meeting link</label>
              <input
                type="url"
                value={form.meetingLink}
                onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                placeholder="https://..."
                className="w-full h-8 text-xs rounded-md border border-border bg-background px-2.5 text-foreground"
              />
            </div>
            <div className="space-y-1 col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Attendee emails (comma-separated)</label>
              <input
                type="text"
                value={form.attendees}
                onChange={(e) => setForm({ ...form, attendees: e.target.value })}
                placeholder="alice@example.com, bob@example.com"
                className="w-full h-8 text-xs rounded-md border border-border bg-background px-2.5 text-foreground"
              />
            </div>
            <div className="space-y-1 col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Notes</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full text-xs rounded-md border border-border bg-background px-2.5 py-2 text-foreground resize-none"
              />
            </div>
            <div className="space-y-1 col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Assister Notes</label>
              <textarea
                rows={2}
                value={form.assistorNotes}
                onChange={(e) => setForm({ ...form, assistorNotes: e.target.value })}
                placeholder="Notes from the assister..."
                className="w-full text-xs rounded-md border border-border bg-background px-2.5 py-2 text-foreground resize-none"
              />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSubmit} disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {lead.meetings.length === 0 && !showForm && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
            <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
              <Video className="w-6 h-6 text-muted-foreground" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">No meetings scheduled</p>
              <p className="text-xs text-muted-foreground mt-0.5">Book a meeting to connect with this lead</p>
            </div>
          </div>
        )}
        {lead.meetings.map((m) => (
          <div key={m.id} className="border border-border rounded-xl p-4 bg-card space-y-2.5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5"><MeetingTypeIcon type={m.meetingType} /></div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">{m.title}</p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-1">
                  <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{fmtDateTime(m.meetingDateTime)}</span>
                  {m.durationMinutes && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{m.durationMinutes}m</span>}
                  {m.meetingLink && (
                    <a href={m.meetingLink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-primary hover:underline">
                      <ExternalLink className="w-3 h-3" /> Join
                    </a>
                  )}
                </div>
              </div>
              <Badge variant="secondary" className="text-[10px] shrink-0">{m.meetingType}</Badge>
            </div>
            {m.attendees.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {m.attendees.map((a) => (
                  <span key={a.id} className="text-[10px] bg-muted rounded-md px-2 py-0.5 text-muted-foreground">
                    {a.name ?? a.email}
                  </span>
                ))}
              </div>
            )}
            {m.notes && <p className="text-xs text-muted-foreground">{m.notes}</p>}
            {m.assistorNotes && (
              <div className="text-xs bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-md px-2.5 py-1.5 text-foreground">
                <span className="font-medium text-blue-700 dark:text-blue-400">Assister Notes: </span>{m.assistorNotes}
              </div>
            )}
            {m.outcome && (
              <div className="text-xs bg-muted/50 rounded-md px-2.5 py-1.5 text-foreground">
                <span className="font-medium">Outcome: </span>{m.outcome}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Payments Tab ─────────────────────────────────────────────────────────────

interface PaymentLookup {
  id: number;
  name: string;
  isActive: boolean;
}

function PaymentsTab({ lead }: { lead: LeadDetail }) {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canWrite = user?.role === 'SuperAdmin' || user?.role === 'Manager';
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    paymentStructureId: '',
    paymentMethodId: '',
    amount: '',
    currency: 'USD',
    paymentDate: '',
    dueDate: '',
    isPaid: false,
    memo: '',
  });
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  const { data: structures = [] } = useQuery<PaymentLookup[]>({
    queryKey: ['config', 'payment-structures'],
    queryFn: async () => {
      const { data } = await api.get('/config/payment-structures');
      return data;
    },
    enabled: showForm,
  });

  const { data: methods = [] } = useQuery<PaymentLookup[]>({
    queryKey: ['config', 'payment-methods'],
    queryFn: async () => {
      const { data } = await api.get('/config/payment-methods');
      return data;
    },
    enabled: showForm,
  });

  const mutation = useMutation({
    mutationFn: () =>
      api.post('/payments', {
        leadId: lead.id,
        paymentStructureId: Number(form.paymentStructureId),
        paymentMethodId: Number(form.paymentMethodId),
        amount: Number(form.amount),
        currency: form.currency,
        isPaid: form.isPaid,
        ...(form.paymentDate ? { paymentDate: form.paymentDate } : {}),
        ...(form.dueDate ? { dueDate: form.dueDate } : {}),
        ...(form.memo ? { memo: form.memo } : {}),
      }),
    onSuccess: () => {
      toast.success('Payment added');
      qc.invalidateQueries({ queryKey: ['lead', String(lead.id)] });
      qc.invalidateQueries({ queryKey: ['dashboard-stats'] });
      qc.invalidateQueries({ queryKey: ['payments'] });
      setShowForm(false);
      setForm({ paymentStructureId: '', paymentMethodId: '', amount: '', currency: 'USD', paymentDate: '', dueDate: '', isPaid: false, memo: '' });
    },
    onError: () => toast.error('Failed to add payment'),
  });

  function handleSubmit() {
    const errs: Record<string, boolean> = {};
    if (!form.amount || isNaN(Number(form.amount))) errs.amount = true;
    if (!form.paymentStructureId) errs.paymentStructureId = true;
    if (!form.paymentMethodId) errs.paymentMethodId = true;
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    mutation.mutate();
  }

  const total = lead.payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const paidTotal = lead.payments.filter((p) => p.isPaid).reduce((sum, p) => sum + Number(p.amount), 0);

  const activeStructures = structures.filter((s) => s.isActive);
  const activeMethods = methods.filter((m) => m.isActive);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">{lead.payments.length} payment{lead.payments.length !== 1 ? 's' : ''}</p>
        {canWrite && (
          <Button size="sm" variant="outline" onClick={() => setShowForm(!showForm)}>
            <Plus className="w-3.5 h-3.5" /> Add payment
          </Button>
        )}
      </div>

      {showForm && canWrite && (
        <div className="border border-border rounded-xl p-4 bg-muted/30 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Amount *</label>
              <input
                type="number"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="0.00"
                className={cn(
                  'w-full h-8 text-xs rounded-md border bg-background px-2.5 text-foreground',
                  errors.amount ? 'border-destructive' : 'border-border',
                )}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Currency</label>
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full h-8 text-xs rounded-md border border-border bg-background px-2.5 text-foreground"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="PKR">PKR</option>
                <option value="AED">AED</option>
                <option value="CAD">CAD</option>
                <option value="AUD">AUD</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Payment Structure *</label>
              <select
                value={form.paymentStructureId}
                onChange={(e) => setForm({ ...form, paymentStructureId: e.target.value })}
                className={cn(
                  'w-full h-8 text-xs rounded-md border bg-background px-2.5 text-foreground',
                  errors.paymentStructureId ? 'border-destructive' : 'border-border',
                )}
              >
                <option value="">— Select structure —</option>
                {activeStructures.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Payment Method *</label>
              <select
                value={form.paymentMethodId}
                onChange={(e) => setForm({ ...form, paymentMethodId: e.target.value })}
                className={cn(
                  'w-full h-8 text-xs rounded-md border bg-background px-2.5 text-foreground',
                  errors.paymentMethodId ? 'border-destructive' : 'border-border',
                )}
              >
                <option value="">— Select method —</option>
                {activeMethods.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Payment date</label>
              <input
                type="date"
                value={form.paymentDate}
                onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
                className="w-full h-8 text-xs rounded-md border border-border bg-background px-2.5 text-foreground"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Due date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full h-8 text-xs rounded-md border border-border bg-background px-2.5 text-foreground"
              />
            </div>
            <div className="space-y-1 col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Memo</label>
              <input
                type="text"
                value={form.memo}
                onChange={(e) => setForm({ ...form, memo: e.target.value })}
                placeholder="Optional note"
                className="w-full h-8 text-xs rounded-md border border-border bg-background px-2.5 text-foreground"
              />
            </div>
            <div className="col-span-2 flex items-center gap-2">
              <input
                type="checkbox"
                id="isPaid"
                checked={form.isPaid}
                onChange={(e) => setForm({ ...form, isPaid: e.target.checked })}
                className="rounded border-border"
              />
              <label htmlFor="isPaid" className="text-xs text-foreground">Mark as paid</label>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSubmit} disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {lead.payments.length === 0 && !showForm && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
            <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-muted-foreground" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">No payments recorded</p>
              <p className="text-xs text-muted-foreground mt-0.5">Add a payment once the deal is agreed</p>
            </div>
          </div>
        )}
        {lead.payments.map((p) => (
          <div key={p.id} className="border border-border rounded-xl p-4 bg-card flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">{Number(p.amount).toLocaleString()}</span>
                <Badge variant="secondary" className="text-[10px]">{p.currency}</Badge>
                {p.isPaid
                  ? <Badge className="bg-green-500/15 text-green-700 dark:text-green-400 border-0 text-[10px]">Paid</Badge>
                  : <Badge variant="outline" className="text-[10px]">Unpaid</Badge>
                }
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span>{p.paymentStructure.name}</span>
                <span>·</span>
                <span>{p.paymentMethod.name}</span>
                {p.paymentDate && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{fmtDate(p.paymentDate)}</span>}
                {p.dueDate && <span>Due {fmtDate(p.dueDate)}</span>}
              </div>
              {p.memo && <p className="text-xs text-muted-foreground">{p.memo}</p>}
            </div>
            {p.paidOn && <p className="text-xs text-muted-foreground shrink-0">Paid {fmtDate(p.paidOn)}</p>}
          </div>
        ))}
      </div>

      {lead.payments.length > 0 && (
        <div className="border-t border-border pt-4 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Total</span>
          <div className="text-right">
            <p className="text-sm font-semibold text-foreground">{total.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">{paidTotal.toLocaleString()} paid</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Stage History Tab ────────────────────────────────────────────────────────

function StageHistoryTab({ lead }: { lead: LeadDetail }) {
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium text-foreground">{lead.stageHistory.length} stage change{lead.stageHistory.length !== 1 ? 's' : ''}</p>
      {lead.stageHistory.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
          <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
            <Clock className="w-6 h-6 text-muted-foreground" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">No stage changes yet</p>
            <p className="text-xs text-muted-foreground mt-0.5">Pipeline moves will appear here as this lead progresses</p>
          </div>
        </div>
      )}
      <div className="relative">
        {lead.stageHistory.map((h, i) => (
          <div key={h.id} className="flex gap-4">
            <div className="flex flex-col items-center">
              <div className="w-3 h-3 rounded-full shrink-0 mt-1" style={{ backgroundColor: h.toStage.bgColor }} />
              {i < lead.stageHistory.length - 1 && <div className="w-px flex-1 bg-border mt-1 mb-1" />}
            </div>
            <div className={cn('pb-5', i === lead.stageHistory.length - 1 && 'pb-0')}>
              <div className="flex items-center gap-2 flex-wrap">
                {h.fromStage && (
                  <>
                    <span className="text-xs text-muted-foreground">{h.fromStage.name}</span>
                    <span className="text-xs text-muted-foreground">→</span>
                  </>
                )}
                <span className="text-xs font-medium text-foreground">{h.toStage.name}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
                <span>{h.changedBy.fullName}</span>
                <span>·</span>
                <span>{fmtDateTime(h.changedOn)}</span>
              </div>
              {h.notes && <p className="text-xs text-muted-foreground mt-1 bg-muted/50 rounded-md px-2.5 py-1.5">{h.notes}</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Loading Skeleton ─────────────────────────────────────────────────────────

function LoadingSkeleton() {
  return (
    <div className="flex h-full">
      <div className="w-80 shrink-0 border-r border-border bg-muted/20 p-5 space-y-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-4 bg-muted rounded animate-pulse" style={{ width: `${60 + i * 8}%` }} />
        ))}
      </div>
      <div className="flex-1 p-6 space-y-4">
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-8 w-24 bg-muted rounded animate-pulse" />)}
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-24 bg-muted rounded-xl animate-pulse" />)}
        </div>
      </div>
    </div>
  );
}

// ─── Quotations Tab ───────────────────────────────────────────────────────────

interface QuotationSummary {
  id: number;
  quotationNumber: string;
  status: string;
  currency: string;
  totalAmount: string;
  validUntil: string | null;
  createdOn: string;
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

const Q_STATUS: Record<string, { cls: string }> = {
  Draft:    { cls: 'bg-zinc-500/15 text-zinc-400' },
  Sent:     { cls: 'bg-blue-500/15 text-blue-400' },
  Accepted: { cls: 'bg-emerald-500/15 text-emerald-400' },
  Rejected: { cls: 'bg-red-500/15 text-red-400' },
  Expired:  { cls: 'bg-amber-500/15 text-amber-400' },
  Cancelled:{ cls: 'bg-zinc-500/10 text-zinc-500' },
};

function QuotationsTab({ lead }: { lead: LeadDetail }) {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const canManage = user?.role === 'SuperAdmin' || user?.role === 'Manager';
  const [showForm, setShowForm] = useState(false);
  const [editQ, setEditQ] = useState<QuotationSummary | null>(null);

  const { data: quotations = [], isLoading } = useQuery<QuotationSummary[]>({
    queryKey: ['lead-quotations', lead.id],
    queryFn: async () => { const res = await api.get(`/quotations?leadId=${lead.id}`); return res.data; },
  });

  const sendMutation = useMutation({
    mutationFn: async (id: number) => { const res = await api.post(`/quotations/${id}/send`, {}); return res.data; },
    onSuccess: () => { toast.success('Quotation sent'); qc.invalidateQueries({ queryKey: ['lead-quotations', lead.id] }); },
    onError: () => toast.error('Failed to send'),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => { const res = await api.patch(`/quotations/${id}/status`, { status }); return res.data; },
    onSuccess: (_, { status }) => { toast.success(`Marked as ${status}`); qc.invalidateQueries({ queryKey: ['lead-quotations', lead.id] }); },
    onError: () => toast.error('Failed to update status'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => { const res = await api.delete(`/quotations/${id}`); return res.data; },
    onSuccess: () => { toast.success('Deleted'); qc.invalidateQueries({ queryKey: ['lead-quotations', lead.id] }); },
    onError: () => toast.error('Failed to delete'),
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">
          {quotations.length} quotation{quotations.length !== 1 ? 's' : ''}
        </p>
        <button
          onClick={() => { setEditQ(null); setShowForm(true); }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> New Quotation
        </button>
      </div>

      {isLoading ? (
        <p className="text-xs text-muted-foreground py-4 text-center">Loading…</p>
      ) : quotations.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 gap-2 text-center">
          <FileText className="w-8 h-8 text-muted-foreground/30" />
          <p className="text-sm font-medium text-muted-foreground">No quotations yet</p>
          <p className="text-xs text-muted-foreground/60">Create a quotation for this lead</p>
        </div>
      ) : (
        <div className="space-y-2">
          {quotations.map((q) => (
            <div key={q.id} className="flex items-center gap-4 px-4 py-3 rounded-xl bg-card border border-border/30 hover:border-border/60 transition-colors">
              <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground font-mono">{q.quotationNumber}</p>
                <p className="text-xs text-muted-foreground mt-0.5">by {q.createdBy.fullName}</p>
              </div>
              <span className={cn('text-[11px] font-medium px-2 py-0.5 rounded-full', Q_STATUS[q.status]?.cls ?? 'bg-zinc-500/10 text-zinc-400')}>
                {q.status}
              </span>
              <span className="text-xs font-semibold text-foreground tabular-nums">
                {q.currency} {parseFloat(q.totalAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
              <div className="flex items-center gap-1">
                <button title="Edit" onClick={() => { setEditQ(q); setShowForm(true); }} disabled={q.status !== 'Draft'} className="p-1.5 rounded-md text-muted-foreground hover:bg-muted/60 transition-colors disabled:opacity-30">
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                {q.status === 'Draft' && (
                  <button title="Send" onClick={() => sendMutation.mutate(q.id)} className="p-1.5 rounded-md text-muted-foreground hover:bg-muted/60 transition-colors">
                    <Send className="w-3.5 h-3.5" />
                  </button>
                )}
                {canManage && q.status === 'Sent' && (
                  <>
                    <button title="Accept" onClick={() => statusMutation.mutate({ id: q.id, status: 'Accepted' })} className="p-1.5 rounded-md text-emerald-400 hover:bg-emerald-500/10 transition-colors">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>
                    <button title="Reject" onClick={() => statusMutation.mutate({ id: q.id, status: 'Rejected' })} className="p-1.5 rounded-md text-red-400 hover:bg-red-500/10 transition-colors">
                      <XCircle className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                {canManage && q.status === 'Draft' && (
                  <button title="Delete" onClick={() => confirmToast({
                    title: 'Delete this quotation?',
                    description: 'This cannot be undone.',
                    confirmLabel: 'Delete',
                    destructive: true,
                    onConfirm: () => deleteMutation.mutate(q.id),
                  })} className="p-1.5 rounded-md text-red-400 hover:bg-red-500/10 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <QuotationForm
          initial={editQ ? {
            ...editQ,
            lead: { id: lead.id, title: lead.title },
            taxPercent: null,
            discount: '0',
            notes: null,
            termsConditions: null,
          } : undefined}
          defaultLeadId={lead.id}
          onClose={() => { setShowForm(false); setEditQ(null); }}
          onSaved={() => {
            setShowForm(false);
            setEditQ(null);
            qc.invalidateQueries({ queryKey: ['lead-quotations', lead.id] });
          }}
        />
      )}
    </div>
  );
}

// ─── Activities Tab ───────────────────────────────────────────────────────────

interface Activity {
  type: string;
  date: string;
  data: Record<string, unknown>;
}

const ACTIVITY_COLORS: Record<string, string> = {
  Created:     'bg-sky-500',
  FollowUp:    'bg-blue-500',
  Meeting:     'bg-violet-500',
  Payment:     'bg-emerald-500',
  Quotation:   'bg-amber-500',
  StageChange: 'bg-primary',
  Task:        'bg-zinc-500',
  Contract:    'bg-fuchsia-500',
  Invoice:     'bg-teal-500',
  Attachment:  'bg-orange-500',
  Assignment:  'bg-rose-500',
};

const ACTIVITY_LABELS: Record<string, string> = {
  Created:     'Lead created',
  FollowUp:    'Follow-up added',
  Meeting:     'Meeting scheduled',
  Payment:     'Payment recorded',
  Quotation:   'Quotation created',
  StageChange: 'Stage changed',
  Task:        'Task assigned',
  Contract:    'Proposal created',
  Invoice:     'Invoice created',
  Attachment:  'File uploaded',
  Assignment:  'Team assignment',
};

function fmtShortDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtShortDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function fmtMoney(amount: unknown, currency: unknown): string {
  const c = currency ? String(currency) : 'USD';
  const n = Number(amount ?? 0);
  return `${n.toLocaleString()} ${c}`;
}

function activityDescription(activity: Activity): string {
  const d = activity.data as Record<string, unknown>;
  switch (activity.type) {
    case 'Created': {
      const by = (d.createdBy as { fullName?: string } | null)?.fullName ?? 'someone';
      return `Added by ${by}`;
    }

    case 'FollowUp': {
      const by = (d.user as { fullName?: string } | null)?.fullName;
      const when = fmtShortDate(d.followUpDateTime as string | undefined);
      const feedback = d.feedback ? String(d.feedback) : 'no notes';
      return `${by ? `${by} logged a follow-up` : 'Follow-up logged'}${when ? ` on ${when}` : ''} — "${feedback.slice(0, 120)}${feedback.length > 120 ? '…' : ''}"`;
    }

    case 'Meeting': {
      const by = (d.bookedBy as { fullName?: string } | null)?.fullName ?? 'someone';
      const when = fmtShortDateTime(d.meetingDateTime as string | undefined);
      const type = d.meetingType ? String(d.meetingType) : 'Meeting';
      const title = d.title ? ` "${String(d.title)}"` : '';
      return `${by} scheduled a ${type.toLowerCase()} meeting${title}${when ? ` for ${when}` : ''}`;
    }

    case 'Payment': {
      const by = (d.createdBy as { fullName?: string } | null)?.fullName ?? 'someone';
      const money = fmtMoney(d.amount, d.currency);
      const status = d.isPaid ? 'marked as Paid' : 'recorded as Pending';
      return `${by} ${status} a ${money} payment`;
    }

    case 'Quotation': {
      const by = (d.createdBy as { fullName?: string } | null)?.fullName ?? 'someone';
      const num = d.quotationNumber ? String(d.quotationNumber) : '(no number)';
      const status = d.status ? String(d.status) : 'Draft';
      const money = d.totalAmount ? ` for ${fmtMoney(d.totalAmount, d.currency)}` : '';
      return `${by} created quotation ${num}${money} — ${status}`;
    }

    case 'StageChange': {
      const by = (d.changedBy as { fullName?: string } | null)?.fullName ?? 'someone';
      const from = (d.fromStage as { name: string } | null)?.name ?? 'Start';
      const to = (d.toStage as { name: string })?.name ?? 'Unknown';
      const notes = d.notes ? ` — "${String(d.notes).slice(0, 80)}"` : '';
      return `${by} moved the lead from ${from} → ${to}${notes}`;
    }

    case 'Task': {
      const to = (d.assignedTo as { fullName?: string } | null)?.fullName ?? 'someone';
      const detail = d.taskDetail ? String(d.taskDetail) : 'a task';
      const status = d.status ? String(d.status) : 'Pending';
      const due = fmtShortDate(d.dueDate as string | undefined);
      return `Assigned to ${to}: "${detail.slice(0, 100)}"${due ? ` (due ${due})` : ''} — ${status}`;
    }

    case 'Contract': {
      const by = (d.createdBy as { fullName?: string } | null)?.fullName ?? 'someone';
      const num = d.contractNumber ? String(d.contractNumber) : '(no number)';
      const status = d.status ? String(d.status) : 'Draft';
      const money = d.value ? ` for ${fmtMoney(d.value, d.currency)}` : '';
      return `${by} created proposal ${num}${money} — ${status}`;
    }

    case 'Invoice': {
      const by = (d.createdBy as { fullName?: string } | null)?.fullName ?? 'someone';
      const num = d.invoiceNumber ? String(d.invoiceNumber) : '(no number)';
      const status = d.status ? String(d.status) : 'Draft';
      const money = d.totalAmount ? ` for ${fmtMoney(d.totalAmount, d.currency)}` : '';
      return `${by} issued invoice ${num}${money} — ${status}`;
    }

    case 'Attachment': {
      const by = (d.uploadedBy as { fullName?: string } | null)?.fullName ?? 'someone';
      const name = d.originalName ? String(d.originalName) : 'a file';
      const size = d.fileSizeKb ? ` (${d.fileSizeKb} KB)` : '';
      return `${by} uploaded "${name}"${size}`;
    }

    case 'Assignment': {
      const to = (d.assignedTo as { fullName?: string } | null)?.fullName ?? 'someone';
      const by = (d.assignedBy as { fullName?: string } | null)?.fullName ?? 'someone';
      const role = d.assignedRole ? String(d.assignedRole) : 'Agent';
      return `${to} was assigned as ${role} by ${by}`;
    }

    default:
      return JSON.stringify(d).slice(0, 80);
  }
}

// ─── Attachments Tab ─────────────────────────────────────────────────────────

interface Attachment {
  id: number;
  fileName: string;
  originalName: string;
  fileType: string;
  fileSizeKb: number;
  uploadedOn: string;
  uploadedBy: { id: number; fullName: string };
}

function AttachmentsTab({ lead }: { lead: LeadDetail }) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const { data: attachments = [], isLoading } = useQuery<Attachment[]>({
    queryKey: ['lead-attachments', lead.id],
    queryFn: async () => {
      const res = await api.get(`/leads/${lead.id}/attachments`);
      return res.data;
    },
  });

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    setUploading(true);
    try {
      await api.post(`/leads/${lead.id}/attachments`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      qc.invalidateQueries({ queryKey: ['lead-attachments', lead.id] });
    } catch {
      // toast shown by axios interceptor
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handleDelete(id: number, name: string) {
    confirmToast({
      title: `Delete "${name}"?`,
      description: 'This file will be permanently removed.',
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: async () => {
        try {
          await api.delete(`/leads/${lead.id}/attachments/${id}`);
          qc.invalidateQueries({ queryKey: ['lead-attachments', lead.id] });
          toast.success('File deleted');
        } catch {
          toast.error('Failed to delete file');
        }
      },
    });
  }

  function formatSize(kb: number) {
    return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">{attachments.length} file{attachments.length !== 1 ? 's' : ''}</p>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5" />
          {uploading ? 'Uploading…' : 'Upload File'}
        </button>
        <input ref={fileInputRef} type="file" className="hidden" onChange={handleUpload} />
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : attachments.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Paperclip className="w-8 h-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm">No files attached yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {attachments.map((att) => (
            <div key={att.id} className="flex items-center gap-3 bg-muted/20 rounded-lg p-3 border border-border">
              <Paperclip className="w-4 h-4 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{att.originalName}</p>
                <p className="text-xs text-muted-foreground">
                  {formatSize(att.fileSizeKb)} · {att.uploadedBy.fullName} · {new Date(att.uploadedOn).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/leads/${lead.id}/attachments/${att.id}/download`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-muted-foreground hover:text-primary"
                  title="Download"
                >
                  <Download className="w-4 h-4" />
                </a>
                <button
                  onClick={() => handleDelete(att.id, att.originalName)}
                  className="text-muted-foreground hover:text-red-400"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ActivitiesTab({ lead }: { lead: LeadDetail }) {
  const { data: activities = [], isLoading } = useQuery<Activity[]>({
    queryKey: ['lead-activities', lead.id],
    queryFn: async () => {
      const res = await api.get(`/leads/${lead.id}/activities`);
      return res.data;
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
        Loading history…
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
        <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
          <Clock className="w-6 h-6 text-muted-foreground" strokeWidth={1.5} />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">No history yet</p>
          <p className="text-xs text-muted-foreground mt-0.5">All activity for this lead will appear here</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <p className="text-sm font-medium text-foreground mb-4">
        {activities.length} event{activities.length !== 1 ? 's' : ''}
      </p>
      <div className="relative">
        {activities.map((a, i) => (
          <div key={i} className="flex gap-4">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  'w-2.5 h-2.5 rounded-full shrink-0 mt-1',
                  ACTIVITY_COLORS[a.type] ?? 'bg-zinc-500',
                )}
              />
              {i < activities.length - 1 && (
                <div className="w-px flex-1 bg-border/50 mt-1 mb-1" />
              )}
            </div>
            <div className={cn('pb-5 flex-1 min-w-0', i === activities.length - 1 && 'pb-0')}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-medium text-foreground">{ACTIVITY_LABELS[a.type] ?? a.type}</span>
                <span className="text-[11px] text-muted-foreground shrink-0">
                  {fmtDateTime(a.date)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                {activityDescription(a)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const TABS: { id: TabId; label: string }[] = [
  { id: 'activities',  label: 'History' },
  { id: 'followups',   label: 'Follow-ups' },
  { id: 'quotations',  label: 'Quotations' },
  { id: 'tasks',       label: 'Tasks' },
  { id: 'meetings',    label: 'Meetings' },
  { id: 'payments',    label: 'Payments' },
  { id: 'history',     label: 'Stage History' },
  { id: 'attachments', label: 'Files' },
];

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabId>('activities');
  const [editOpen, setEditOpen] = useState(false);

  const { data: lead, isLoading, isError } = useQuery({
    queryKey: ['lead', id],
    queryFn: async () => {
      const { data } = await api.get<LeadDetail>(`/leads/${id}`);
      return data;
    },
    enabled: !!id,
  });

  if (isLoading) return <LoadingSkeleton />;

  if (isError || !lead) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4">
        <AlertCircle className="w-8 h-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Failed to load lead</p>
        <Button variant="outline" size="sm" onClick={() => router.push('/leads')}>
          <ChevronLeft className="w-3.5 h-3.5" /> Back to leads
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-6 py-3 border-b border-border shrink-0">
        <button
          onClick={() => router.push('/leads')}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Leads
        </button>
        <span className="text-muted-foreground/40">/</span>
        <span className="text-xs text-foreground font-medium truncate max-w-xs">{lead.title}</span>
      </div>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden">
        <LeadSidebar
          lead={lead}
          onEdit={() => setEditOpen(true)}
          onRefresh={() => queryClient.invalidateQueries({ queryKey: ['lead', id] })}
        />

        {/* Right panel */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Tab bar */}
          <div className="flex items-center gap-0.5 px-6 pt-4 pb-0 border-b border-border shrink-0">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'px-3.5 py-2 text-xs font-medium rounded-t-md transition-colors border-b-2',
                  activeTab === tab.id
                    ? 'border-primary text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto p-6">
            {activeTab === 'activities'  && <ActivitiesTab lead={lead} />}
            {activeTab === 'followups'   && <FollowUpsTab lead={lead} />}
            {activeTab === 'quotations'  && <QuotationsTab lead={lead} />}
            {activeTab === 'tasks'       && <TasksTab lead={lead} />}
            {activeTab === 'meetings'    && <MeetingsTab lead={lead} />}
            {activeTab === 'payments'    && <PaymentsTab lead={lead} />}
            {activeTab === 'history'     && <StageHistoryTab lead={lead} />}
            {activeTab === 'attachments' && <AttachmentsTab lead={lead} />}
          </div>
        </div>
      </div>

      <EditLeadDrawer
        lead={lead}
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSuccess={() => {
          setEditOpen(false);
          queryClient.invalidateQueries({ queryKey: ['lead', id] });
        }}
      />
    </div>
  );
}
