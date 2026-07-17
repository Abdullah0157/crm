'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard,
  Target,
  CalendarClock,
  CreditCard,
  Settings,
  Zap,
  Building2,
  Users,
  BarChart3,
  DollarSign,
  CalendarDays,
  FileText,
  Shield,
  Receipt,
  CheckSquare,
  UserCircle,
  Bell,
  Wallet,
  FileSignature,
  Search,
  Video,
  AlarmClock,
  GitBranch,
  FolderOpen,
  Sliders,
  Calendar,
  Target as TargetIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { UserRole } from '@/types';

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  roles?: UserRole[];
}

interface NavGroup {
  heading: string;
  items: NavItem[];
  roles?: UserRole[]; // If set, entire group is hidden for roles not in list
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'OVERVIEW',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      { label: 'Search',    href: '/search',    icon: Search },
    ],
  },
  {
    heading: 'SALES',
    items: [
      { label: 'Pipeline',   href: '/leads',      icon: GitBranch },
      { label: 'Follow-ups', href: '/follow-ups',  icon: CalendarClock },
      { label: 'Clients',    href: '/clients',     icon: Building2 },
    ],
  },
  {
    heading: 'FINANCE',
    roles: ['SuperAdmin', 'Manager'],
    items: [
      { label: 'Quotations', href: '/quotations', icon: FileText },
      { label: 'Invoices',   href: '/invoices',   icon: Receipt },
      { label: 'Payments',   href: '/payments',   icon: CreditCard },
      { label: 'Proposals',  href: '/contracts',  icon: FileSignature },
    ],
  },
  {
    heading: 'PRODUCTIVITY',
    items: [
      { label: 'Meetings',      href: '/meetings',      icon: Video },
      { label: 'Tasks',         href: '/tasks',         icon: CheckSquare },
      { label: 'Calendar',      href: '/calendar',      icon: Calendar },
      { label: 'Files',         href: '/leads',         icon: FolderOpen },
      { label: 'Reminders',     href: '/reminders',     icon: AlarmClock },
      { label: 'Notifications', href: '/notifications', icon: Bell },
    ],
  },
  {
    heading: 'ANALYTICS',
    items: [
      { label: 'Reports',      href: '/reports',       icon: BarChart3 },
      { label: 'Sales Targets',href: '/sales-targets', icon: TargetIcon },
      { label: 'Commissions',  href: '/commissions',   icon: DollarSign },
      { label: 'Audit Logs',   href: '/audit-logs',    icon: Shield, roles: ['SuperAdmin', 'Manager'] },
    ],
  },
  {
    heading: 'TEAM & CONFIG',
    items: [
      { label: 'Departments',     href: '/settings/departments',    icon: Building2, roles: ['SuperAdmin', 'Manager'] },
      { label: 'Users',           href: '/settings/users',          icon: Users,     roles: ['SuperAdmin'] },
      { label: 'App Settings',    href: '/settings',                icon: Settings,  roles: ['SuperAdmin'] },
      { label: 'Custom Fields',   href: '/settings/custom-fields',  icon: Sliders,   roles: ['SuperAdmin'] },
      { label: 'Bid Profiles',    href: '/settings/bid-profiles',   icon: Target,    roles: ['SuperAdmin', 'Agent'] },
      { label: 'Connects Budget', href: '/settings/connects-budget',icon: Wallet,    roles: ['SuperAdmin', 'Manager'] },
    ],
  },
  {
    heading: 'MY WORKSPACE',
    items: [
      { label: 'My Profile', href: '/profile', icon: UserCircle },
    ],
  },
];

interface SidebarProps {
  role: UserRole;
}

export function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === '/dashboard') return pathname === '/dashboard';
    if (href === '/settings' && pathname === '/settings') return true;
    if (href === '/settings') return false;
    return pathname.startsWith(href);
  };

  const visibleGroups = NAV_GROUPS
    .filter((group) => !group.roles || group.roles.includes(role))
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.roles || item.roles.includes(role)),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <aside className="w-60 shrink-0 h-screen sticky top-0 flex flex-col bg-sidebar">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-lg shadow-primary/25">
          <Zap className="w-4 h-4 text-white" strokeWidth={2.5} />
        </div>
        <div className="min-w-0">
          <p className="text-sidebar-foreground font-semibold text-sm leading-tight tracking-tight truncate">
            EliteTechlogix
          </p>
          <p className="text-sidebar-foreground/40 text-[10px] mt-0.5 leading-none tracking-wide uppercase">CRM</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-2 overflow-y-auto space-y-4">
        {visibleGroups.map((group) => (
          <div key={group.heading}>
            <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              {group.heading}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    className={cn(
                      'group relative flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium border',
                      'transition-all duration-150 ease-out',
                      'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                      active
                        ? 'bg-primary-600/20 text-primary-300 border-primary-500/20 bg-white/[0.07] text-sidebar-foreground border-white/[0.08]'
                        : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200 border-transparent',
                    )}
                  >
                    {active && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-primary" />
                    )}
                    <Icon
                      className={cn(
                        'w-[18px] h-[18px] shrink-0 transition-colors',
                        active ? 'text-primary' : 'text-slate-500 group-hover:text-slate-300',
                      )}
                      strokeWidth={active ? 2.25 : 1.75}
                    />
                    <span className="truncate leading-none">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Role badge + assignments */}
      <UserFooter role={role} />
    </aside>
  );
}

interface ProfileForSidebar {
  role: string;
  teamMemberships?: Array<{ team: { name: string; department: { name: string } } }>;
  managedDepartments?: Array<{ department: { name: string } }>;
}

function UserFooter({ role }: { role: UserRole }) {
  const { data: profile } = useQuery<ProfileForSidebar>({
    queryKey: ['profile'],
    queryFn: async () => {
      const res = await api.get('/profile');
      return res.data;
    },
    staleTime: 60_000,
  });

  const teamNames = profile?.teamMemberships?.map((t) => t.team.name) ?? [];
  const deptNames = profile?.managedDepartments?.map((d) => d.department.name) ?? [];

  return (
    <div className="px-4 py-4 space-y-1.5">
      <div className="flex items-center gap-2 px-1">
        <span className="text-[10px] font-medium text-sidebar-foreground/40 uppercase tracking-wider">
          Signed in as
        </span>
        <span
          className={cn(
            'text-[10px] font-semibold px-1.5 py-0.5 rounded-full',
            role === 'SuperAdmin' && 'bg-primary/20 text-primary',
            role === 'Manager'    && 'bg-emerald-500/20 text-emerald-400',
            role === 'Agent'      && 'bg-amber-500/20 text-amber-400',
          )}
        >
          {role}
        </span>
      </div>
      {role === 'Agent' && teamNames.length > 0 && (
        <p className="px-1 text-[10px] text-sidebar-foreground/50 leading-tight truncate" title={teamNames.join(', ')}>
          Team: <span className="text-sidebar-foreground/70">{teamNames.join(', ')}</span>
        </p>
      )}
      {role === 'Manager' && deptNames.length > 0 && (
        <p className="px-1 text-[10px] text-sidebar-foreground/50 leading-tight truncate" title={deptNames.join(', ')}>
          Dept: <span className="text-sidebar-foreground/70">{deptNames.join(', ')}</span>
        </p>
      )}
    </div>
  );
}
