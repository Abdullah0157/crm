'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  User,
  Mail,
  Phone,
  Shield,
  KeyRound,
  Save,
  Eye,
  EyeOff,
  Building2,
  Users,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  role: string;
  workCode: string | null;
  phone: string | null;
  profileImage: string | null;
  createdOn: string;
  teamMemberships?: Array<{
    id: number;
    crmRole: 'TeamLeader' | 'Agent' | 'Assister';
    team: {
      id: number;
      name: string;
      isActive: boolean;
      department: { id: number; name: string; isActive: boolean };
    };
  }>;
  managedDepartments?: Array<{
    id: number;
    department: { id: number; name: string; isActive: boolean };
  }>;
}

// ─── Role badge ───────────────────────────────────────────────────────────────

const ROLE_BADGE: Record<string, string> = {
  SuperAdmin: 'bg-primary/15 text-primary',
  Manager:    'bg-emerald-500/15 text-emerald-400',
  Agent:      'bg-amber-500/15 text-amber-400',
};

function RoleBadge({ role }: { role: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium', ROLE_BADGE[role] ?? 'bg-zinc-500/15 text-zinc-400')}>
      <Shield className="w-3 h-3" />
      {role}
    </span>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto">
      <div className="border-b border-border/40 px-6 py-4">
        <div className="flex items-center gap-3">
          <User className="w-5 h-5 text-primary" />
          <h1 className="text-xl font-semibold text-foreground">My Profile</h1>
        </div>
      </div>

      <div className="flex-1 px-6 py-6 max-w-2xl space-y-6">
        <ProfileInfoSection />
        <MyAssignmentsSection />
        <ChangePasswordSection />
      </div>
    </div>
  );
}

// ─── Profile Info Section ─────────────────────────────────────────────────────

