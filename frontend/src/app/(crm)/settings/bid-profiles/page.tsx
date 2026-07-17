'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Eye, EyeOff, Plus, X, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';

// ── types ──────────────────────────────────────────────────────────────────────

interface BidProfile {
  id: number;
  userId: number;
  platform: string;
  profileName: string;
  profileUrl?: string | null;
  connectType?: 'Agency' | 'Personal' | null;
  isPremium: boolean;
  premiumAmount?: number | null;
  premiumDate?: string | null;
  memo?: string | null;
  isActive: boolean;
  createdOn: string;
}

type ConnectType = '' | 'Agency' | 'Personal';

interface ProfileForm {
  platform: string;
  profileName: string;
  profileUrl: string;
  connectType: ConnectType;
  isPremium: boolean;
  premiumAmount: string;
  premiumDate: string;
  memo: string;
}

const EMPTY_FORM: ProfileForm = {
  platform: '',
  profileName: '',
  profileUrl: '',
  connectType: '',
  isPremium: false,
  premiumAmount: '',
  premiumDate: '',
  memo: '',
};

// ── platform badge ─────────────────────────────────────────────────────────────

function platformColor(platform: string) {
  const p = platform.toLowerCase();
  if (p === 'upwork') return 'bg-green-500/15 text-green-700 dark:text-green-400';
  if (p === 'linkedin') return 'bg-blue-500/15 text-blue-700 dark:text-blue-400';
  if (p === 'fiverr') return 'bg-orange-500/15 text-orange-700 dark:text-orange-400';
  if (p === 'freelancer') return 'bg-teal-500/15 text-teal-700 dark:text-teal-400';
  return 'bg-muted text-muted-foreground';
}

// ── skeleton ───────────────────────────────────────────────────────────────────

function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded bg-muted', className)} />;
}

// ── form component ─────────────────────────────────────────────────────────────

interface ProfileFormViewProps {
  form: ProfileForm;
  onChange: (f: ProfileForm) => void;
  onSubmit: () => void;
  onCancel: () => void;
  submitting: boolean;
  submitLabel?: string;
}

function ProfileFormView({
  form,
  onChange,
  onSubmit,
  onCancel,
  submitting,
  submitLabel = 'Save',
}: ProfileFormViewProps) {
  function set(field: keyof ProfileForm, value: string | boolean) {
    onChange({ ...form, [field]: value });
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Platform */}
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Platform *</label>
          <input
            value={form.platform}
            onChange={(e) => set('platform', e.target.value)}
            placeholder="Upwork, LinkedIn, Fiverr…"
            className="w-full h-9 px-3 text-sm border border-border rounded-md bg-background focus:outline-none focus:ring-1 focus:ring-primary/50"
          />
        </div>
        {/* Profile Name */}
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Profile Name *</label>
          <input
            value={form.profileName}
            onChange={(e) => set('profileName', e.target.value)}
            placeholder="My Upwork Profile"
            className="w-full h-9 px-3 text-sm border border-border rounded-md bg-background focus:outline-none focus:ring-1 focus:ring-primary/50"
          />
        </div>
        {/* Profile URL */}
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Profile URL</label>
          <input
            value={form.profileUrl}
            onChange={(e) => set('profileUrl', e.target.value)}
            placeholder="https://…"
            className="w-full h-9 px-3 text-sm border border-border rounded-md bg-background focus:outline-none focus:ring-1 focus:ring-primary/50"
          />
        </div>
        {/* Connect Type */}
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Connect Type</label>
          <select
            value={form.connectType}
            onChange={(e) => set('connectType', e.target.value)}
            className="w-full h-9 px-3 text-sm border border-border rounded-md bg-background focus:outline-none focus:ring-1 focus:ring-primary/50"
          >
            <option value="">—</option>
            <option value="Agency">Agency</option>
            <option value="Personal">Personal</option>
          </select>
        </div>
      </div>

      {/* Is Premium */}
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="isPremium"
          checked={form.isPremium}
          onChange={(e) => set('isPremium', e.target.checked)}
          className="w-4 h-4 accent-primary"
        />
        <label htmlFor="isPremium" className="text-sm text-foreground cursor-pointer">
          Is Premium?
        </label>
      </div>

      {form.isPremium && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Premium Amount</label>
            <input
              type="number"
              value={form.premiumAmount}
              onChange={(e) => set('premiumAmount', e.target.value)}
              placeholder="0"
              className="w-full h-9 px-3 text-sm border border-border rounded-md bg-background focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Premium Date</label>
            <input
              type="date"
              value={form.premiumDate}
              onChange={(e) => set('premiumDate', e.target.value)}
              className="w-full h-9 px-3 text-sm border border-border rounded-md bg-background focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
          </div>
        </div>
      )}

      {/* Memo */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1 block">Memo</label>
        <textarea
          value={form.memo}
          onChange={(e) => set('memo', e.target.value)}
          rows={2}
          placeholder="Optional notes…"
          className="w-full px-3 py-2 text-sm border border-border rounded-md bg-background resize-none focus:outline-none focus:ring-1 focus:ring-primary/50"
        />
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={onSubmit}
          disabled={submitting || !form.platform.trim() || !form.profileName.trim()}
          className="h-8 px-4 text-sm font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
        >
          <Check className="w-3.5 h-3.5" />
          {submitting ? 'Saving…' : submitLabel}
        </button>
        <button
          onClick={onCancel}
          className="h-8 px-4 text-sm font-medium border border-border rounded-md hover:bg-accent transition-colors flex items-center gap-1.5"
        >
          <X className="w-3.5 h-3.5" />
          Cancel
        </button>
      </div>
    </div>
  );
}

