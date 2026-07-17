'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { io, Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import {
  Bell,
  CalendarDays,
  ArrowRight,
  UserCheck,
  DollarSign,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import type { CrmNotification } from '@/types';

// ── helpers ────────────────────────────────────────────────────────────────────

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function NotifIcon({ type }: { type: CrmNotification['type'] }) {
  switch (type) {
    case 'MeetingBooked':
      return <CalendarDays className="w-4 h-4 text-blue-500 shrink-0" />;
    case 'LeadStageChanged':
      return <ArrowRight className="w-4 h-4 text-orange-500 shrink-0" />;
    case 'LeadAssigned':
      return <UserCheck className="w-4 h-4 text-green-500 shrink-0" />;
    case 'PaymentAdded':
      return <DollarSign className="w-4 h-4 text-emerald-500 shrink-0" />;
    default:
      return <Bell className="w-4 h-4 text-muted-foreground shrink-0" />;
  }
}

// ── component ──────────────────────────────────────────────────────────────────

const SOCKET_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:3001';

export function NotificationBell() {
  const { token } = useAuthStore();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // ── socket ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!token) return;

    const socket: Socket = io(`${SOCKET_BASE}/notifications`, {
      auth: { token },
      transports: ['websocket'],
    });

    socket.on('notification', (notification: CrmNotification) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread'] });
      toast.info(notification.title);
    });

    return () => {
      socket.disconnect();
    };
  }, [token, queryClient]);

  // ── queries ────────────────────────────────────────────────────────────────
  const { data: notifications = [] } = useQuery<CrmNotification[]>({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications').then((r) => r.data),
    staleTime: 30_000,
  });

  const { data: unreadData } = useQuery<{ count: number }>({
    queryKey: ['notifications', 'unread'],
    queryFn: () => api.get('/notifications/unread-count').then((r) => r.data),
    staleTime: 30_000,
  });

  const unreadCount = unreadData?.count ?? 0;

  // ── outside click ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!open) return;

    function handleMouseDown(e: MouseEvent) {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [open]);

  // ── actions ────────────────────────────────────────────────────────────────
  async function markAllRead() {
    await api.patch('/notifications/read-all');
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['notifications', 'unread'] });
  }

  async function handleNotifClick(n: CrmNotification) {
    if (!n.isRead) {
      await api.patch(`/notifications/${n.id}/read`);
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread'] });
    }
    setOpen(false);
    if (n.referenceType === 'Lead' && n.referenceId) {
      router.push(`/leads/${n.referenceId}`);
    }
  }

  // ── render ─────────────────────────────────────────────────────────────────
  return (
    <div className="relative">
      {/* Bell button */}
      <button
        ref={buttonRef}
        onClick={() => setOpen((v) => !v)}
        className="relative w-8 h-8 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-0.5 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center leading-none">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div
          ref={panelRef}
          className="fixed mt-2 right-4 z-50 w-80 max-h-96 overflow-y-auto rounded-lg border border-border bg-background shadow-lg flex flex-col"
          style={{ top: '56px' }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-3 py-2.5 border-b border-border sticky top-0 bg-background z-10">
            <span className="text-sm font-semibold text-foreground">Notifications</span>
            {notifications.some((n) => !n.isRead) && (
              <button
                onClick={markAllRead}
                className="text-xs text-primary hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>

          {/* List */}
          {notifications.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
              No notifications
            </div>
          ) : (
            <ul>
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => handleNotifClick(n)}
                    className={cn(
                      'w-full text-left flex items-start gap-2.5 px-3 py-2.5 hover:bg-accent transition-colors border-b border-border/50 last:border-0',
                      !n.isRead && 'bg-primary/5',
                    )}
                  >
                    <div className="mt-0.5">
                      <NotifIcon type={n.type} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={cn(
                          'text-xs leading-snug truncate',
                          n.isRead
                            ? 'text-muted-foreground font-normal'
                            : 'text-foreground font-semibold',
                        )}
                      >
                        {n.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5 leading-snug">
                        {n.message}
                      </p>
                    </div>
                    <span className="text-[10px] text-muted-foreground shrink-0 mt-0.5 whitespace-nowrap">
                      {timeAgo(n.createdOn)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
