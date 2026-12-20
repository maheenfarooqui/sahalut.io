import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import Pagination from "../../components/common/Pagination";
import { QueryError } from "../../components/common/QueryState";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Skeleton from "../../components/ui/Skeleton";
import EmptyState from "../../components/ui/EmptyState";
import { notificationService } from "../../services/notification.service";
import { useSocket } from "../../hooks/useSocket";
import { queryKeys } from "../../lib/queryKeys";
import { formatDateTime } from "../../lib/format";
import { cn } from "../../lib/cn";
import { notificationLink } from "../../lib/notificationLink";

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const { unreadCount, setUnreadCount } = useSocket();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const params = { page, limit: 20, ...(unreadOnly ? { unread: "true" } : {}) };
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: queryKeys.notifications(params),
    queryFn: () => notificationService.list(params),
  });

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

  return (
    <div>
      <PageHeader
        title="Notifications"
        description={`Saved on the server, so you see them even if you were offline. ${unreadCount} unread.`}
        action={
          <div className="flex gap-2">
            <Button variant={unreadOnly ? "navy" : "outline"} size="sm" onClick={() => { setUnreadOnly((v) => !v); setPage(1); }}>
              {unreadOnly ? "Showing unread" : "Show unread only"}
            </Button>
            <Button size="sm" disabled={!unreadCount} loading={readAll.isPending} onClick={() => readAll.mutate()}>
              <CheckCheck className="size-4" aria-hidden="true" /> Mark all read
            </Button>
          </div>
        }
      />

      {isError ? (
        <QueryError error={error} onRetry={refetch} />
      ) : isPending ? (
        <Skeleton className="h-80" />
      ) : data.notifications.length === 0 ? (
        <Card>
          <EmptyState icon={Bell} title="Nothing here" text="Booking updates, payments and verification results show up here." />
        </Card>
      ) : (
        <>
          <Card>
            <ul className="divide-y divide-mist-200">
              {data.notifications.map((n) => (
                <li key={n._id} className={cn("flex flex-wrap items-start gap-4 px-5 py-4", !n.read && "bg-brand-100/30")}>
                  <span className={cn("mt-2 size-2.5 shrink-0 rounded-full", n.read ? "bg-mist-300" : "bg-brand-500")} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-heading">
                      {n.title} {!n.read && <span className="sr-only">(unread)</span>}
                    </p>
                    <p className="text-sm text-ink">{n.message}</p>
                    <p className="mt-1 text-xs text-muted">{formatDateTime(n.createdAt)}</p>
                  </div>
                  <div className="flex gap-2">
                    {notificationLink(n) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (!n.read) readOne.mutate(n._id);
                          navigate(notificationLink(n));
                        }}
                      >
                        {n.type === "slot_open" ? "Book now" : "Open booking"}
                      </Button>
                    )}
                    {!n.read && (
                      <Button size="sm" variant="ghost" onClick={() => readOne.mutate(n._id)}>
                        Mark read
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>
      )}
    </div>
  );
}
