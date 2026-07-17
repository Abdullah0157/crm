'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Bell, Plus, X, Trash2, CheckCircle2 } from 'lucide-react';

interface Reminder {
  id: number;
  title: string;
  remindAt: string;
  entityType: string | null;
  entityId: number | null;
  isRead: boolean;
  createdOn: string;
}

const ENTITY_TYPES = ['Lead', 'Task', 'Meeting', 'FollowUp'];

export default function RemindersPage() {
  const qc = useQueryClient();
  const [showUpcoming, setShowUpcoming] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', remindAt: '', entityType: '', entityId: '' });

  const { data: reminders = [], isLoading } = useQuery<Reminder[]>({
    queryKey: ['reminders', showUpcoming],
    queryFn: async () => {
      const res = await api.get('/reminders', { params: { upcoming: showUpcoming ? 'true' : undefined } });
      return res.data;
    },
  });

  const createMut = useMutation({
    mutationFn: (data: any) => api.post('/reminders', data),
    onSuccess: () => { toast.success('Reminder set'); qc.invalidateQueries({ queryKey: ['reminders'] }); resetForm(); },
    onError: () => toast.error('Failed to create reminder'),
  });

  const readMut = useMutation({
    mutationFn: (id: number) => api.patch(`/reminders/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reminders'] }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.delete(`/reminders/${id}`),
    onSuccess: () => { toast.success('Reminder deleted'); qc.invalidateQueries({ queryKey: ['reminders'] }); },
  });

  function resetForm() {
    setShowForm(false);
    setForm({ title: '', remindAt: '', entityType: '', entityId: '' });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title || !form.remindAt) { toast.error('Title and time are required'); return; }
    createMut.mutate({
      title: form.title,
      remindAt: form.remindAt,
      entityType: form.entityType || undefined,
      entityId: form.entityId ? +form.entityId : undefined,
    });
  }

  const unread = reminders.filter((r) => !r.isRead);
  const read = reminders.filter((r) => r.isRead);

  function isOverdue(r: Reminder) {
    return !r.isRead && new Date(r.remindAt) < new Date();
  }

  return (
    <div className="p-6 space-y-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Bell className="w-5 h-5 text-primary" />
          <div>
            <h1 className="text-lg font-semibold text-foreground">Reminders</h1>
            <p className="text-xs text-muted-foreground">{unread.length} unread</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowUpcoming(!showUpcoming)}
            className={cn('px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors',
              showUpcoming ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground'
            )}
          >
            Upcoming only
          </button>
          {!showForm && (
            <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium">
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          )}
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-card border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">New Reminder</h2>
            <button type="button" onClick={resetForm}><X className="w-4 h-4 text-muted-foreground" /></button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Title *</label>
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" placeholder="e.g. Follow up with client" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Remind At *</label>
              <input value={form.remindAt} onChange={(e) => setForm({ ...form, remindAt: e.target.value })}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" type="datetime-local" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Entity Type (optional)</label>
              <select value={form.entityType} onChange={(e) => setForm({ ...form, entityType: e.target.value })}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm">
                <option value="">None</option>
                {ENTITY_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            {form.entityType && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">{form.entityType} ID</label>
                <input value={form.entityId} onChange={(e) => setForm({ ...form, entityId: e.target.value })}
                  className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm" type="number" placeholder="ID" />
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={createMut.isPending}
              className="px-4 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
              {createMut.isPending ? 'Saving…' : 'Set Reminder'}
            </button>
            <button type="button" onClick={resetForm} className="px-4 py-1.5 rounded-lg border border-border text-sm">Cancel</button>
          </div>
        </form>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : reminders.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm">No reminders set</div>
      ) : (
        <div className="space-y-3">
          {[...unread, ...read].map((r) => (
            <div key={r.id} className={cn(
              'flex items-start gap-3 bg-card border rounded-xl p-4 transition-opacity',
              r.isRead ? 'opacity-50 border-border' : isOverdue(r) ? 'border-red-500/30' : 'border-amber-500/20',
            )}>
              <Bell className={cn('w-4 h-4 mt-0.5 shrink-0',
                r.isRead ? 'text-muted-foreground' : isOverdue(r) ? 'text-red-400' : 'text-amber-400'
              )} />
              <div className="flex-1 min-w-0">
                <p className={cn('text-sm font-medium', r.isRead ? 'text-muted-foreground line-through' : 'text-foreground')}>
                  {r.title}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {new Date(r.remindAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  {isOverdue(r) && <span className="ml-2 text-red-400 font-medium">Overdue</span>}
                  {r.entityType && r.entityId && <span className="ml-2">· {r.entityType} #{r.entityId}</span>}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!r.isRead && (
                  <button onClick={() => readMut.mutate(r.id)} title="Mark read" className="text-muted-foreground hover:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                )}
                <button onClick={() => deleteMut.mutate(r.id)} className="text-muted-foreground hover:text-red-400">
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
