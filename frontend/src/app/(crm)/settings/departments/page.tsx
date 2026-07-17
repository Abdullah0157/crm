'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { confirmToast } from '@/lib/confirm';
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
  ChevronDown,
  ChevronUp,
  Users,
  Building2,
  Trash2,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import type { UserRole, TeamRole } from '@/types';

// ─── Local types ──────────────────────────────────────────────────────────────

interface TeamMember {
  id: number;
  teamId: number;
  userId: number;
  crmRole: TeamRole;
  user: {
    id: number;
    fullName: string;
    email: string;
    workCode?: string | null;
    role: UserRole;
  };
}

interface Team {
  id: number;
  departmentId: number;
  name: string;
  description?: string | null;
  isActive: boolean;
  createdOn: string;
  members: TeamMember[];
}

interface Department {
  id: number;
  name: string;
  description?: string | null;
  isActive: boolean;
  createdOn: string;
  teams: Team[];
  managers: { userId: number }[];
}

interface DeptManager {
  id: number; // assignmentId
  userId: number;
  departmentId: number;
  user: {
    id: number;
    fullName: string;
    email: string;
    workCode?: string | null;
    role: UserRole;
  };
}

interface CrmUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  workCode?: string | null;
  isActive: boolean;
  createdOn: string;
}

// ─── Shared field class ───────────────────────────────────────────────────────

const fieldCls =
  'h-8 text-sm border border-input rounded-md px-2 bg-background outline-none focus:ring-1 focus:ring-ring';

// ─── Avatar initial ───────────────────────────────────────────────────────────

function Avatar({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary/15 text-primary text-xs font-semibold shrink-0">
      {initials}
    </span>
  );
}

// ─── Team role badge ──────────────────────────────────────────────────────────

function TeamRoleBadge({ role }: { role: TeamRole }) {
  const cls =
    role === 'TeamLeader'
      ? 'bg-violet-500/15 text-violet-700'
      : role === 'Agent'
      ? 'bg-sky-500/15 text-sky-700'
      : 'bg-slate-500/15 text-slate-600';
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium', cls)}>
      {role}
    </span>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <div className="space-y-1.5 p-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-10 bg-muted animate-pulse rounded-md" />
      ))}
    </div>
  );
}

// ─── Team Members Panel ───────────────────────────────────────────────────────

