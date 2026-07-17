'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { confirmToast } from '@/lib/confirm';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Pencil, Eye, EyeOff, Search, Users, ExternalLink, Trash2 } from 'lucide-react';
import Link from 'next/link';
import type { UserRole } from '@/types';

// ─── Types ────────────────────────────────────────────────────────────────────

type TeamRole = 'TeamLeader' | 'Agent' | 'Assister';

interface CrmUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  workCode?: string | null;
  phone?: string | null;
  isActive: boolean;
  createdOn: string;
}

interface DeptWithManagers {
  id: number;
  name: string;
  managers: { id: number; userId: number }[];
}

interface TeamWithMembers {
  id: number;
  name: string;
  departmentId: number;
  isActive: boolean;
  members: { id: number; userId: number; crmRole: TeamRole }[];
}

// ─── Shared field class ───────────────────────────────────────────────────────

const fieldCls =
  'h-8 text-sm border border-input rounded-md px-2 bg-background outline-none focus:ring-1 focus:ring-ring';

// ─── Avatar ───────────────────────────────────────────────────────────────────

function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full bg-primary/15 text-primary font-semibold shrink-0',
        size === 'sm' ? 'w-7 h-7 text-xs' : 'w-9 h-9 text-sm',
      )}
    >
      {initials}
    </span>
  );
}

// ─── Role badge ───────────────────────────────────────────────────────────────

function RoleBadge({ role }: { role: UserRole }) {
  const cls =
    role === 'SuperAdmin'
      ? 'bg-purple-500/15 text-purple-700'
      : role === 'Manager'
      ? 'bg-blue-500/15 text-blue-700'
      : 'bg-green-500/15 text-green-700';
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium', cls)}>
      {role}
    </span>
  );
}

// ─── Status pill ──────────────────────────────────────────────────────────────

function StatusPill({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
        isActive
          ? 'bg-emerald-500/10 text-emerald-600'
          : 'bg-muted text-muted-foreground',
      )}
    >
      {isActive ? 'Active' : 'Inactive'}
    </span>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <div className="space-y-0">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3 border-b border-border last:border-0">
          <div className="w-9 h-9 rounded-full bg-muted animate-pulse shrink-0" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3.5 bg-muted animate-pulse rounded w-36" />
            <div className="h-3 bg-muted animate-pulse rounded w-24" />
          </div>
          <div className="h-3.5 bg-muted animate-pulse rounded w-40 hidden sm:block" />
          <div className="h-5 bg-muted animate-pulse rounded-full w-16" />
          <div className="h-5 bg-muted animate-pulse rounded-full w-12" />
        </div>
      ))}
    </div>
  );
}

// ─── Add user form ────────────────────────────────────────────────────────────

interface AddUserFormProps {
  onClose: () => void;
}

interface DepartmentOption { id: number; name: string }
interface TeamOption { id: number; name: string; departmentId: number }

