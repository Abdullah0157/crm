'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Package, Plus, X, Pencil } from 'lucide-react';

interface Service {
  id: number;
  name: string;
  category: string;
  isActive: boolean;
}

const CATEGORIES = ['Development', 'Design', 'Marketing', 'Consulting', 'Support', 'Other'];

export default function ServicesPage() {
  const { user } = useAuthStore();
  const isSA = user?.role === 'SuperAdmin';
  const qc = useQueryClient();

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);

  const { data: services = [], isLoading } = useQuery<Service[]>({
    queryKey: ['services-all'],
    queryFn: async () => {
      const res = await api.get(isSA ? '/config/services/all' : '/config/services');
      return res.data;
    },
  });

  const createMut = useMutation({
    mutationFn: (data: { name: string; category: string }) => api.post('/config/services', data),
    onSuccess: () => { toast.success('Service created'); qc.invalidateQueries({ queryKey: ['services-all'] }); resetForm(); },
    onError: () => toast.error('Failed to create service'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { name: string; category: string } }) =>
      api.patch(`/config/services/${id}`, data),
    onSuccess: () => { toast.success('Service updated'); qc.invalidateQueries({ queryKey: ['services-all'] }); resetForm(); },
    onError: () => toast.error('Failed to update service'),
  });

  const toggleMut = useMutation({
    mutationFn: (id: number) => api.patch(`/config/services/${id}/toggle`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['services-all'] }),
    onError: () => toast.error('Failed to toggle service'),
  });

  function resetForm() {
    setShowForm(false);
    setEditing(null);
    setName('');
    setCategory(CATEGORIES[0]);
  }

  function openEdit(svc: Service) {
    setEditing(svc);
    setName(svc.name);
    setCategory(svc.category);
    setShowForm(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    if (editing) {
      updateMut.mutate({ id: editing.id, data: { name: name.trim(), category } });
    } else {
      createMut.mutate({ name: name.trim(), category });
    }
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Package className="w-5 h-5 text-primary" />
          <div>
            <h1 className="text-lg font-semibold text-foreground">Services / Products</h1>
            <p className="text-xs text-muted-foreground">{services.length} services configured</p>
          </div>
        </div>
        {isSA && !showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Add Service
          </button>
        )}
      </div>

      {showForm && isSA && (
        <form onSubmit={handleSubmit} className="bg-card border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-sm font-semibold">{editing ? 'Edit Service' : 'New Service'}</h2>
            <button type="button" onClick={resetForm}><X className="w-4 h-4 text-muted-foreground" /></button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Name *</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm"
                placeholder="e.g. Web Development"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium">
              {editing ? 'Save Changes' : 'Create'}
            </button>
            <button type="button" onClick={resetForm} className="px-4 py-1.5 rounded-lg border border-border text-sm">Cancel</button>
          </div>
        </form>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : services.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm">No services yet</div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-xs text-muted-foreground uppercase tracking-wide">
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Category</th>
                <th className="px-4 py-3 text-left">Status</th>
                {isSA && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {services.map((svc) => (
                <tr key={svc.id} className="hover:bg-muted/20">
                  <td className="px-4 py-3 font-medium text-foreground">{svc.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{svc.category}</td>
                  <td className="px-4 py-3">
                    <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full',
                      svc.isActive ? 'bg-emerald-500/15 text-emerald-400' : 'bg-muted text-muted-foreground'
                    )}>
                      {svc.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {isSA && (
                    <td className="px-4 py-3 text-right space-x-2">
                      <button onClick={() => openEdit(svc)} className="text-muted-foreground hover:text-foreground">
                        <Pencil className="w-3.5 h-3.5 inline" />
                      </button>
                      <button
                        onClick={() => toggleMut.mutate(svc.id)}
                        className={cn('text-xs px-2 py-0.5 rounded border',
                          svc.isActive ? 'border-red-500/30 text-red-400 hover:bg-red-500/10' : 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10'
                        )}
                      >
                        {svc.isActive ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