function TeamMembersPanel({
  team,
  allUsers,
}: {
  team: Team;
  allUsers: CrmUser[];
}) {
  const qc = useQueryClient();

  const [addUserId, setAddUserId] = useState('');
  const [addRole, setAddRole] = useState<TeamRole>('Agent');

  // Fetch all teams (with members) so we can tell which users are unassigned
  const { data: allTeams = [] } = useQuery<Team[]>({
    queryKey: ['teams', 'all'],
    queryFn: async () => {
      const { data } = await api.get('/teams/all');
      return data;
    },
    staleTime: 30_000,
  });

  // Map userId → array of team names they belong to (across all teams)
  const userTeamsMap = new Map<number, string[]>();
  for (const t of allTeams) {
    for (const m of (t.members ?? [])) {
      const list = userTeamsMap.get(m.userId) ?? [];
      list.push(t.name);
      userTeamsMap.set(m.userId, list);
    }
  }

  const invalidateTeams = () => {
    qc.invalidateQueries({ queryKey: ['teams'] });
    qc.invalidateQueries({ queryKey: ['departments'] });
  };

  const updateRoleMut = useMutation({
    mutationFn: ({ memberId, crmRole }: { memberId: number; crmRole: TeamRole }) =>
      api.patch(`/teams/${team.id}/members/${memberId}`, { crmRole }),
    onSuccess: () => {
      toast.success('Role updated');
      invalidateTeams();
    },
    onError: () => toast.error('Failed to update role'),
  });

  const removeMemberMut = useMutation({
    mutationFn: (memberId: number) => api.delete(`/teams/${team.id}/members/${memberId}`),
    onSuccess: () => {
      toast.success('Member removed');
      invalidateTeams();
    },
    onError: () => toast.error('Failed to remove member'),
  });

  const addMemberMut = useMutation({
    mutationFn: ({ userId, crmRole }: { userId: number; crmRole: TeamRole }) =>
      api.post(`/teams/${team.id}/members`, { userId, crmRole }),
    onSuccess: () => {
      toast.success('Member added');
      setAddUserId('');
      setAddRole('Agent');
      invalidateTeams();
    },
    onError: () => toast.error('Failed to add member'),
  });

  const memberUserIds = new Set(team.members.map((m) => m.userId));

  // Build userId → departmentId from all existing team memberships
  const userDeptMap = new Map<number, number>();
  for (const t of allTeams) {
    for (const m of (t.members ?? [])) {
      userDeptMap.set(m.userId, t.departmentId);
    }
  }

  const eligibleUsers = allUsers.filter((u) => {
    if (!u.isActive || u.role !== 'Agent' || memberUserIds.has(u.id)) return false;
    const assignedDept = userDeptMap.get(u.id);
    // Show if: not in any team yet (unassigned), OR in a team within THIS department
    return assignedDept === undefined || assignedDept === team.departmentId;
  });

  const handleRemove = (memberId: number, name: string) => {
    confirmToast({
      title: `Remove ${name} from this team?`,
      description: 'They will no longer see leads assigned to this team.',
      confirmLabel: 'Remove',
      destructive: true,
      onConfirm: () => removeMemberMut.mutate(memberId),
    });
  };

  const handleAdd = () => {
    if (!addUserId) return toast.error('Select a user');
    addMemberMut.mutate({ userId: Number(addUserId), crmRole: addRole });
  };

  return (
    <div className="mt-1 mb-2 ml-4 border-l-2 border-border pl-3 space-y-1">
      {team.members.length === 0 && (
        <p className="text-xs text-muted-foreground py-2 italic">No members yet.</p>
      )}
      {team.members.map((m) => (
        <div
          key={m.id}
          className="flex items-center gap-2 py-1.5 px-2 rounded-md hover:bg-muted/30 transition-colors"
        >
          <Avatar name={m.user.fullName} />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium leading-tight truncate">{m.user.fullName}</p>
            {m.user.workCode && (
              <p className="text-xs text-muted-foreground">{m.user.workCode}</p>
            )}
          </div>
          <select
            className={cn(fieldCls, 'w-28 text-xs')}
            value={m.crmRole}
            onChange={(e) =>
              updateRoleMut.mutate({ memberId: m.id, crmRole: e.target.value as TeamRole })
            }
          >
            <option value="TeamLeader">TeamLeader</option>
            <option value="Agent">Agent</option>
            <option value="Assister">Assister</option>
          </select>
          <TeamRoleBadge role={m.crmRole} />
          <button
            className="text-muted-foreground hover:text-destructive p-1 rounded transition-colors shrink-0"
            onClick={() => handleRemove(m.id, m.user.fullName)}
            title="Remove member"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}

      {/* Add member row */}
      {(() => {
        const unassigned = eligibleUsers.filter((u) => !userTeamsMap.has(u.id));
        const assignedElsewhere = eligibleUsers.filter((u) => userTeamsMap.has(u.id));
        return (
          <div className="pt-1.5 pb-1">
            {unassigned.length > 0 && (
              <p className="text-[10px] font-medium text-emerald-600 mb-1 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {unassigned.length} agent{unassigned.length !== 1 ? 's' : ''} not assigned to any team
              </p>
            )}
            <div className="flex items-center gap-2">
              <select
                className={cn(fieldCls, 'flex-1 min-w-0 text-xs')}
                value={addUserId}
                onChange={(e) => setAddUserId(e.target.value)}
              >
                <option value="">— Add member —</option>
                {unassigned.length > 0 && (
                  <optgroup label={`Unassigned (${unassigned.length})`}>
                    {unassigned.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName}{u.workCode ? ` (${u.workCode})` : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                {assignedElsewhere.length > 0 && (
                  <optgroup label={`In another team in this dept (${assignedElsewhere.length})`}>
                    {assignedElsewhere.map((u) => {
                      const teams = userTeamsMap.get(u.id) ?? [];
                      return (
                        <option key={u.id} value={u.id}>
                          {u.fullName}{u.workCode ? ` (${u.workCode})` : ''} — in {teams.join(', ')}
                        </option>
                      );
                    })}
                  </optgroup>
                )}
              </select>
              <select
                className={cn(fieldCls, 'w-28 text-xs')}
                value={addRole}
                onChange={(e) => setAddRole(e.target.value as TeamRole)}
              >
                <option value="TeamLeader">TeamLeader</option>
                <option value="Agent">Agent</option>
                <option value="Assister">Assister</option>
              </select>
              <Button
                size="sm"
                className="h-7 text-xs shrink-0"
                onClick={handleAdd}
                disabled={addMemberMut.isPending || !addUserId}
              >
                {addMemberMut.isPending ? 'Adding…' : 'Add'}
              </Button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

// ─── Teams Section ────────────────────────────────────────────────────────────

function TeamsSection({
  dept,
  allUsers,
  isSuperAdmin,
}: {
  dept: Department;
  allUsers: CrmUser[];
  isSuperAdmin: boolean;
}) {
  const qc = useQueryClient();
  const [showAddTeam, setShowAddTeam] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', description: '' });
  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
  const [editTeamForm, setEditTeamForm] = useState({ name: '', description: '' });
  const [expandedTeamIds, setExpandedTeamIds] = useState<Set<number>>(new Set());

  const { data: teams, isLoading, isError: teamsError } = useQuery<Team[]>({
    queryKey: ['teams', 'all', dept.id],
    queryFn: async () => {
      const { data } = await api.get(`/teams/all?departmentId=${dept.id}`);
      return data;
    },
    enabled: !!dept.id,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['teams'] });
    qc.invalidateQueries({ queryKey: ['departments'] });
  };

  useEffect(() => {
    if (teamsError) toast.error('Failed to load teams');
  }, [teamsError]);

  const deleteTeamMut = useMutation({
    mutationFn: (id: number) => api.delete(`/teams/${id}`),
    onSuccess: () => {
      toast.success('Team deleted');
      invalidate();
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Failed to delete team';
      toast.error(msg);
    },
  });

  const createTeamMut = useMutation({
    mutationFn: (body: { name: string; departmentId: number; description?: string }) =>
      api.post('/teams', body),
    onSuccess: () => {
      toast.success('Team created');
      setAddForm({ name: '', description: '' });
      setShowAddTeam(false);
      invalidate();
    },
    onError: () => toast.error('Failed to create team'),
  });

  const updateTeamMut = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Partial<{ name: string; description: string; isActive: boolean }> }) =>
      api.patch(`/teams/${id}`, body),
    onSuccess: (_, variables) => {
      let msg = 'Team updated';
      if (variables.body.isActive === true) msg = 'Team activated';
      else if (variables.body.isActive === false) msg = 'Team deactivated';
      toast.success(msg);
      setEditingTeamId(null);
      invalidate();
    },
    onError: () => toast.error('Failed to update team'),
  });

  const toggleExpand = (teamId: number) => {
    setExpandedTeamIds((prev) => {
      const next = new Set(prev);
      if (next.has(teamId)) next.delete(teamId);
      else next.add(teamId);
      return next;
    });
  };

  const handleAddTeam = () => {
    if (!addForm.name.trim()) return toast.error('Team name is required');
    createTeamMut.mutate({
      name: addForm.name.trim(),
      departmentId: dept.id,
      description: addForm.description.trim() || undefined,
    });
  };

  const startEditTeam = (t: Team) => {
    setEditingTeamId(t.id);
    setEditTeamForm({ name: t.name, description: t.description ?? '' });
  };

  const handleUpdateTeam = (id: number) => {
    if (!editTeamForm.name.trim()) return toast.error('Team name is required');
    updateTeamMut.mutate({
      id,
      body: {
        name: editTeamForm.name.trim(),
        description: editTeamForm.description.trim() || undefined,
      },
    });
  };

  return (
    <div>
      {/* Section header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">{dept.name} Teams</h3>
          <span className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 rounded-full bg-muted text-xs font-medium text-muted-foreground">
            {teams?.length ?? 0}
          </span>
        </div>
        {isSuperAdmin && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1 text-xs"
            onClick={() => { setShowAddTeam((v) => !v); setEditingTeamId(null); }}
          >
            <Plus className="w-3 h-3" />
            New Team
          </Button>
        )}
      </div>

      {/* Add team form */}
      {showAddTeam && (
        <div className="bg-muted/30 rounded-lg p-3 mb-3 space-y-2 border border-border">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">New Team</p>
          <Input
            className={cn(fieldCls, 'w-full')}
            placeholder="Team name"
            value={addForm.name}
            onChange={(e) => setAddForm((f) => ({ ...f, name: e.target.value }))}
          />
          <textarea
            className="w-full text-sm border border-input rounded-md px-2 py-1.5 bg-background outline-none focus:ring-1 focus:ring-ring resize-none text-foreground placeholder:text-muted-foreground"
            rows={2}
            placeholder="Description (optional)"
            value={addForm.description}
            onChange={(e) => setAddForm((f) => ({ ...f, description: e.target.value }))}
          />
          <div className="flex gap-2">
            <Button size="sm" className="h-7 text-xs" onClick={handleAddTeam} disabled={createTeamMut.isPending}>
              {createTeamMut.isPending ? 'Saving…' : 'Save'}
            </Button>
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setShowAddTeam(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Teams list */}
      {isLoading ? (
        <Skeleton />
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          {(teams ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-6">No teams yet.</p>
          )}
          {(teams ?? []).map((t) => (
            <div key={t.id} className={cn('border-b border-border last:border-0', !t.isActive && 'opacity-60')}>
              {/* Team row */}
              <div className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-muted/20 transition-colors">
                {editingTeamId === t.id ? (
                  <>
                    <Input
                      className={cn(fieldCls, 'flex-1 min-w-0')}
                      value={editTeamForm.name}
                      onChange={(e) => setEditTeamForm((f) => ({ ...f, name: e.target.value }))}
                      autoFocus
                    />
                    <Input
                      className={cn(fieldCls, 'flex-1 min-w-0')}
                      placeholder="Description"
                      value={editTeamForm.description}
                      onChange={(e) => setEditTeamForm((f) => ({ ...f, description: e.target.value }))}
                    />
                    <button
                      className="text-emerald-600 hover:text-emerald-700 p-1 rounded shrink-0"
                      onClick={() => handleUpdateTeam(t.id)}
                      disabled={updateTeamMut.isPending}
                      title="Save"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      className="text-muted-foreground hover:text-foreground p-1 rounded shrink-0"
                      onClick={() => setEditingTeamId(null)}
                      title="Cancel"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <span
                      className={cn(
                        'w-2.5 h-2.5 rounded-full shrink-0',
                        t.isActive ? 'bg-emerald-500' : 'bg-muted-foreground/40',
                      )}
                    />
                    <span className="flex-1 text-sm font-medium truncate">{t.name}</span>
                    {t.description && (
                      <span className="text-xs text-muted-foreground truncate max-w-32 hidden sm:block">
                        {t.description}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-muted text-xs text-muted-foreground shrink-0">
                      <Users className="w-3 h-3" />
                      {t.members?.length ?? 0}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {isSuperAdmin && (
                        <>
                          <button
                            className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                            onClick={() => startEditTeam(t)}
                            title="Edit team"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                            onClick={() => {
                              if (!t.isActive) {
                                updateTeamMut.mutate({ id: t.id, body: { isActive: true } });
                                return;
                              }
                              confirmToast({
                                title: `Deactivate team "${t.name}"?`,
                                description: 'It will be hidden from dropdowns until reactivated. Members and leads stay linked.',
                                confirmLabel: 'Deactivate',
                                destructive: true,
                                onConfirm: () => updateTeamMut.mutate({ id: t.id, body: { isActive: false } }),
                              });
                            }}
                            title={t.isActive ? 'Deactivate' : 'Activate'}
                          >
                            {t.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            className="text-muted-foreground hover:text-destructive p-1 rounded hover:bg-muted transition-colors"
                            onClick={() => {
                              confirmToast({
                                title: `Delete team "${t.name}"?`,
                                description: 'This cannot be undone. Teams with active leads cannot be deleted.',
                                confirmLabel: 'Delete',
                                destructive: true,
                                onConfirm: () => deleteTeamMut.mutate(t.id),
                              });
                            }}
                            disabled={deleteTeamMut.isPending}
                            title="Delete team"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                        onClick={() => toggleExpand(t.id)}
                        title={expandedTeamIds.has(t.id) ? 'Collapse' : 'Expand members'}
                      >
                        {expandedTeamIds.has(t.id) ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Members expanded */}
              {expandedTeamIds.has(t.id) && (
                <TeamMembersPanel team={t} allUsers={allUsers} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Right panel — Dept detail ────────────────────────────────────────────────

function DeptDetailPanel({
  dept,
  allUsers,
  isSuperAdmin,
}: {
  dept: Department;
  allUsers: CrmUser[];
  isSuperAdmin: boolean;
}) {
  const qc = useQueryClient();
  const [showAssignManager, setShowAssignManager] = useState(false);
  const [assignUserId, setAssignUserId] = useState('');

  const { data: managers, isLoading: managersLoading, isError: managersError } = useQuery<DeptManager[]>({
    queryKey: ['dept-managers', dept.id],
    queryFn: async () => {
      const { data } = await api.get(`/departments/${dept.id}/managers`);
      return data;
    },
    enabled: !!dept.id,
  });

  const invalidateManagers = () => {
    qc.invalidateQueries({ queryKey: ['dept-managers', dept.id] });
    qc.invalidateQueries({ queryKey: ['departments'] });
  };

  useEffect(() => {
    if (managersError) toast.error('Failed to load managers');
  }, [managersError]);

  const assignManagerMut = useMutation({
    mutationFn: (userId: number) =>
      api.post(`/departments/${dept.id}/managers`, { userId }),
    onSuccess: () => {
      toast.success('Manager assigned');
      setAssignUserId('');
      setShowAssignManager(false);
      invalidateManagers();
    },
    onError: () => toast.error('Failed to assign manager'),
  });

  const removeManagerMut = useMutation({
    mutationFn: (assignmentId: number) =>
      api.delete(`/departments/${dept.id}/managers/${assignmentId}`),
    onSuccess: () => {
      toast.success('Manager removed');
      invalidateManagers();
    },
    onError: () => toast.error('Failed to remove manager'),
  });

  const managerUserIds = new Set((managers ?? []).map((m) => m.userId));

  const eligibleManagers = allUsers.filter(
    (u) => u.role === 'Manager' && !managerUserIds.has(u.id),
  );

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Dept info header */}
      <div className="flex items-start gap-3">
        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 shrink-0">
          <Building2 className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-lg font-semibold leading-tight">{dept.name}</h2>
          {dept.description && (
            <p className="text-sm text-muted-foreground mt-0.5">{dept.description}</p>
          )}
          <span
            className={cn(
              'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium mt-1',
              dept.isActive
                ? 'bg-emerald-500/10 text-emerald-600'
                : 'bg-muted text-muted-foreground',
            )}
          >
            {dept.isActive ? 'Active' : 'Inactive'}
          </span>
        </div>
      </div>

      {/* ── Section A: Managers ── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Managers</h3>
          {isSuperAdmin && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1 text-xs"
              onClick={() => setShowAssignManager((v) => !v)}
            >
              <Plus className="w-3 h-3" />
              Assign Manager
            </Button>
          )}
        </div>

        {/* Assign manager form */}
        {showAssignManager && (
          <div className="flex items-center gap-2 mb-3 p-3 bg-muted/30 rounded-lg border border-border">
            <select
              className={cn(fieldCls, 'flex-1')}
              value={assignUserId}
              onChange={(e) => setAssignUserId(e.target.value)}
            >
              <option value="">— Select manager —</option>
              {eligibleManagers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}{u.workCode ? ` (${u.workCode})` : ''}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              className="h-8 text-xs shrink-0"
              onClick={() => {
                if (!assignUserId) return toast.error('Select a manager');
                assignManagerMut.mutate(Number(assignUserId));
              }}
              disabled={assignManagerMut.isPending || !assignUserId}
            >
              {assignManagerMut.isPending ? 'Assigning…' : 'Assign'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 text-xs shrink-0"
              onClick={() => { setShowAssignManager(false); setAssignUserId(''); }}
            >
              Cancel
            </Button>
          </div>
        )}

        {/* Managers list */}
        {managersLoading ? (
          <Skeleton />
        ) : (managers ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground italic">No managers assigned.</p>
        ) : (
          <div className="rounded-lg border border-border overflow-hidden">
            {(managers ?? []).map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-3 px-4 py-2.5 border-b border-border last:border-0 hover:bg-muted/20 transition-colors"
              >
                <Avatar name={m.user.fullName} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{m.user.fullName}</p>
                  <p className="text-xs text-muted-foreground">{m.user.workCode ?? m.user.email}</p>
                </div>
                {isSuperAdmin && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                    onClick={() => removeManagerMut.mutate(m.id)}
                    disabled={removeManagerMut.isPending}
                  >
                    Remove
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Separator */}
      <div className="border-t border-border" />

      {/* ── Section B: Teams ── */}
      <TeamsSection dept={dept} allUsers={allUsers} isSuperAdmin={isSuperAdmin} />
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function DepartmentsPage() {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isSuperAdmin = user?.role === 'SuperAdmin';
  const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null);
  const [showAddDept, setShowAddDept] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', description: '' });
  const [editingDeptId, setEditingDeptId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({ name: '', description: '' });

  const { data: departments, isLoading, isError: deptsError } = useQuery<Department[]>({
    queryKey: ['departments', 'all'],
    queryFn: async () => {
      const { data } = await api.get('/departments/all');
      return data;
    },
  });

  useEffect(() => {
    if (deptsError) toast.error('Failed to load departments');
  }, [deptsError]);

  const { data: allUsers = [] } = useQuery<CrmUser[]>({
    queryKey: ['users', 'all'],
    queryFn: async () => {
      const { data } = await api.get('/users/all');
      return data;
    },
  });

  const invalidateDepts = () =>
    qc.invalidateQueries({ queryKey: ['departments'] });

  const createDeptMut = useMutation({
    mutationFn: (body: { name: string; description?: string }) =>
      api.post('/departments', body),
    onSuccess: () => {
      toast.success('Department created');
      setAddForm({ name: '', description: '' });
      setShowAddDept(false);
      invalidateDepts();
    },
    onError: () => toast.error('Failed to create department'),
  });

  const updateDeptMut = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: number;
      body: Partial<{ name: string; description: string; isActive: boolean }>;
    }) => api.patch(`/departments/${id}`, body),
    onSuccess: (_, variables) => {
      let msg = 'Department updated';
      if (variables.body.isActive === true) msg = 'Department activated';
      else if (variables.body.isActive === false) msg = 'Department deactivated';
      toast.success(msg);
      setEditingDeptId(null);
      invalidateDepts();
    },
    onError: () => toast.error('Failed to update department'),
  });

  const handleAddDept = () => {
    if (!addForm.name.trim()) return toast.error('Name is required');
    createDeptMut.mutate({
      name: addForm.name.trim(),
      description: addForm.description.trim() || undefined,
    });
  };

  const startEditDept = (d: Department, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingDeptId(d.id);
    setEditForm({ name: d.name, description: d.description ?? '' });
  };

  const handleUpdateDept = (id: number) => {
    if (!editForm.name.trim()) return toast.error('Name is required');
    updateDeptMut.mutate({
      id,
      body: {
        name: editForm.name.trim(),
        description: editForm.description.trim() || undefined,
      },
    });
  };

  const selectedDept = (departments ?? []).find((d) => d.id === selectedDeptId) ?? null;

  return (
    <div className="flex h-full min-h-screen">
      {/* ── Left Panel ── */}
      <aside className="w-[300px] shrink-0 border-r border-border bg-muted/20 flex flex-col">
        {/* Left header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold">Departments</h1>
            <span className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 rounded-full bg-muted text-xs font-medium text-muted-foreground">
              {departments?.length ?? 0}
            </span>
          </div>
          {isSuperAdmin && (
            <Button
              size="sm"
              variant="default"
              className="h-7 gap-1 text-xs"
              onClick={() => { setShowAddDept((v) => !v); setEditingDeptId(null); }}
            >
              <Plus className="w-3 h-3" />
              New
            </Button>
          )}
        </div>

        {/* Add dept form */}
        {showAddDept && (
          <div className="mx-3 mt-3 p-3 bg-muted/30 rounded-lg border border-border space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              New Department
            </p>
            <Input
              className={cn(fieldCls, 'w-full')}
              placeholder="Department name"
              value={addForm.name}
              onChange={(e) => setAddForm((f) => ({ ...f, name: e.target.value }))}
              autoFocus
            />
            <textarea
              className="w-full text-sm border border-input rounded-md px-2 py-1.5 bg-background outline-none focus:ring-1 focus:ring-ring resize-none text-foreground placeholder:text-muted-foreground"
              rows={2}
              placeholder="Description (optional)"
              value={addForm.description}
              onChange={(e) => setAddForm((f) => ({ ...f, description: e.target.value }))}
            />
            <div className="flex gap-2">
              <Button
                size="sm"
                className="h-7 text-xs"
                onClick={handleAddDept}
                disabled={createDeptMut.isPending}
              >
                {createDeptMut.isPending ? 'Saving…' : 'Save'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs"
                onClick={() => setShowAddDept(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Dept list */}
        <div className="flex-1 overflow-y-auto py-2">
          {isLoading ? (
            <Skeleton />
          ) : (departments ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No departments yet.</p>
          ) : (
            (departments ?? []).map((d) => (
              <div
                key={d.id}
                onClick={() => {
                  if (editingDeptId === d.id) return;
                  setSelectedDeptId(d.id);
                }}
                className={cn(
                  'group flex items-start gap-2.5 px-3 py-2.5 mx-2 my-0.5 rounded-md cursor-pointer transition-colors border border-transparent',
                  selectedDeptId === d.id
                    ? 'bg-primary/10 border-l-2 border-primary rounded-l-none'
                    : 'hover:bg-muted/40',
                  !d.isActive && 'opacity-60',
                )}
              >
                {editingDeptId === d.id ? (
                  <div
                    className="flex-1 space-y-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Input
                      className={cn(fieldCls, 'w-full')}
                      value={editForm.name}
                      onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                      autoFocus
                    />
                    <Input
                      className={cn(fieldCls, 'w-full')}
                      placeholder="Description"
                      value={editForm.description}
                      onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                    />
                    <div className="flex gap-1.5 pt-0.5">
                      <button
                        className="text-emerald-600 hover:text-emerald-700 p-1 rounded"
                        onClick={() => handleUpdateDept(d.id)}
                        disabled={updateDeptMut.isPending}
                        title="Save"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        className="text-muted-foreground hover:text-foreground p-1 rounded"
                        onClick={() => setEditingDeptId(null)}
                        title="Cancel"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Color dot */}
                    <span
                      className={cn(
                        'w-2.5 h-2.5 rounded-full shrink-0 mt-1',
                        d.isActive ? 'bg-emerald-500' : 'bg-muted-foreground/40',
                      )}
                    />
                    {/* Name + desc */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium leading-tight truncate">{d.name}</p>
                      {d.description && (
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          {d.description}
                        </p>
                      )}
                    </div>
                    {/* Action icons — SA only, visible on group hover */}
                    {isSuperAdmin && (
                      <div
                        className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                          onClick={(e) => startEditDept(d, e)}
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                          onClick={() => {
                            if (!d.isActive) {
                              updateDeptMut.mutate({ id: d.id, body: { isActive: true } });
                              return;
                            }
                            confirmToast({
                              title: `Deactivate ${d.name}?`,
                              description: 'It will be hidden from dropdowns until reactivated. Managers, teams, and leads stay linked.',
                              confirmLabel: 'Deactivate',
                              destructive: true,
                              onConfirm: () => updateDeptMut.mutate({ id: d.id, body: { isActive: false } }),
                            });
                          }}
                          title={d.isActive ? 'Deactivate' : 'Activate'}
                        >
                          {d.isActive ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </aside>

      {/* ── Right Panel ── */}
      <main className="flex-1 overflow-y-auto">
        {!selectedDept ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground">
            <Building2 className="w-12 h-12 opacity-20" />
            <p className="text-sm font-medium">Select a department</p>
            <p className="text-xs">Choose a department from the left to view details</p>
          </div>
        ) : (
          <DeptDetailPanel dept={selectedDept} allUsers={allUsers} isSuperAdmin={isSuperAdmin} />
        )}
      </main>
    </div>
  );
}
