'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { X, ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CrmSource, CrmService, CrmDepartment, CrmTeam } from '@/types';

interface BidProfile {
  id: number;
  profileName: string;
  platform: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface FormState {
  title: string;
  sourceId: string;
  departmentId: string;
  teamId: string;
  bidProfileId: string;
  serviceIds: number[];
  billingType: '' | 'HOURLY' | 'FIXED';
  hourlyRate: string;
  fixedPrice: string;
  priority: '' | 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW';
  status: '' | 'Contacted' | 'Interested' | 'FollowUp' | 'ProposalSent';
  clientName: string;
  companyName: string;
  clientEmail: string;
  clientPhone: string;
  clientLocation: string;
  jobUrl: string;
  proposalUrl: string;
  linkedinUrl: string;
  chatLink: string;
  description: string;
  connectsUsed: string;
}

const INITIAL_FORM: FormState = {
  title: '',
  sourceId: '',
  departmentId: '',
  teamId: '',
  bidProfileId: '',
  serviceIds: [],
  billingType: '',
  hourlyRate: '',
  fixedPrice: '',
  priority: '',
  status: '',
  clientName: '',
  companyName: '',
  clientEmail: '',
  clientPhone: '',
  clientLocation: '',
  jobUrl: '',
  proposalUrl: '',
  linkedinUrl: '',
  chatLink: '',
  description: '',
  connectsUsed: '',
};

export default function NewLeadModal({ open, onClose, onSuccess }: Props) {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, boolean>>>({});
  const [showUrls, setShowUrls] = useState(false);

  const { data: sources = [] } = useQuery({
    queryKey: ['config', 'sources'],
    queryFn: async () => {
      const res = await api.get<CrmSource[]>('/config/sources');
      return res.data;
    },
    enabled: open,
  });

  const { data: services = [] } = useQuery({
    queryKey: ['config', 'services'],
    queryFn: async () => {
      const res = await api.get<CrmService[]>('/config/services');
      return res.data;
    },
    enabled: open,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => {
      const res = await api.get<CrmDepartment[]>('/departments');
      return res.data;
    },
    enabled: open,
  });

  const { data: teams = [] } = useQuery({
    queryKey: ['teams', form.departmentId],
    queryFn: async () => {
      const params = form.departmentId ? `?departmentId=${form.departmentId}` : '';
      const res = await api.get<CrmTeam[]>(`/teams${params}`);
      return res.data;
    },
    enabled: open && !!form.departmentId,
  });

  const { data: bidProfiles = [] } = useQuery({
    queryKey: ['bid-profiles'],
    queryFn: async () => {
      const res = await api.get<BidProfile[]>('/bid-profiles');
      return res.data;
    },
    enabled: open,
  });

  useEffect(() => {
    if (!open) {
      setForm(INITIAL_FORM);
      setErrors({});
      setShowUrls(false);
    }
  }, [open]);

  useEffect(() => {
    if (form.departmentId) {
      setForm((f) => ({ ...f, teamId: '' }));
    }
  }, [form.departmentId]);

  const selectedSource = sources.find((s) => String(s.id) === form.sourceId);
  const showConnects = !!selectedSource?.hasConnects;

  const servicesByCategory = services.reduce<Record<string, CrmService[]>>((acc, s) => {
    if (!acc[s.category]) acc[s.category] = [];
    acc[s.category].push(s);
    return acc;
  }, {});

  const mutation = useMutation({
    mutationFn: () =>
      api.post('/leads', {
        title: form.title,
        sourceId: Number(form.sourceId),
        departmentId: Number(form.departmentId),
        teamId: Number(form.teamId),
        ...(form.bidProfileId ? { bidProfileId: Number(form.bidProfileId) } : {}),
        ...(form.serviceIds.length ? { serviceIds: form.serviceIds } : {}),
        ...(form.billingType ? { billingType: form.billingType } : {}),
        ...(form.billingType === 'HOURLY' && form.hourlyRate ? { hourlyRate: Number(form.hourlyRate) } : {}),
        ...(form.billingType === 'FIXED' && form.fixedPrice ? { fixedPrice: Number(form.fixedPrice) } : {}),
        ...(form.priority ? { priority: form.priority } : {}),
        ...(form.status ? { status: form.status } : {}),
        ...(form.clientName ? { clientName: form.clientName } : {}),
        ...(form.companyName ? { companyName: form.companyName } : {}),
        ...(form.clientEmail ? { clientEmail: form.clientEmail } : {}),
        ...(form.clientPhone ? { clientPhone: form.clientPhone } : {}),
        ...(form.clientLocation ? { clientLocation: form.clientLocation } : {}),
        ...(form.jobUrl ? { jobUrl: form.jobUrl } : {}),
        ...(form.proposalUrl ? { proposalUrl: form.proposalUrl } : {}),
        ...(form.linkedinUrl ? { linkedinUrl: form.linkedinUrl } : {}),
        ...(form.chatLink ? { chatLink: form.chatLink } : {}),
        ...(form.description ? { description: form.description } : {}),
        ...(showConnects && form.connectsUsed ? { connectsUsed: Number(form.connectsUsed) } : {}),
      }),
    onSuccess: () => {
      toast.success('Lead created');
      onSuccess();
    },
    onError: () => toast.error('Failed to create lead'),
  });

  function handleSubmit() {
    const errs: Partial<Record<keyof FormState, boolean>> = {};
    if (!form.title.trim()) errs.title = true;
    if (!form.sourceId) errs.sourceId = true;
    if (!form.departmentId) errs.departmentId = true;
    if (!form.teamId) errs.teamId = true;
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    mutation.mutate();
  }

  function toggleService(id: number) {
    setForm((f) => ({
      ...f,
      serviceIds: f.serviceIds.includes(id)
        ? f.serviceIds.filter((s) => s !== id)
        : [...f.serviceIds, id],
    }));
  }

  function set(key: keyof FormState) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setForm((f) => ({ ...f, [key]: e.target.value }));
      if (errors[key]) setErrors((err) => ({ ...err, [key]: false }));
    };
  }

  if (!open) return null;

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/40 z-40 transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-[560px] bg-background border-l border-border z-50 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div>
            <h2 className="text-sm font-semibold text-foreground">New Lead</h2>
            <p className="text-[11px] text-muted-foreground mt-0.5">Stage is auto-set to "New Lead"</p>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

          {/* Title */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">Title <span className="text-destructive">*</span></label>
            <input
              type="text"
              value={form.title}
              onChange={set('title')}
              placeholder="e.g. Web Development Project — Acme Corp"
              className={cn(
                'w-full h-9 text-sm rounded-lg border bg-background px-3 text-foreground placeholder:text-muted-foreground/50',
                errors.title ? 'border-destructive ring-1 ring-destructive/30' : 'border-border focus:border-ring focus:ring-1 focus:ring-ring/30',
              )}
            />
          </div>

          {/* Source + Priority */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Source <span className="text-destructive">*</span></label>
              <select
                value={form.sourceId}
                onChange={set('sourceId')}
                className={cn(
                  'w-full h-9 text-sm rounded-lg border bg-background px-3 text-foreground',
                  errors.sourceId ? 'border-destructive ring-1 ring-destructive/30' : 'border-border',
                )}
              >
                <option value="">Select source</option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Priority</label>
              <select
                value={form.priority}
                onChange={set('priority')}
                className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground"
              >
                <option value="">No priority</option>
                <option value="URGENT">Urgent</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>
          </div>

          {/* Status */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">Status</label>
            <select
              value={form.status}
              onChange={set('status')}
              className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground"
            >
              <option value="">No status</option>
              <option value="Contacted">Contacted</option>
              <option value="Interested">Interested</option>
              <option value="FollowUp">Follow Up</option>
              <option value="ProposalSent">Proposal Sent</option>
            </select>
          </div>

          {/* Department + Team */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Department <span className="text-destructive">*</span></label>
              <select
                value={form.departmentId}
                onChange={set('departmentId')}
                className={cn(
                  'w-full h-9 text-sm rounded-lg border bg-background px-3 text-foreground',
                  errors.departmentId ? 'border-destructive ring-1 ring-destructive/30' : 'border-border',
                )}
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Team <span className="text-destructive">*</span></label>
              <select
                value={form.teamId}
                onChange={set('teamId')}
                disabled={!form.departmentId}
                className={cn(
                  'w-full h-9 text-sm rounded-lg border bg-background px-3 text-foreground disabled:opacity-50',
                  errors.teamId ? 'border-destructive ring-1 ring-destructive/30' : 'border-border',
                )}
              >
                <option value="">Select team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Bid Profile */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">Bid Profile</label>
            <select
              value={form.bidProfileId}
              onChange={set('bidProfileId')}
              className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground"
            >
              <option value="">Select bid profile (optional)</option>
              {bidProfiles.map((bp) => (
                <option key={bp.id} value={bp.id}>{bp.profileName} — {bp.platform}</option>
              ))}
            </select>
          </div>

          {/* Billing Type */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-foreground">Billing Type</label>
            <div className="flex gap-2">
              {(['', 'HOURLY', 'FIXED'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, billingType: type, hourlyRate: '', fixedPrice: '' }))}
                  className={cn(
                    'px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors',
                    form.billingType === type
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted',
                  )}
                >
                  {type === '' ? 'None' : type === 'HOURLY' ? 'Hourly' : 'Fixed'}
                </button>
              ))}
            </div>
            {form.billingType === 'HOURLY' && (
              <div className="space-y-1.5 mt-2">
                <label className="text-xs font-medium text-foreground">Hourly Rate (USD)</label>
                <input
                  type="number"
                  value={form.hourlyRate}
                  onChange={set('hourlyRate')}
                  placeholder="e.g. 50"
                  className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground"
                />
              </div>
            )}
            {form.billingType === 'FIXED' && (
              <div className="space-y-1.5 mt-2">
                <label className="text-xs font-medium text-foreground">Fixed Price (USD)</label>
                <input
                  type="number"
                  value={form.fixedPrice}
                  onChange={set('fixedPrice')}
                  placeholder="e.g. 5000"
                  className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground"
                />
              </div>
            )}
          </div>

          {/* Connects used (conditional) */}
          {showConnects && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Connects Used</label>
              <input
                type="number"
                value={form.connectsUsed}
                onChange={set('connectsUsed')}
                placeholder="e.g. 6"
                className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground"
              />
            </div>
          )}

          {/* Services */}
          {services.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">Services</label>
              <div className="border border-border rounded-lg max-h-52 overflow-y-auto divide-y divide-border">
                {Object.entries(servicesByCategory).map(([category, svcs]) => (
                  <div key={category}>
                    <div className="px-3 py-1.5 bg-muted/40 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                      {category}
                    </div>
                    {svcs.map((s) => (
                      <label key={s.id} className="flex items-center gap-2.5 px-3 py-2 hover:bg-muted/30 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.serviceIds.includes(s.id)}
                          onChange={() => toggleService(s.id)}
                          className="rounded border-border text-primary"
                        />
                        <span className="text-xs text-foreground">{s.name}</span>
                      </label>
                    ))}
                  </div>
                ))}
              </div>
              {form.serviceIds.length > 0 && (
                <p className="text-[11px] text-muted-foreground">{form.serviceIds.length} selected</p>
              )}
            </div>
          )}

          {/* Client info */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Client Info</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Client Name</label>
                <input type="text" value={form.clientName} onChange={set('clientName')} placeholder="Jane Doe" className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Company Name</label>
                <input type="text" value={form.companyName} onChange={set('companyName')} placeholder="Acme Corp" className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Email</label>
                <input type="email" value={form.clientEmail} onChange={set('clientEmail')} placeholder="jane@acme.com" className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Phone</label>
                <input type="tel" value={form.clientPhone} onChange={set('clientPhone')} placeholder="+1 555 000 0000" className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
              <div className="col-span-2 space-y-1.5">
                <label className="text-xs font-medium text-foreground">Location</label>
                <input type="text" value={form.clientLocation} onChange={set('clientLocation')} placeholder="New York, USA" className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
              </div>
            </div>
          </div>

          {/* URLs (collapsible) */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setShowUrls(!showUrls)}
              className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
            >
              {showUrls ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              URLs
            </button>
            {showUrls && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Job URL</label>
                  <input type="url" value={form.jobUrl} onChange={set('jobUrl')} placeholder="https://..." className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Proposal URL</label>
                  <input type="url" value={form.proposalUrl} onChange={set('proposalUrl')} placeholder="https://..." className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">LinkedIn URL</label>
                  <input type="url" value={form.linkedinUrl} onChange={set('linkedinUrl')} placeholder="https://linkedin.com/..." className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Chat Link</label>
                  <input type="url" value={form.chatLink} onChange={set('chatLink')} placeholder="https://..." className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground placeholder:text-muted-foreground/50" />
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">Description</label>
            <textarea
              rows={4}
              value={form.description}
              onChange={set('description')}
              placeholder="Add context about this lead..."
              className="w-full text-sm rounded-lg border border-border bg-background px-3 py-2.5 text-foreground placeholder:text-muted-foreground/50 resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border shrink-0">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSubmit} disabled={mutation.isPending}>
            {mutation.isPending ? 'Creating…' : 'Create Lead'}
          </Button>
        </div>
      </div>
    </>
  );
}
