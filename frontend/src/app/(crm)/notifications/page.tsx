'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Bell, CheckCheck } from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Notification {
  id: number;
  message: string;
  title: string;
  type: string;
  isRead: boolean;
  entityId: number | null;
  entityType: string | null;
  createdOn: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

const TYPE_COLORS: Record<string, string> = {
  FollowUp:    'bg-blue-500',
  Meeting:     'bg-violet-500',
  Payment:     'bg-emerald-500',
  Task:        'bg-amber-500',
  StageChange: 'bg-primary',
  Quotation:   'bg-sky-500',
};

function typeColor(type: string) {
  return TYPE_COLORS[type] ?? 'bg-zinc-500';
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function NotificationsPage() {
  const qc = useQueryClient();

  const { data: notifications = [], isLoading } = useQuery<Notification[]>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await api.get('/notifications');
      return res.data;
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await api.patch(`/notifications/${id}/read`, {});
      return res.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
    onError: () => toast.error('Failed to mark as read'),
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const res = await api.patch('/notifications/read-all', {});
      return res.data;
    },
    onSuccess: () => {
      toast.success('All notifications marked as read');
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: () => toast.error('Failed to mark all as read'),
  });

  const unread = notifications.filter((n) => !n.isRead);
  const read = notifications.filter((n) => n.isRead);

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="border-b border-border/40 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Bell className="w-5 h-5 text-primary" />
            <h1 className="text-xl font-semibold text-foreground">Notifications</h1>
            {unread.length > 0 && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                {unread.length} unread
              </span>
            )}
          </div>

          {unread.length > 0 && (
            <button
              onClick={() => markAllReadMutation.mutate()}
              disabled={markAllReadMutation.isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-50"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark all read
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
        {isLoading ? (
          <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
            Loading notifications…
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-60 gap-3 text-center">
            <Bell className="w-10 h-10 text-muted-foreground/30" />
            <p className="text-sm font-medium text-muted-foreground">No notifications yet</p>
            <p className="text-xs text-muted-foreground/60">You're all caught up</p>
          </div>
        ) : (
          <>
            {/* Unread */}
            {unread.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-2">
                  Unread · {unread.length}
                </p>
                <div className="space-y-1">
                  {unread.map((n) => (
                    <NotificationRow
                      key={n.id}
                      notification={n}
                      onMarkRead={() => markReadMutation.mutate(n.id)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Read */}
            {read.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Read · {read.length}
                </p>
                <div className="space-y-1">
                  {read.map((n) => (
                    <NotificationRow
                      key={n.id}
                      notification={n}
                      onMarkRead={() => {}}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ─── Notification Row ─────────────────────────────────────────────────────────

function NotificationRow({
  notification: n,
  onMarkRead,
}: {
  notification: Notification;
  onMarkRead: () => void;
}) {
  return (
    <div
      onClick={() => !n.isRead && onMarkRead()}
      className={cn(
        'group flex items-start gap-3 px-4 py-3 rounded-xl border transition-colors',
        n.isRead
          ? 'bg-card border-border/30 hover:border-border/50'
          : 'bg-card border-border/30 hover:border-primary/30 cursor-pointer',
      )}
    >
      {/* Dot */}
      <div className="mt-1.5 shrink-0">
        <div
          className={cn(
            'w-2 h-2 rounded-full',
            n.isRead ? 'bg-muted-foreground/30' : typeColor(n.type),
          )}
        />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 space-y-0.5">
        <p className={cn('text-sm', n.isRead ? 'text-muted-foreground' : 'text-foreground font-medium')}>
          {n.title}
        </p>
        <p className="text-xs text-muted-foreground line-clamp-2">{n.message}</p>
      </div>

      {/* Right side */}
      <div className="shrink-0 flex flex-col items-end gap-1.5">
        <span className="text-[11px] text-muted-foreground">{timeAgo(n.createdOn)}</span>
        {n.type && (
          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground">
            {n.type}
          </span>
        )}
      </div>
    </div>
  );
}
