'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Plus,
  Pencil,
  Eye,
  EyeOff,
  Check,
  X,
  Layers,
  Globe,
  Briefcase,
  CreditCard,
  Wallet,
} from 'lucide-react';
import type {
  CrmPipelineStage,
  CrmSource,
  CrmService,
} from '@/types';

// ─── Extra config types ────────────────────────────────────────────────────────

interface CrmPaymentStructure {
  id: number;
  name: string;
  isActive: boolean;
}

interface CrmPaymentMethod {
  id: number;
  name: string;
  isActive: boolean;
}

// ─── Section type ──────────────────────────────────────────────────────────────

type Section =
  | 'stages'
  | 'sources'
  | 'services'
  | 'payment-structures'
  | 'payment-methods';

const NAV_ITEMS: { id: Section; label: string; icon: React.ReactNode }[] = [
  { id: 'stages', label: 'Pipeline Stages', icon: <Layers className="w-4 h-4" /> },
  { id: 'sources', label: 'Sources', icon: <Globe className="w-4 h-4" /> },
  { id: 'services', label: 'Services', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'payment-structures', label: 'Payment Structures', icon: <CreditCard className="w-4 h-4" /> },
  { id: 'payment-methods', label: 'Payment Methods', icon: <Wallet className="w-4 h-4" /> },
];

// ─── Shared helpers ────────────────────────────────────────────────────────────

function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
        isActive
          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
          : 'bg-muted text-muted-foreground',
      )}
    >
      {isActive ? 'Active' : 'Inactive'}
    </span>
  );
}

function Skeleton() {
  return (
    <div className="space-y-2 p-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-10 bg-muted animate-pulse rounded-md" />
      ))}
    </div>
  );
}

function SectionHeader({
  title,
  count,
  onAdd,
}: {
  title: string;
  count: number;
  onAdd: () => void;
}) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        <span className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 rounded-full bg-muted text-xs font-medium text-muted-foreground">
          {count}
        </span>
      </div>
      <Button
        size="sm"
        variant="default"
        className="h-8 gap-1.5 text-xs"
        onClick={onAdd}
      >
        <Plus className="w-3.5 h-3.5" />
        Add {title.replace('Pipeline ', '').replace('Payment ', '')}
      </Button>
    </div>
  );
}

// ─── Input / Select shared class ──────────────────────────────────────────────

const fieldCls =
  'h-8 text-sm border border-input rounded-md px-2.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring';

// ─── Pipeline Stages Section ──────────────────────────────────────────────────

