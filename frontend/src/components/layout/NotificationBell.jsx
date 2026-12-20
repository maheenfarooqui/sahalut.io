import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { useSocket } from "../../hooks/useSocket";
import { notificationService } from "../../services/notification.service";
import { queryKeys } from "../../lib/queryKeys";
import { timeAgo } from "../../lib/format";
import { cn } from "../../lib/cn";
import { notificationLink } from "../../lib/notificationLink";
import Spinner from "../ui/Spinner";

// Unread count socket se live aata hai ("connected", "notification:new", "notification:count")
export default function NotificationBell() {
  const { unreadCount, setUnreadCount } = useSocket();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isPending } = useQuery({
    queryKey: queryKeys.notifications({ limit: 6 }),
    queryFn: () => notificationService.list({ limit: 6 }),
    enabled: open,
  });

  // Socket band ho (jaise Vercel par) tab bhi REST se count mil jaye
  useEffect(() => {
    notificationService.unreadCount().then(setUnreadCount).catch(() => {});
  }, [setUnreadCount]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const readOne = useMutation({
    mutationFn: notificationService.markRead,
    onSuccess: (res) => {
      setUnreadCount(res.unreadCount);
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
  const readAll = useMutation({
    mutationFn: notificationService.markAllRead,
    onSuccess: () => {
      setUnreadCount(0);
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const openNotification = (n) => {
    if (!n.read) readOne.mutate(n._id);
    setOpen(false);
    const to = notificationLink(n);
    if (to) navigate(to);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={open}
        className="relative grid size-10 place-items-center rounded-md text-heading hover:bg-mist-200"
      >
        <Bell className="size-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-brand-500 px-1 text-[11px] font-extrabold text-black">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-lg bg-surface shadow-lift ring-1 ring-white/10">
          <div className="flex items-center justify-between border-b border-mist-200 px-4 py-3">
            <p className="font-bold text-heading">Notifications</p>
            <button
              type="button"
              onClick={() => readAll.mutate()}
              disabled={!unreadCount || readAll.isPending}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-400 hover:underline disabled:opacity-50"
            >
              <CheckCheck className="size-3.5" aria-hidden="true" /> Mark all read
            </button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {isPending ? (
              <div className="grid place-items-center py-8">
                <Spinner />
              </div>
            ) : data.notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted">No notifications yet.</p>
            ) : (
              <ul className="divide-y divide-mist-200">
                {data.notifications.map((n) => (
                  <li key={n._id}>
                    <button
                      type="button"
                      onClick={() => openNotification(n)}
                      className={cn("flex w-full gap-3 px-4 py-3 text-left hover:bg-mist-50", !n.read && "bg-brand-100/40")}
                    >
                      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-brand-500")} />
                      <span className="min-w-0">
                        <span className="block text-sm font-bold text-heading">{n.title}</span>
                        <span className="line-clamp-2 block text-xs text-muted">{n.message}</span>
                        <span className="mt-0.5 block text-[11px] text-muted/80">{timeAgo(n.createdAt)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link
            to="/dashboard/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-mist-200 px-4 py-2.5 text-center text-sm font-bold text-brand-400 hover:bg-mist-50"
          >
            See all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