function ProfileInfoSection() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  const { data: profile, isLoading } = useQuery<UserProfile>({
    queryKey: ['profile'],
    queryFn: async () => {
      const res = await api.get('/profile');
      return res.data;
    },
  });

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setPhone(profile.phone ?? '');
    }
  }, [profile]);

  const mutation = useMutation({
    mutationFn: async (body: { fullName: string; phone: string }) => {
      const res = await api.patch('/profile', body);
      return res.data;
    },
    onSuccess: () => toast.success('Profile updated'),
    onError: () => toast.error('Failed to update profile'),
  });

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error('Full name is required');
      return;
    }
    mutation.mutate({ fullName: fullName.trim(), phone: phone.trim() });
  }

  if (isLoading) {
    return (
      <div className="bg-card border border-border/30 rounded-2xl p-6">
        <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">
          Loading profile…
        </div>
      </div>
    );
  }

  if (!profile) return null;

  return (
    <div className="bg-card border border-border/30 rounded-2xl overflow-hidden">
      {/* Card header */}
      <div className="px-6 py-4 border-b border-border/30 flex items-center gap-2">
        <User className="w-4 h-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground">Profile Information</h2>
      </div>

      <div className="px-6 py-5">
        {/* Avatar + role row */}
        <div className="flex items-center gap-4 mb-6">
          <div className="w-14 h-14 rounded-full bg-primary/20 flex items-center justify-center text-lg font-bold text-primary shrink-0">
            {getInitials(profile.fullName)}
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">{profile.fullName}</p>
            <div className="flex items-center gap-2 mt-1">
              <RoleBadge role={profile.role} />
              {profile.workCode && (
                <span className="text-[11px] text-muted-foreground font-mono">{profile.workCode}</span>
              )}
            </div>
          </div>
        </div>

        {/* Read-only fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
          <ReadField label="Email" icon={Mail} value={profile.email} />
          <ReadField label="Role" icon={Shield} value={profile.role} />
          {profile.workCode && (
            <ReadField label="Work Code" icon={KeyRound} value={profile.workCode} />
          )}
          <ReadField label="Member Since" icon={User} value={formatDate(profile.createdOn)} />
        </div>

        {/* Editable form */}
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Full Name *">
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className={inputCls}
              required
            />
          </Field>
          <Field label="Phone">
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 234 567 8900"
                className={cn(inputCls, 'pl-9')}
              />
            </div>
          </Field>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {mutation.isPending ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── My Assignments Section ───────────────────────────────────────────────────

function MyAssignmentsSection() {
  const { data: profile, isLoading } = useQuery<UserProfile>({
    queryKey: ['profile'],
    queryFn: async () => {
      const res = await api.get('/profile');
      return res.data;
    },
  });

  if (isLoading || !profile) return null;

  const teams = profile.teamMemberships ?? [];
  const managedDepts = profile.managedDepartments ?? [];
  const isAgent = profile.role === 'Agent';
  const isManager = profile.role === 'Manager';
  const isSA = profile.role === 'SuperAdmin';

  // For agents: also derive their unique departments from teams
  const agentDepartments = Array.from(
    new Map(teams.map((t) => [t.team.department.id, t.team.department])).values(),
  );

  return (
    <div className="rounded-xl border border-border/60 bg-card">
      <div className="border-b border-border/40 px-5 py-3.5">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Building2 className="w-4 h-4 text-primary" />
          My Assignments
        </h2>
      </div>

      <div className="p-5 space-y-4">
        {isSA && (
          <p className="text-sm text-muted-foreground">
            You have <span className="font-medium text-foreground">system-wide access</span> to all departments, teams, and leads.
          </p>
        )}

        {isManager && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Building2 className="w-3.5 h-3.5 text-emerald-500" />
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Departments You Manage ({managedDepts.length})
              </h3>
            </div>
            {managedDepts.length === 0 ? (
              <p className="text-sm text-muted-foreground italic">
                You aren&apos;t assigned to manage any department yet. Ask a SuperAdmin to assign you.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {managedDepts.map((m) => (
                  <span
                    key={m.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-emerald-500/10 text-emerald-700 border border-emerald-500/20"
                  >
                    <Building2 className="w-3 h-3" />
                    {m.department.name}
                  </span>
                ))}
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-2">
              You can see and manage all leads across these department(s).
            </p>
          </div>
        )}

        {isAgent && (
          <>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Building2 className="w-3.5 h-3.5 text-blue-500" />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Your Department{agentDepartments.length > 1 ? 's' : ''} ({agentDepartments.length})
                </h3>
              </div>
              {agentDepartments.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">Not assigned to any department yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {agentDepartments.map((d) => (
                    <span
                      key={d.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-blue-500/10 text-blue-700 border border-blue-500/20"
                    >
                      <Building2 className="w-3 h-3" />
                      {d.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-3.5 h-3.5 text-amber-500" />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Your Team{teams.length > 1 ? 's' : ''} ({teams.length})
                </h3>
              </div>
              {teams.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">
                  You aren&apos;t assigned to any team yet. Ask your manager or SuperAdmin to add you.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {teams.map((t) => (
                    <span
                      key={t.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-amber-500/10 text-amber-700 border border-amber-500/20"
                      title={`${t.team.name} · ${t.team.department.name} · ${t.crmRole}`}
                    >
                      <Users className="w-3 h-3" />
                      {t.team.name}
                      <span className="text-[10px] opacity-70">({t.crmRole})</span>
                    </span>
                  ))}
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-2">
                You can see and work on all leads assigned to your team(s).
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Change Password Section ──────────────────────────────────────────────────

function ChangePasswordSection() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const mutation = useMutation({
    mutationFn: async (body: { currentPassword: string; newPassword: string }) => {
      const res = await api.post('/profile/change-password', body);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Password changed successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to change password');
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error('All fields are required');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    mutation.mutate({ currentPassword, newPassword });
  }

  return (
    <div className="bg-card border border-border/30 rounded-2xl overflow-hidden">
      {/* Card header */}
      <div className="px-6 py-4 border-b border-border/30 flex items-center gap-2">
        <KeyRound className="w-4 h-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground">Change Password</h2>
      </div>

      <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
        <PasswordField
          label="Current Password"
          value={currentPassword}
          onChange={setCurrentPassword}
          show={showCurrent}
          onToggle={() => setShowCurrent((v) => !v)}
          placeholder="Enter current password"
        />
        <PasswordField
          label="New Password"
          value={newPassword}
          onChange={setNewPassword}
          show={showNew}
          onToggle={() => setShowNew((v) => !v)}
          placeholder="At least 6 characters"
        />
        <PasswordField
          label="Confirm New Password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          show={showConfirm}
          onToggle={() => setShowConfirm((v) => !v)}
          placeholder="Repeat new password"
        />

        {/* Match indicator */}
        {newPassword && confirmPassword && (
          <p className={cn('text-xs', newPassword === confirmPassword ? 'text-emerald-400' : 'text-red-400')}>
            {newPassword === confirmPassword ? 'Passwords match' : 'Passwords do not match'}
          </p>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={mutation.isPending}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {mutation.isPending ? 'Updating…' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ─── Shared UI ─────────────────────────────────────────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

function ReadField({ label, icon: Icon, value }: { label: string; icon: React.ElementType; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground flex items-center gap-1">
        <Icon className="w-3 h-3" />
        {label}
      </span>
      <span className="text-sm text-foreground font-medium">{value}</span>
    </div>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  show,
  onToggle,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggle: () => void;
  placeholder: string;
}) {
  return (
    <Field label={label}>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={cn(inputCls, 'pr-10')}
          required
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
        >
          {show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        </button>
      </div>
    </Field>
  );
}

const inputCls =
  'w-full px-3 py-1.5 text-sm bg-muted/50 border border-border/40 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground placeholder:text-muted-foreground/50';