function AddUserForm({ onClose }: AddUserFormProps) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    fullName: '',
    workCode: '',
    email: '',
    password: '',
    role: 'Agent' as UserRole,
    departmentId: '',
    teamId: '',
    teamRole: 'Agent' as TeamRole,
  });
  const [submitting, setSubmitting] = useState(false);

  const { data: departments = [] } = useQuery<DepartmentOption[]>({
    queryKey: ['departments'],
    queryFn: async () => {
      const { data } = await api.get('/departments');
      return data;
    },
  });

  const { data: teams = [] } = useQuery<TeamOption[]>({
    queryKey: ['teams', form.departmentId],
    queryFn: async () => {
      const { data } = await api.get(`/teams?departmentId=${form.departmentId}`);
      return data;
    },
    enabled: !!form.departmentId,
  });

  // Clear team when department changes
  useEffect(() => {
    setForm((f) => ({ ...f, teamId: '' }));
  }, [form.departmentId]);

  const handleSave = async () => {
    if (!form.fullName.trim()) return toast.error('Full name is required');
    if (!form.email.trim()) return toast.error('Email is required');
    if (!form.password.trim()) return toast.error('Password is required');
    if (form.role === 'Agent' && form.departmentId && !form.teamId) {
      return toast.error('Please select a team for the agent');
    }

    setSubmitting(true);
    try {
      // Step 1: Create user
      const { data: newUser } = await api.post('/users', {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        workCode: form.workCode.trim() || undefined,
      });

      // Step 2: Assign based on role
      if (form.role === 'Manager' && form.departmentId) {
        try {
          await api.post(`/departments/${form.departmentId}/managers`, { userId: newUser.id });
        } catch {
          toast.warning('User created but failed to assign to department');
        }
      } else if (form.role === 'Agent' && form.teamId) {
        try {
          await api.post(`/teams/${form.teamId}/members`, {
            userId: newUser.id,
            crmRole: form.teamRole,
          });
        } catch {
          toast.warning('User created but failed to add to team');
        }
      }

      toast.success('User created');
      qc.invalidateQueries({ queryKey: ['users', 'all'] });
      qc.invalidateQueries({ queryKey: ['departments'] });
      qc.invalidateQueries({ queryKey: ['dept-managers'] });
      qc.invalidateQueries({ queryKey: ['teams'] });
      onClose();
    } catch {
      toast.error('Failed to create user');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-muted/30 rounded-lg p-4 border border-border mb-4 space-y-4">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">New User</p>

      {/* Row 1: Full Name + Work Code */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Full Name <span className="text-destructive">*</span></label>
          <Input
            className={cn(fieldCls, 'w-full')}
            placeholder="Jane Doe"
            value={form.fullName}
            onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
            autoFocus
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Work Code</label>
          <Input
            className={cn(fieldCls, 'w-full')}
            placeholder="e.g. AG-005"
            value={form.workCode}
            onChange={(e) => setForm((f) => ({ ...f, workCode: e.target.value }))}
          />
        </div>
      </div>

      {/* Row 2: Email + Password */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Email <span className="text-destructive">*</span></label>
          <Input
            className={cn(fieldCls, 'w-full')}
            type="email"
            placeholder="jane@elitetechlogix.com"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Password <span className="text-destructive">*</span></label>
          <Input
            className={cn(fieldCls, 'w-full')}
            type="password"
            placeholder="At least 6 characters"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          />
        </div>
      </div>

      {/* Row 3: Role */}
      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">Role</label>
        <select
          className={cn(fieldCls, 'w-44')}
          value={form.role}
          onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as UserRole, departmentId: '', teamId: '' }))}
        >
          <option value="SuperAdmin">SuperAdmin</option>
          <option value="Manager">Manager</option>
          <option value="Agent">Agent</option>
        </select>
      </div>

      {/* Assignment — Manager: department; Agent: department + team + team-role */}
      {form.role !== 'SuperAdmin' && (
        <div className="border-t border-border/60 pt-3 space-y-3">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Assignment
            {form.role === 'Agent'
              ? <span className="text-[10px] normal-case tracking-normal text-muted-foreground/70"> — select department &amp; team to assign</span>
              : <span className="text-[10px] normal-case tracking-normal text-muted-foreground/70"> (optional)</span>
            }
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Department</label>
              <select
                className={cn(fieldCls, 'w-full')}
                value={form.departmentId}
                onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}
              >
                <option value="">— Select department —</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            {form.role === 'Agent' && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Team</label>
                <select
                  className={cn(fieldCls, 'w-full disabled:opacity-50')}
                  value={form.teamId}
                  onChange={(e) => setForm((f) => ({ ...f, teamId: e.target.value }))}
                  disabled={!form.departmentId}
                >
                  <option value="">— Select team —</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
                {form.departmentId && teams.length === 0 && (
                  <p className="text-xs text-amber-600">
                    No teams in this department. Please create a team in the Departments page first.
                  </p>
                )}
              </div>
            )}
          </div>

          {form.role === 'Agent' && form.teamId && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Team Position</label>
              <select
                className={cn(fieldCls, 'w-44')}
                value={form.teamRole}
                onChange={(e) => setForm((f) => ({ ...f, teamRole: e.target.value as TeamRole }))}
              >
                <option value="Agent">Agent</option>
                <option value="TeamLeader">TeamLeader</option>
                <option value="Assister">Assister</option>
              </select>
            </div>
          )}

          {form.role === 'Manager' && (
            <p className="text-[11px] text-muted-foreground italic">
              Manager will be assigned as manager of the selected department.
            </p>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2 pt-2">
        <Button
          size="sm"
          className="h-8 text-xs"
          onClick={handleSave}
          disabled={submitting}
        >
          {submitting ? 'Saving…' : 'Create User'}
        </Button>
        <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

// ─── User row (view + edit) ───────────────────────────────────────────────────

interface UserRowProps {
  user: CrmUser;
  allDepartments: DeptWithManagers[];
  allTeams: TeamWithMembers[];
  isEditing: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
}

function UserRow({ user, allDepartments, allTeams, isEditing, onStartEdit, onCancelEdit }: UserRowProps) {
  const qc = useQueryClient();
  const [editForm, setEditForm] = useState({
    fullName: user.fullName,
    workCode: user.workCode ?? '',
    role: user.role,
    password: '',
  });
  const [showPasswordField, setShowPasswordField] = useState(false);
  const [updating, setUpdating] = useState(false);

  // Derive ALL current assignments (a manager can be in multiple depts; an agent in multiple teams)
  const currentManagerDepts = useMemo(() =>
    user.role === 'Manager' ? allDepartments.filter(d => d.managers?.some(m => m.userId === user.id)) : [],
    [allDepartments, user.id, user.role]);

  const currentAgentTeams = useMemo(() =>
    user.role === 'Agent' ? allTeams.filter(t => t.members?.some(m => m.userId === user.id)) : [],
    [allTeams, user.id, user.role]);

  // Reset form when edit opens
  useEffect(() => {
    if (isEditing) {
      setEditForm({ fullName: user.fullName, workCode: user.workCode ?? '', role: user.role, password: '' });
      setShowPasswordField(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing]);

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['users', 'all'] });
    qc.invalidateQueries({ queryKey: ['departments'] });
    qc.invalidateQueries({ queryKey: ['dept-managers'] });
    qc.invalidateQueries({ queryKey: ['teams'] });
  };

  const toggleActiveMut = useMutation({
    mutationFn: (isActive: boolean) => api.patch(`/users/${user.id}`, { isActive }),
    onSuccess: () => { toast.success(user.isActive ? 'User deactivated' : 'User activated'); invalidateAll(); },
    onError: () => toast.error('Failed to update user'),
  });

  const deleteUserMut = useMutation({
    mutationFn: () => api.delete(`/users/${user.id}`),
    onSuccess: () => { toast.success('User deleted'); invalidateAll(); },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Failed to delete user';
      toast.error(msg);
    },
  });

  const handleDelete = () => {
    confirmToast({
      title: `Delete ${user.fullName}?`,
      description: 'This will permanently remove the user. If they have any records in the system, use Deactivate instead.',
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => deleteUserMut.mutate(),
    });
  };

  const handleSaveEdit = async () => {
    if (!editForm.fullName.trim()) return toast.error('Full name is required');
    setUpdating(true);
    try {
      const body: Record<string, unknown> = {
        fullName: editForm.fullName.trim(),
        workCode: editForm.workCode.trim() || null,
        role: editForm.role,
      };
      if (editForm.password.trim()) body.password = editForm.password;
      await api.patch(`/users/${user.id}`, body);

      invalidateAll();
      toast.success('User updated');
      onCancelEdit();
    } catch {
      toast.error('Failed to update user');
    } finally {
      setUpdating(false);
    }
  };

  const handleToggleActive = () => {
    if (!user.isActive) {
      toggleActiveMut.mutate(true);
      return;
    }
    confirmToast({
      title: `Deactivate ${user.fullName}?`,
      description: 'They will not be able to log in until reactivated.',
      confirmLabel: 'Deactivate',
      destructive: true,
      onConfirm: () => toggleActiveMut.mutate(false),
    });
  };

  if (isEditing) {
    return (
      <div className="border-b border-border last:border-0 bg-muted/20 px-5 py-4">
        {/* Identity header — read-only, so admin knows who is being edited */}
        <div className="flex items-center gap-3 mb-4 pb-3 border-b border-border/60">
          <Avatar name={user.fullName} />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">Editing user #{user.id}</p>
            <p className="text-xs text-muted-foreground truncate">{user.email}</p>
          </div>
          <span className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">
            Joined {new Date(user.createdOn).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
        </div>

        {/* Fields with labels */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Full Name <span className="text-destructive">*</span></label>
            <Input
              className={cn(fieldCls, 'w-full')}
              placeholder="Jane Doe"
              value={editForm.fullName}
              onChange={(e) => setEditForm((f) => ({ ...f, fullName: e.target.value }))}
              autoFocus
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Work Code</label>
            <Input
              className={cn(fieldCls, 'w-full')}
              placeholder="e.g. AG-005"
              value={editForm.workCode}
              onChange={(e) => setEditForm((f) => ({ ...f, workCode: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Role</label>
            <select
              className={cn(fieldCls, 'w-full')}
              value={editForm.role}
              onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value as UserRole }))}
            >
              <option value="SuperAdmin">SuperAdmin</option>
              <option value="Manager">Manager</option>
              <option value="Agent">Agent</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Email <span className="text-[10px] text-muted-foreground/70">(read-only)</span></label>
            <Input
              className={cn(fieldCls, 'w-full opacity-60 cursor-not-allowed')}
              value={user.email}
              disabled
              readOnly
            />
          </div>
          {showPasswordField && (
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">New Password</label>
              <div className="flex gap-2">
                <Input
                  className={cn(fieldCls, 'flex-1')}
                  type="password"
                  placeholder="Leave blank to keep current password"
                  value={editForm.password}
                  onChange={(e) => setEditForm((f) => ({ ...f, password: e.target.value }))}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => { setShowPasswordField(false); setEditForm((f) => ({ ...f, password: '' })); }}
                  className="text-xs text-muted-foreground hover:text-foreground px-2"
                >
                  Cancel reset
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Assignment section — read-only summary; edits happen on the Departments page */}
        {editForm.role !== 'SuperAdmin' && (
          <div className="border-t border-border/60 pt-3 mb-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {editForm.role === 'Manager' ? 'Department Assignments' : 'Team Assignments'}
              </p>
              <Link
                href="/settings/departments"
                className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
              >
                Manage in Departments <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
            {editForm.role === 'Manager' && (
              currentManagerDepts.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {currentManagerDepts.map((d) => (
                    <span
                      key={d.id}
                      className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-blue-500/10 text-blue-700 border border-blue-500/20"
                    >
                      {d.name}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground italic">Not assigned to any department yet.</p>
              )
            )}
            {editForm.role === 'Agent' && (
              currentAgentTeams.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {currentAgentTeams.map((t) => {
                    const dept = allDepartments.find((d) => d.id === t.departmentId);
                    const membership = t.members?.find((m) => m.userId === user.id);
                    return (
                      <span
                        key={t.id}
                        className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-green-500/10 text-green-700 border border-green-500/20"
                        title={dept ? `${dept.name} · ${membership?.crmRole ?? 'Agent'}` : undefined}
                      >
                        {t.name}
                        {membership?.crmRole && membership.crmRole !== 'Agent' && (
                          <span className="ml-1 text-[10px] opacity-70">({membership.crmRole})</span>
                        )}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground italic">Not assigned to any team yet.</p>
              )
            )}
          </div>
        )}

        {/* Actions row */}
        <div className="flex items-center justify-between gap-2">
          {!showPasswordField && (
            <button
              type="button"
              onClick={() => setShowPasswordField(true)}
              className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
            >
              Reset password
            </button>
          )}
          <div className="flex items-center gap-2 ml-auto">
            <Button
              size="sm"
              variant="ghost"
              className="h-8 text-xs"
              onClick={onCancelEdit}
              disabled={updating}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="h-8 text-xs"
              onClick={handleSaveEdit}
              disabled={updating}
            >
              {updating ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </div>

      </div>
    );
  }

  return (
    <div
      className={cn(
        'group flex items-center gap-4 px-4 py-3 border-b border-border last:border-0 hover:bg-muted/20 transition-colors',
        !user.isActive && 'opacity-60',
      )}
    >
      {/* Avatar */}
      <Avatar name={user.fullName} />

      {/* Name + workCode */}
      <div className="min-w-0 w-44 shrink-0">
        <p className="text-sm font-medium leading-tight truncate">{user.fullName}</p>
        {user.workCode && (
          <p className="text-xs text-muted-foreground">{user.workCode}</p>
        )}
      </div>

      {/* Email */}
      <p className="flex-1 text-sm text-muted-foreground truncate hidden sm:block min-w-0">
        {user.email}
      </p>

      {/* Role badge */}
      <div className="shrink-0">
        <RoleBadge role={user.role} />
      </div>

      {/* Current assignments (all) */}
      <div className="shrink-0 hidden lg:block min-w-0 w-40">
        {user.role === 'Manager' && currentManagerDepts.length > 0 && (
          <span
            className="text-[11px] text-muted-foreground truncate block"
            title={currentManagerDepts.map((d) => d.name).join(', ')}
          >
            {currentManagerDepts.map((d) => d.name).join(', ')}
          </span>
        )}
        {user.role === 'Agent' && currentAgentTeams.length > 0 && (
          <span
            className="text-[11px] text-muted-foreground truncate block"
            title={currentAgentTeams.map((t) => t.name).join(', ')}
          >
            {currentAgentTeams.map((t) => t.name).join(', ')}
          </span>
        )}
        {user.role === 'Manager' && currentManagerDepts.length === 0 && (
          <span className="text-[11px] text-muted-foreground/50 italic">Unassigned</span>
        )}
        {user.role === 'Agent' && currentAgentTeams.length === 0 && (
          <span className="text-[11px] text-muted-foreground/50 italic">Unassigned</span>
        )}
      </div>

      {/* Status */}
      <div className="shrink-0">
        <StatusPill isActive={user.isActive} />
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={onStartEdit}
          title="Edit"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button
          className={cn(
            'inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors',
            user.isActive
              ? 'text-destructive border-destructive/30 hover:bg-destructive/10'
              : 'text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10',
            toggleActiveMut.isPending && 'opacity-60 cursor-not-allowed',
          )}
          onClick={handleToggleActive}
          disabled={toggleActiveMut.isPending}
          title={user.isActive ? 'Deactivate user' : 'Activate user'}
        >
          {user.isActive ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
          {user.isActive ? 'Deactivate' : 'Activate'}
        </button>
        <button
          className={cn(
            'inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border border-destructive/30 text-destructive transition-colors hover:bg-destructive/10',
            deleteUserMut.isPending && 'opacity-60 cursor-not-allowed',
          )}
          onClick={handleDelete}
          disabled={deleteUserMut.isPending}
          title="Permanently delete user"
        >
          <Trash2 className="w-3 h-3" />
          Delete
        </button>
      </div>
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function UsersPage() {
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);

  const { data: users, isLoading, isError: usersError } = useQuery<CrmUser[]>({
    queryKey: ['users', 'all'],
    queryFn: async () => {
      const { data } = await api.get('/users/all');
      return data;
    },
  });

  const { data: allDepartments = [] } = useQuery<DeptWithManagers[]>({
    queryKey: ['departments', 'all'],
    queryFn: async () => {
      const { data } = await api.get('/departments/all');
      return data;
    },
  });

  const { data: allTeams = [] } = useQuery<TeamWithMembers[]>({
    queryKey: ['teams', 'all'],
    queryFn: async () => {
      const { data } = await api.get('/teams/all');
      return data;
    },
  });

  useEffect(() => {
    if (usersError) toast.error('Failed to load users');
  }, [usersError]);

  const q = search.trim().toLowerCase();
  const filteredUsers = (users ?? []).filter((u) => {
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.workCode ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col min-h-screen">
      <div className="flex-1 px-6 py-6 max-w-4xl mx-auto w-full">
        {/* ── Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10 shrink-0">
              <Users className="w-5 h-5 text-primary" />
            </div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold">Users</h1>
              <span className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 rounded-full bg-muted text-xs font-medium text-muted-foreground">
                {users?.length ?? 0}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              <Input
                className={cn(fieldCls, 'pl-8 w-56')}
                placeholder="Search name, email, code…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* New user button */}
            <Button
              size="sm"
              variant="default"
              className="h-8 gap-1.5 text-xs shrink-0"
              onClick={() => {
                setShowAddForm((v) => !v);
                setEditingUserId(null);
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              New User
            </Button>
          </div>
        </div>

        {/* ── Add user form ── */}
        {showAddForm && (
          <AddUserForm onClose={() => setShowAddForm(false)} />
        )}

        {/* ── User list ── */}
        {isLoading ? (
          <div className="border border-border rounded-xl overflow-hidden">
            <Skeleton />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
            <Users className="w-10 h-10 opacity-20" />
            <p className="text-sm font-medium">
              {q ? 'No users match your search' : 'No users yet'}
            </p>
            {!q && (
              <p className="text-xs">Click &quot;New User&quot; to add one</p>
            )}
          </div>
        ) : (
          <div className="border border-border rounded-xl overflow-hidden">
            {filteredUsers.map((user) => (
              <UserRow
                key={user.id}
                user={user}
                allDepartments={allDepartments}
                allTeams={allTeams}
                isEditing={editingUserId === user.id}
                onStartEdit={() => {
                  setEditingUserId(user.id);
                  setShowAddForm(false);
                }}
                onCancelEdit={() => setEditingUserId(null)}
              />
            ))}
          </div>
        )}

        {/* Footer count */}
        {!isLoading && filteredUsers.length > 0 && (
          <p className="text-xs text-muted-foreground mt-3 text-right">
            {filteredUsers.length === (users?.length ?? 0)
              ? `${filteredUsers.length} user${filteredUsers.length !== 1 ? 's' : ''} total`
              : `${filteredUsers.length} of ${users?.length ?? 0} users`}
          </p>
        )}
      </div>
    </div>
  );
}