function StagesSection() {
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [addForm, setAddForm] = useState({ name: '', displayOrder: '', bgColor: '#6366f1' });
  const [editForm, setEditForm] = useState({ name: '', displayOrder: '', bgColor: '#6366f1' });

  const { data: stages, isLoading, isError: stagesError } = useQuery<CrmPipelineStage[]>({
    queryKey: ['config', 'stages', 'all'],
    queryFn: async () => {
      const { data } = await api.get('/config/stages/all');
      return data;
    },
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['config', 'stages'] });

  useEffect(() => {
    if (stagesError) toast.error('Failed to load pipeline stages');
  }, [stagesError]);

  const createMut = useMutation({
    mutationFn: (body: { name: string; displayOrder: number; bgColor: string }) =>
      api.post('/config/stages', body),
    onSuccess: () => {
      toast.success('Stage created');
      setAddForm({ name: '', displayOrder: '', bgColor: '#6366f1' });
      setShowAdd(false);
      invalidate();
    },
    onError: () => toast.error('Failed to create stage'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Partial<{ name: string; displayOrder: number; bgColor: string }> }) =>
      api.patch(`/config/stages/${id}`, body),
    onSuccess: () => {
      toast.success('Stage updated');
      setEditingId(null);
      invalidate();
    },
    onError: () => toast.error('Failed to update stage'),
  });

  const toggleMut = useMutation({
    mutationFn: (id: number) => api.patch(`/config/stages/${id}/toggle`),
    onSuccess: () => { invalidate(); },
    onError: () => toast.error('Failed to toggle stage'),
  });

  const handleAdd = () => {
    if (!addForm.name.trim()) return toast.error('Name is required');
    createMut.mutate({
      name: addForm.name.trim(),
      displayOrder: parseInt(addForm.displayOrder) || 0,
      bgColor: addForm.bgColor,
    });
  };

  const startEdit = (s: CrmPipelineStage) => {
    setEditingId(s.id);
    setEditForm({ name: s.name, displayOrder: String(s.displayOrder), bgColor: s.bgColor });
  };

  const handleUpdate = (id: number) => {
    if (!editForm.name.trim()) return toast.error('Name is required');
    updateMut.mutate({
      id,
      body: {
        name: editForm.name.trim(),
        displayOrder: parseInt(editForm.displayOrder) || 0,
        bgColor: editForm.bgColor,
      },
    });
  };

  const sorted = [...(stages ?? [])].sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div>
      <SectionHeader
        title="Pipeline Stages"
        count={stages?.length ?? 0}
        onAdd={() => { setShowAdd((v) => !v); setEditingId(null); }}
      />

      {/* Add form */}
      {showAdd && (
        <div className="bg-muted/30 rounded-lg p-4 mb-4 space-y-3 border border-border">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">New Stage</p>
          <div className="flex items-center gap-2 flex-wrap">
            <Input
              className={cn(fieldCls, 'flex-1 min-w-32')}
              placeholder="Stage name"
              value={addForm.name}
              onChange={(e) => setAddForm((f) => ({ ...f, name: e.target.value }))}
            />
            <Input
              className={cn(fieldCls, 'w-24')}
              type="number"
              placeholder="Order"
              value={addForm.displayOrder}
              onChange={(e) => setAddForm((f) => ({ ...f, displayOrder: e.target.value }))}
            />
            <input
              type="color"
              className="h-8 w-11 rounded-md border border-input cursor-pointer bg-background p-0.5"
              value={addForm.bgColor}
              onChange={(e) => setAddForm((f) => ({ ...f, bgColor: e.target.value }))}
              title="Stage color"
            />
          </div>
          <div className="flex gap-2">
            <Button size="sm" className="h-7 text-xs" onClick={handleAdd} disabled={createMut.isPending}>
              {createMut.isPending ? 'Saving…' : 'Save'}
            </Button>
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setShowAdd(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* List */}
      {isLoading ? (
        <Skeleton />
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          {sorted.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">No stages yet.</p>
          )}
          {sorted.map((s) => (
            <div
              key={s.id}
              className={cn(
                'flex items-center gap-3 py-2.5 px-4 border-b border-border last:border-0 hover:bg-muted/30 transition-colors',
                !s.isActive && 'opacity-60',
              )}
            >
              {editingId === s.id ? (
                <>
                  <input
                    type="color"
                    className="h-7 w-9 rounded border border-input cursor-pointer bg-background p-0.5 shrink-0"
                    value={editForm.bgColor}
                    onChange={(e) => setEditForm((f) => ({ ...f, bgColor: e.target.value }))}
                  />
                  <Input
                    className={cn(fieldCls, 'flex-1 min-w-28')}
                    value={editForm.name}
                    onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                    autoFocus
                  />
                  <Input
                    className={cn(fieldCls, 'w-20')}
                    type="number"
                    value={editForm.displayOrder}
                    onChange={(e) => setEditForm((f) => ({ ...f, displayOrder: e.target.value }))}
                    placeholder="Order"
                  />
                  <button
                    className="text-emerald-600 hover:text-emerald-700 p-1 rounded"
                    onClick={() => handleUpdate(s.id)}
                    disabled={updateMut.isPending}
                    title="Save"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    className="text-muted-foreground hover:text-foreground p-1 rounded"
                    onClick={() => setEditingId(null)}
                    title="Cancel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  {/* Color dot */}
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: s.bgColor }}
                  />
                  <span className={cn('flex-1 text-sm font-medium', !s.isActive && 'text-muted-foreground')}>
                    {s.name}
                  </span>
                  <span className="text-xs text-muted-foreground w-6 text-right">{s.displayOrder}</span>
                  <StatusBadge isActive={s.isActive} />
                  <div className="flex items-center gap-1 ml-1">
                    <button
                      className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                      onClick={() => startEdit(s)}
                      title="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                      onClick={() => toggleMut.mutate(s.id)}
                      title={s.isActive ? 'Deactivate' : 'Activate'}
                    >
                      {s.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Sources Section ───────────────────────────────────────────────────────────

type ConnectType = '' | 'Agency' | 'Personal';

function SourcesSection() {
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const blankForm = { name: '', platform: '', connectType: '' as ConnectType, hasConnects: false };
  const [addForm, setAddForm] = useState(blankForm);
  const [editForm, setEditForm] = useState(blankForm);

  const { data: sources, isLoading, isError: sourcesError } = useQuery<CrmSource[]>({
    queryKey: ['config', 'sources', 'all'],
    queryFn: async () => {
      const { data } = await api.get('/config/sources/all');
      return data;
    },
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['config', 'sources'] });

  useEffect(() => {
    if (sourcesError) toast.error('Failed to load sources');
  }, [sourcesError]);

  const createMut = useMutation({
    mutationFn: (body: { name: string; platform: string; connectType?: string; hasConnects: boolean }) =>
      api.post('/config/sources', body),
    onSuccess: () => {
      toast.success('Source created');
      setAddForm(blankForm);
      setShowAdd(false);
      invalidate();
    },
    onError: () => toast.error('Failed to create source'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Partial<{ name: string; platform: string; connectType: string; hasConnects: boolean }> }) =>
      api.patch(`/config/sources/${id}`, body),
    onSuccess: () => {
      toast.success('Source updated');
      setEditingId(null);
      invalidate();
    },
    onError: () => toast.error('Failed to update source'),
  });

  const toggleMut = useMutation({
    mutationFn: (id: number) => api.patch(`/config/sources/${id}/toggle`),
    onSuccess: invalidate,
    onError: () => toast.error('Failed to toggle source'),
  });

  const handleAdd = () => {
    if (!addForm.name.trim()) return toast.error('Name is required');
    if (!addForm.platform.trim()) return toast.error('Platform is required');
    createMut.mutate({
      name: addForm.name.trim(),
      platform: addForm.platform.trim(),
      connectType: addForm.connectType || undefined,
      hasConnects: addForm.hasConnects,
    });
  };

  const startEdit = (s: CrmSource) => {
    setEditingId(s.id);
    setEditForm({
      name: s.name,
      platform: s.platform,
      connectType: (s.connectType ?? '') as ConnectType,
      hasConnects: s.hasConnects,
    });
  };

  const handleUpdate = (id: number) => {
    if (!editForm.name.trim()) return toast.error('Name is required');
    updateMut.mutate({
      id,
      body: {
        name: editForm.name.trim(),
        platform: editForm.platform.trim(),
        connectType: editForm.connectType || undefined,
        hasConnects: editForm.hasConnects,
      },
    });
  };

  const SourceForm = ({
    form,
    setForm,
  }: {
    form: typeof blankForm;
    setForm: React.Dispatch<React.SetStateAction<typeof blankForm>>;
  }) => (
    <div className="flex items-center gap-2 flex-wrap">
      <Input
        className={cn(fieldCls, 'flex-1 min-w-28')}
        placeholder="Source name"
        value={form.name}
        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
      />
      <Input
        className={cn(fieldCls, 'w-32')}
        placeholder="Platform"
        value={form.platform}
        onChange={(e) => setForm((f) => ({ ...f, platform: e.target.value }))}
      />
      <select
        className={cn(fieldCls, 'w-28')}
        value={form.connectType}
        onChange={(e) => setForm((f) => ({ ...f, connectType: e.target.value as ConnectType }))}
      >
        <option value="">— None —</option>
        <option value="Agency">Agency</option>
        <option value="Personal">Personal</option>
      </select>
      <label className="flex items-center gap-1.5 text-sm cursor-pointer select-none">
        <input
          type="checkbox"
          className="w-3.5 h-3.5 accent-primary"
          checked={form.hasConnects}
          onChange={(e) => setForm((f) => ({ ...f, hasConnects: e.target.checked }))}
        />
        <span className="text-muted-foreground text-xs">Has Connects</span>
      </label>
    </div>
  );

  return (
    <div>
      <SectionHeader
        title="Sources"
        count={sources?.length ?? 0}
        onAdd={() => { setShowAdd((v) => !v); setEditingId(null); }}
      />

      {showAdd && (
        <div className="bg-muted/30 rounded-lg p-4 mb-4 space-y-3 border border-border">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">New Source</p>
          <SourceForm form={addForm} setForm={setAddForm} />
          <div className="flex gap-2">
            <Button size="sm" className="h-7 text-xs" onClick={handleAdd} disabled={createMut.isPending}>
              {createMut.isPending ? 'Saving…' : 'Save'}
            </Button>
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setShowAdd(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <Skeleton />
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          {(sources ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">No sources yet.</p>
          )}
          {(sources ?? []).map((s) => (
            <div
              key={s.id}
              className={cn(
                'flex items-center gap-3 py-2.5 px-4 border-b border-border last:border-0 hover:bg-muted/30 transition-colors',
                !s.isActive && 'opacity-60',
              )}
            >
              {editingId === s.id ? (
                <>
                  <div className="flex-1">
                    <SourceForm form={editForm} setForm={setEditForm} />
                  </div>
                  <button
                    className="text-emerald-600 hover:text-emerald-700 p-1 rounded shrink-0"
                    onClick={() => handleUpdate(s.id)}
                    disabled={updateMut.isPending}
                    title="Save"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    className="text-muted-foreground hover:text-foreground p-1 rounded shrink-0"
                    onClick={() => setEditingId(null)}
                    title="Cancel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <span className={cn('flex-1 text-sm font-medium', !s.isActive && 'text-muted-foreground')}>
                    {s.name}
                  </span>
                  {s.platform && (
                    <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                      {s.platform}
                    </span>
                  )}
                  {s.connectType && (
                    <span className="text-xs text-foreground/70">{s.connectType}</span>
                  )}
                  {s.hasConnects && (
                    <span className="text-xs bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-full">
                      Connects
                    </span>
                  )}
                  <StatusBadge isActive={s.isActive} />
                  <div className="flex items-center gap-1 ml-1">
                    <button
                      className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                      onClick={() => startEdit(s)}
                      title="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                      onClick={() => toggleMut.mutate(s.id)}
                      title={s.isActive ? 'Deactivate' : 'Activate'}
                    >
                      {s.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Services Section ──────────────────────────────────────────────────────────

const SERVICE_CATEGORIES = [
  'Development',
  'Design',
  'Marketing',
  'BPO / Support',
  'Consulting / Back Office',
] as const;

type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

function ServicesSection() {
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const blankForm = { name: '', category: SERVICE_CATEGORIES[0] as ServiceCategory };
  const [addForm, setAddForm] = useState(blankForm);
  const [editForm, setEditForm] = useState(blankForm);

  const { data: services, isLoading, isError: servicesError } = useQuery<CrmService[]>({
    queryKey: ['config', 'services', 'all'],
    queryFn: async () => {
      const { data } = await api.get('/config/services/all');
      return data;
    },
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['config', 'services'] });

  useEffect(() => {
    if (servicesError) toast.error('Failed to load services');
  }, [servicesError]);

  const createMut = useMutation({
    mutationFn: (body: { name: string; category: string }) => api.post('/config/services', body),
    onSuccess: () => {
      toast.success('Service created');
      setAddForm(blankForm);
      setShowAdd(false);
      invalidate();
    },
    onError: () => toast.error('Failed to create service'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Partial<{ name: string; category: string }> }) =>
      api.patch(`/config/services/${id}`, body),
    onSuccess: () => {
      toast.success('Service updated');
      setEditingId(null);
      invalidate();
    },
    onError: () => toast.error('Failed to update service'),
  });

  const toggleMut = useMutation({
    mutationFn: (id: number) => api.patch(`/config/services/${id}/toggle`),
    onSuccess: invalidate,
    onError: () => toast.error('Failed to toggle service'),
  });

  const handleAdd = () => {
    if (!addForm.name.trim()) return toast.error('Name is required');
    createMut.mutate({ name: addForm.name.trim(), category: addForm.category });
  };

  const startEdit = (s: CrmService) => {
    setEditingId(s.id);
    setEditForm({ name: s.name, category: (s.category as ServiceCategory) ?? SERVICE_CATEGORIES[0] });
  };

  const handleUpdate = (id: number) => {
    if (!editForm.name.trim()) return toast.error('Name is required');
    updateMut.mutate({ id, body: { name: editForm.name.trim(), category: editForm.category } });
  };

  // Group by category
  const grouped = SERVICE_CATEGORIES.reduce<Record<string, CrmService[]>>((acc, cat) => {
    acc[cat] = (services ?? []).filter((s) => s.category === cat);
    return acc;
  }, {} as Record<string, CrmService[]>);

  const CategorySelect = ({
    value,
    onChange,
  }: {
    value: ServiceCategory;
    onChange: (v: ServiceCategory) => void;
  }) => (
    <select
      className={cn(fieldCls, 'w-48')}
      value={value}
      onChange={(e) => onChange(e.target.value as ServiceCategory)}
    >
      {SERVICE_CATEGORIES.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </select>
  );

  return (
    <div>
      <SectionHeader
        title="Services"
        count={services?.length ?? 0}
        onAdd={() => { setShowAdd((v) => !v); setEditingId(null); }}
      />

      {showAdd && (
        <div className="bg-muted/30 rounded-lg p-4 mb-4 space-y-3 border border-border">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">New Service</p>
          <div className="flex items-center gap-2 flex-wrap">
            <Input
              className={cn(fieldCls, 'flex-1 min-w-32')}
              placeholder="Service name"
              value={addForm.name}
              onChange={(e) => setAddForm((f) => ({ ...f, name: e.target.value }))}
            />
            <CategorySelect value={addForm.category} onChange={(v) => setAddForm((f) => ({ ...f, category: v }))} />
          </div>
          <div className="flex gap-2">
            <Button size="sm" className="h-7 text-xs" onClick={handleAdd} disabled={createMut.isPending}>
              {createMut.isPending ? 'Saving…' : 'Save'}
            </Button>
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setShowAdd(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <Skeleton />
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          {(services ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">No services yet.</p>
          )}
          {SERVICE_CATEGORIES.map((cat) => {
            const items = grouped[cat] ?? [];
            if (items.length === 0) return null;
            return (
              <div key={cat}>
                {/* Category header */}
                <div className="px-4 py-1.5 bg-muted/40 border-b border-border">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    {cat}
                  </span>
                </div>
                {items.map((s) => (
                  <div
                    key={s.id}
                    className={cn(
                      'flex items-center gap-3 py-2.5 px-4 border-b border-border last:border-0 hover:bg-muted/30 transition-colors',
                      !s.isActive && 'opacity-60',
                    )}
                  >
                    {editingId === s.id ? (
                      <>
                        <Input
                          className={cn(fieldCls, 'flex-1 min-w-28')}
                          value={editForm.name}
                          onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                          autoFocus
                        />
                        <CategorySelect
                          value={editForm.category}
                          onChange={(v) => setEditForm((f) => ({ ...f, category: v }))}
                        />
                        <button
                          className="text-emerald-600 hover:text-emerald-700 p-1 rounded shrink-0"
                          onClick={() => handleUpdate(s.id)}
                          disabled={updateMut.isPending}
                          title="Save"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          className="text-muted-foreground hover:text-foreground p-1 rounded shrink-0"
                          onClick={() => setEditingId(null)}
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className={cn('flex-1 text-sm font-medium', !s.isActive && 'text-muted-foreground')}>
                          {s.name}
                        </span>
                        <StatusBadge isActive={s.isActive} />
                        <div className="flex items-center gap-1 ml-1">
                          <button
                            className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                            onClick={() => startEdit(s)}
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                            onClick={() => toggleMut.mutate(s.id)}
                            title={s.isActive ? 'Deactivate' : 'Activate'}
                          >
                            {s.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Generic name-only section (Payment Structures / Methods) ─────────────────

function NameOnlySection({
  title,
  queryKey,
  apiPath,
}: {
  title: string;
  queryKey: string[];
  apiPath: string;
}) {
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [addName, setAddName] = useState('');
  const [editName, setEditName] = useState('');

  const { data: items, isLoading, isError: itemsError } = useQuery<(CrmPaymentStructure | CrmPaymentMethod)[]>({
    queryKey,
    queryFn: async () => {
      const { data } = await api.get(`${apiPath}/all`);
      return data;
    },
  });

  const invalidate = () => qc.invalidateQueries({ queryKey });

  useEffect(() => {
    if (itemsError) toast.error(`Failed to load ${title.toLowerCase()}`);
  }, [itemsError, title]);

  const createMut = useMutation({
    mutationFn: (name: string) => api.post(apiPath, { name }),
    onSuccess: () => {
      toast.success(`${title.replace(/s$/, '')} created`);
      setAddName('');
      setShowAdd(false);
      invalidate();
    },
    onError: () => toast.error(`Failed to create`),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) =>
      api.patch(`${apiPath}/${id}`, { name }),
    onSuccess: () => {
      toast.success('Updated');
      setEditingId(null);
      invalidate();
    },
    onError: () => toast.error('Failed to update'),
  });

  const toggleMut = useMutation({
    mutationFn: (id: number) => api.patch(`${apiPath}/${id}/toggle`),
    onSuccess: invalidate,
    onError: () => toast.error('Failed to toggle'),
  });

  const handleAdd = () => {
    if (!addName.trim()) return toast.error('Name is required');
    createMut.mutate(addName.trim());
  };

  const handleUpdate = (id: number) => {
    if (!editName.trim()) return toast.error('Name is required');
    updateMut.mutate({ id, name: editName.trim() });
  };

  return (
    <div>
      <SectionHeader
        title={title}
        count={items?.length ?? 0}
        onAdd={() => { setShowAdd((v) => !v); setEditingId(null); }}
      />

      {showAdd && (
        <div className="bg-muted/30 rounded-lg p-4 mb-4 space-y-3 border border-border">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            New {title.replace(/s$/, '')}
          </p>
          <div className="flex items-center gap-2">
            <Input
              className={cn(fieldCls, 'flex-1')}
              placeholder={`${title.replace(/s$/, '')} name`}
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            />
          </div>
          <div className="flex gap-2">
            <Button size="sm" className="h-7 text-xs" onClick={handleAdd} disabled={createMut.isPending}>
              {createMut.isPending ? 'Saving…' : 'Save'}
            </Button>
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setShowAdd(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <Skeleton />
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          {(items ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">No {title.toLowerCase()} yet.</p>
          )}
          {(items ?? []).map((item) => (
            <div
              key={item.id}
              className={cn(
                'flex items-center gap-3 py-2.5 px-4 border-b border-border last:border-0 hover:bg-muted/30 transition-colors',
                !item.isActive && 'opacity-60',
              )}
            >
              {editingId === item.id ? (
                <>
                  <Input
                    className={cn(fieldCls, 'flex-1')}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleUpdate(item.id)}
                    autoFocus
                  />
                  <button
                    className="text-emerald-600 hover:text-emerald-700 p-1 rounded shrink-0"
                    onClick={() => handleUpdate(item.id)}
                    disabled={updateMut.isPending}
                    title="Save"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    className="text-muted-foreground hover:text-foreground p-1 rounded shrink-0"
                    onClick={() => setEditingId(null)}
                    title="Cancel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <span className={cn('flex-1 text-sm font-medium', !item.isActive && 'text-muted-foreground')}>
                    {item.name}
                  </span>
                  <StatusBadge isActive={item.isActive} />
                  <div className="flex items-center gap-1 ml-1">
                    <button
                      className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                      onClick={() => {
                        setEditingId(item.id);
                        setEditName(item.name);
                      }}
                      title="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                      onClick={() => toggleMut.mutate(item.id)}
                      title={item.isActive ? 'Deactivate' : 'Activate'}
                    >
                      {item.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const [activeSection, setActiveSection] = useState<Section>('stages');

  return (
    <div className="flex h-full min-h-screen">
      {/* Left nav */}
      <aside className="w-52 shrink-0 border-r border-border bg-background/60 p-3 space-y-0.5">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-3 pt-2 pb-3">
          Configuration
        </p>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveSection(item.id)}
            className={cn(
              'w-full flex items-center gap-2.5 text-sm font-medium py-2 px-3 rounded-md transition-colors text-left',
              activeSection === item.id
                ? 'bg-accent text-foreground'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted',
            )}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </aside>

      {/* Right content */}
      <main className="flex-1 p-6 max-w-3xl">
        {activeSection === 'stages' && <StagesSection />}
        {activeSection === 'sources' && <SourcesSection />}
        {activeSection === 'services' && <ServicesSection />}
        {activeSection === 'payment-structures' && (
          <NameOnlySection
            title="Payment Structures"
            queryKey={['config', 'payment-structures', 'all']}
            apiPath="/config/payment-structures"
          />
        )}
        {activeSection === 'payment-methods' && (
          <NameOnlySection
            title="Payment Methods"
            queryKey={['config', 'payment-methods', 'all']}
            apiPath="/config/payment-methods"
          />
        )}
      </main>
    </div>
  );
}
