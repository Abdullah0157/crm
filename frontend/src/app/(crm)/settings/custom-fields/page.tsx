'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Sliders, Plus, X, Edit2, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';

interface CustomField {
  id: number;
  entity: string;
  name: string;
  label: string;
  fieldType: string;
  options: string | null;
  isRequired: boolean;
  isActive: boolean;
  sortOrder: number;
  createdOn: string;
}

interface FieldFormState {
  entity: string;
  name: string;
  label: string;
  fieldType: string;
  options: string;
  isRequired: boolean;
  sortOrder: string;
}

const INITIAL_FORM: FieldFormState = {
  entity: 'LEAD',
  name: '',
  label: '',
  fieldType: 'TEXT',
  options: '',
  isRequired: false,
  sortOrder: '0',
};

const FIELD_TYPES = ['TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT'];

export default function CustomFieldsPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const qc = useQueryClient();

  useEffect(() => {
    if (user && user.role !== 'SuperAdmin') {
      router.push('/dashboard');
    }
  }, [user, router]);

  const [showModal, setShowModal] = useState(false);
  const [editingField, setEditingField] = useState<CustomField | null>(null);
  const [form, setForm] = useState<FieldFormState>(INITIAL_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FieldFormState, boolean>>>({});
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  const { data: fields = [], isLoading } = useQuery<CustomField[]>({
    queryKey: ['custom-fields'],
    queryFn: async () => {
      const res = await api.get('/custom-fields');
      return res.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: object) => {
      const res = await api.post('/custom-fields', data);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Custom field created');
      qc.invalidateQueries({ queryKey: ['custom-fields'] });
      closeModal();
    },
    onError: () => toast.error('Failed to create custom field'),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: object }) => {
      const res = await api.patch(`/custom-fields/${id}`, data);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Custom field updated');
      qc.invalidateQueries({ queryKey: ['custom-fields'] });
      closeModal();
    },
    onError: () => toast.error('Failed to update custom field'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/custom-fields/${id}`);
    },
    onSuccess: () => {
      toast.success('Custom field deleted');
      qc.invalidateQueries({ queryKey: ['custom-fields'] });
      setDeleteConfirmId(null);
    },
    onError: () => toast.error('Failed to delete custom field'),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const res = await api.patch(`/custom-fields/${id}`, { isActive });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['custom-fields'] });
    },
    onError: () => toast.error('Failed to toggle field'),
  });

  function openCreate() {
    setEditingField(null);
    setForm(INITIAL_FORM);
    setErrors({});
    setShowModal(true);
  }

  function openEdit(field: CustomField) {
    setEditingField(field);
    setForm({
      entity: field.entity,
      name: field.name,
      label: field.label,
      fieldType: field.fieldType,
      options: field.options ?? '',
      isRequired: field.isRequired,
      sortOrder: String(field.sortOrder),
    });
    setErrors({});
    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setEditingField(null);
    setForm(INITIAL_FORM);
    setErrors({});
  }

  function handleSubmit() {
    const errs: Partial<Record<keyof FieldFormState, boolean>> = {};
    if (!form.name.trim()) errs.name = true;
    if (!form.label.trim()) errs.label = true;
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});

    const payload = {
      entity: form.entity,
      name: form.name.trim(),
      label: form.label.trim(),
      fieldType: form.fieldType,
      options: form.fieldType === 'SELECT' && form.options.trim() ? form.options.trim() : undefined,
      isRequired: form.isRequired,
      sortOrder: parseInt(form.sortOrder) || 0,
    };

    if (editingField) {
      const { entity, name, ...updatePayload } = payload;
      updateMutation.mutate({ id: editingField.id, data: updatePayload });
    } else {
      createMutation.mutate(payload);
    }
  }

  if (!user || user.role !== 'SuperAdmin') {
    return null;
  }

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="border-b border-border/40 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Sliders className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-foreground">Custom Fields</h1>
              <p className="text-xs text-muted-foreground">Define custom fields for leads</p>
            </div>
          </div>
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Field
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {isLoading ? (
          <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">Loading…</div>
        ) : fields.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-60 gap-3 text-center">
            <Sliders className="w-10 h-10 text-muted-foreground/30" />
            <p className="text-sm font-medium text-muted-foreground">No custom fields yet</p>
            <p className="text-xs text-muted-foreground/60">Create custom fields to extend your lead data</p>
          </div>
        ) : (
          <div className="rounded-xl border border-border/30 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/30 bg-muted/30">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Label</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Name</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Type</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Required</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Active</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20">
                {fields.map((field) => (
                  <tr key={field.id} className="bg-card hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 font-medium text-foreground">{field.label}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{field.name}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-muted text-muted-foreground">
                        {field.fieldType}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{field.isRequired ? 'Yes' : 'No'}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => toggleActiveMutation.mutate({ id: field.id, isActive: !field.isActive })}
                        className={cn('transition-colors', field.isActive ? 'text-emerald-500' : 'text-muted-foreground')}
                      >
                        {field.isActive
                          ? <ToggleRight className="w-5 h-5" />
                          : <ToggleLeft className="w-5 h-5" />
                        }
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(field)}
                          className="p-1.5 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirmId(field.id)}
                          className="p-1.5 rounded-md text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <>
          <div className="fixed inset-0 bg-black/40 z-40" onClick={closeModal} />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="bg-background border border-border rounded-2xl shadow-2xl w-full max-w-md">
              <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                <h2 className="text-sm font-semibold text-foreground">
                  {editingField ? 'Edit Custom Field' : 'New Custom Field'}
                </h2>
                <button onClick={closeModal} className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-5 py-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Label *</label>
                    <input
                      type="text"
                      value={form.label}
                      onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
                      placeholder="e.g. Project Type"
                      className={cn('w-full h-9 text-sm rounded-lg border bg-background px-3 text-foreground', errors.label ? 'border-destructive' : 'border-border')}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Name (slug) *</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value.toLowerCase().replace(/\s+/g, '_') }))}
                      placeholder="e.g. project_type"
                      disabled={!!editingField}
                      className={cn('w-full h-9 text-sm rounded-lg border bg-background px-3 text-foreground font-mono disabled:opacity-50', errors.name ? 'border-destructive' : 'border-border')}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Type</label>
                    <select
                      value={form.fieldType}
                      onChange={(e) => setForm((f) => ({ ...f, fieldType: e.target.value }))}
                      className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground"
                    >
                      {FIELD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Sort Order</label>
                    <input
                      type="number"
                      value={form.sortOrder}
                      onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
                      className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground"
                    />
                  </div>
                </div>

                {form.fieldType === 'SELECT' && (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Options (comma-separated)</label>
                    <input
                      type="text"
                      value={form.options}
                      onChange={(e) => setForm((f) => ({ ...f, options: e.target.value }))}
                      placeholder="Option 1, Option 2, Option 3"
                      className="w-full h-9 text-sm rounded-lg border border-border bg-background px-3 text-foreground"
                    />
                  </div>
                )}

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isRequired}
                    onChange={(e) => setForm((f) => ({ ...f, isRequired: e.target.checked }))}
                    className="rounded border-border text-primary"
                  />
                  <span className="text-xs font-medium text-foreground">Required field</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-border">
                <button onClick={closeModal} className="px-3 py-1.5 text-xs rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-4 py-1.5 text-xs rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
                >
                  {createMutation.isPending || updateMutation.isPending ? 'Saving…' : editingField ? 'Update' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Delete Confirm Modal */}
      {deleteConfirmId !== null && (
        <>
          <div className="fixed inset-0 bg-black/40 z-40" onClick={() => setDeleteConfirmId(null)} />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="bg-background border border-border rounded-2xl shadow-2xl w-full max-w-sm p-6">
              <h3 className="text-sm font-semibold text-foreground mb-2">Delete Custom Field</h3>
              <p className="text-xs text-muted-foreground mb-4">This will permanently delete the field and all its values. This cannot be undone.</p>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setDeleteConfirmId(null)} className="px-3 py-1.5 text-xs rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                  Cancel
                </button>
                <button
                  onClick={() => deleteMutation.mutate(deleteConfirmId)}
                  disabled={deleteMutation.isPending}
                  className="px-3 py-1.5 text-xs rounded-lg bg-destructive text-destructive-foreground font-medium hover:bg-destructive/90 transition-colors disabled:opacity-60"
                >
                  {deleteMutation.isPending ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