// ── main page ──────────────────────────────────────────────────────────────────

export default function BidProfilesPage() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState<ProfileForm>(EMPTY_FORM);
  const [addSubmitting, setAddSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<ProfileForm>(EMPTY_FORM);
  const [editSubmitting, setEditSubmitting] = useState(false);

  const userId = user?.id;

  const { data: profiles = [], isLoading } = useQuery<BidProfile[]>({
    queryKey: ['bid-profiles', userId],
    queryFn: () => api.get(`/bid-profiles/user/${userId}`).then((r) => r.data),
    enabled: !!userId,
    staleTime: 30_000,
  });

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['bid-profiles', userId] });
  }

  function formToPayload(f: ProfileForm) {
    return {
      platform: f.platform.trim(),
      profileName: f.profileName.trim(),
      profileUrl: f.profileUrl.trim() || null,
      connectType: f.connectType || null,
      isPremium: f.isPremium,
      premiumAmount: f.isPremium && f.premiumAmount ? Number(f.premiumAmount) : null,
      premiumDate: f.isPremium && f.premiumDate ? f.premiumDate : null,
      memo: f.memo.trim() || null,
    };
  }

  async function handleAdd() {
    if (!userId) return;
    setAddSubmitting(true);
    try {
      await api.post('/bid-profiles', { userId, ...formToPayload(addForm) });
      invalidate();
      setAddOpen(false);
      setAddForm(EMPTY_FORM);
      toast.success('Bid profile created');
    } catch {
      toast.error('Failed to create bid profile');
    } finally {
      setAddSubmitting(false);
    }
  }

  function startEdit(p: BidProfile) {
    setEditingId(p.id);
    setEditForm({
      platform: p.platform,
      profileName: p.profileName,
      profileUrl: p.profileUrl ?? '',
      connectType: (p.connectType as ConnectType) ?? '',
      isPremium: p.isPremium,
      premiumAmount: p.premiumAmount != null ? String(p.premiumAmount) : '',
      premiumDate: p.premiumDate ?? '',
      memo: p.memo ?? '',
    });
  }

  async function handleEdit() {
    if (!editingId) return;
    setEditSubmitting(true);
    try {
      await api.patch(`/bid-profiles/${editingId}`, formToPayload(editForm));
      invalidate();
      setEditingId(null);
      toast.success('Bid profile updated');
    } catch {
      toast.error('Failed to update bid profile');
    } finally {
      setEditSubmitting(false);
    }
  }

  async function handleToggle(id: number) {
    try {
      await api.patch(`/bid-profiles/${id}/toggle`);
      invalidate();
    } catch {
      toast.error('Failed to toggle bid profile');
    }
  }

  return (
    <div className="p-6">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-foreground">Bid Profiles</h2>
          {!addOpen && (
            <button
              onClick={() => setAddOpen(true)}
              className="h-8 px-3 text-sm font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Profile
            </button>
          )}
        </div>

        {/* Add form */}
        {addOpen && (
          <div className="rounded-xl border border-border bg-card p-5 mb-5">
            <h3 className="text-sm font-semibold text-foreground mb-4">New Bid Profile</h3>
            <ProfileFormView
              form={addForm}
              onChange={setAddForm}
              onSubmit={handleAdd}
              onCancel={() => { setAddOpen(false); setAddForm(EMPTY_FORM); }}
              submitting={addSubmitting}
              submitLabel="Create"
            />
          </div>
        )}

        {/* List */}
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : profiles.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
            No bid profiles yet. Click &quot;Add Profile&quot; to create one.
          </div>
        ) : (
          <div className="space-y-3">
            {profiles.map((p) => (
              <div
                key={p.id}
                className={cn(
                  'rounded-xl border border-border bg-card overflow-hidden',
                  !p.isActive && 'opacity-60',
                )}
              >
                {editingId === p.id ? (
                  /* ── edit inline ── */
                  <div className="p-5">
                    <h4 className="text-sm font-semibold text-foreground mb-4">Edit Profile</h4>
                    <ProfileFormView
                      form={editForm}
                      onChange={setEditForm}
                      onSubmit={handleEdit}
                      onCancel={() => setEditingId(null)}
                      submitting={editSubmitting}
                    />
                  </div>
                ) : (
                  /* ── view row ── */
                  <div className="flex items-center gap-3 px-4 py-3.5">
                    {/* Platform badge */}
                    <span
                      className={cn(
                        'text-xs font-semibold px-2 py-0.5 rounded-full capitalize shrink-0',
                        platformColor(p.platform),
                      )}
                    >
                      {p.platform}
                    </span>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-foreground truncate">
                          {p.profileName}
                        </span>
                        {p.connectType && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                            {p.connectType}
                          </span>
                        )}
                        {p.isPremium && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400">
                            Premium
                          </span>
                        )}
                        <span
                          className={cn(
                            'text-[10px] font-semibold px-1.5 py-0.5 rounded',
                            p.isActive
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                              : 'bg-muted text-muted-foreground',
                          )}
                        >
                          {p.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      {p.profileUrl && (
                        <a
                          href={p.profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-primary/70 hover:text-primary hover:underline truncate block mt-0.5"
                        >
                          {p.profileUrl}
                        </a>
                      )}
                      {p.memo && (
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">{p.memo}</p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => startEdit(p)}
                        className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleToggle(p.id)}
                        className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                        title={p.isActive ? 'Deactivate' : 'Activate'}
                      >
                        {p.isActive ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
