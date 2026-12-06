import { lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, CalendarClock, CheckCircle2, ClipboardList, Search, Star, Wallet } from "lucide-react";
import StatCard from "../../components/ui/StatCard";
import Skeleton from "../../components/ui/Skeleton";
import Button from "../../components/ui/Button";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import { PageLoader } from "../../components/ui/Spinner";
import RecentBookings from "./RecentBookings";
import { useAuth } from "../../hooks/useAuth";
import { bookingService } from "../../services/booking.service";
import { walletService } from "../../services/wallet.service";
import { providerService } from "../../services/provider.service";
import { queryKeys } from "../../lib/queryKeys";
import { formatCurrency, formatNumber } from "../../lib/format";
import { ACTIVE_STATUSES } from "../../config/catalog";

const AdminOverview = lazy(() => import("./AdminOverview"));

// Sirf ginti chahiye: limit 1 se backend ka "total" mil jata hai
function useBookingCount(status) {
  const params = { status, limit: 1 };
  return useQuery({ queryKey: queryKeys.bookings(params), queryFn: () => bookingService.list(params), select: (d) => d.total });
}

function Welcome({ user, text, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-heading">Assalam-o-Alaikum, {user.username}</h2>
        <p className="mt-1 text-sm text-muted">{text}</p>
      </div>
      {action}
    </div>
  );
}

function CustomerOverview({ user }) {
  const wallet = useQuery({ queryKey: queryKeys.wallet, queryFn: walletService.get });
  const active = useBookingCount(ACTIVE_STATUSES.join(","));
  const completed = useBookingCount("Completed");
  const all = useBookingCount("");
  const recentParams = { limit: 6 };
  const recent = useQuery({ queryKey: queryKeys.bookings(recentParams), queryFn: () => bookingService.list(recentParams) });

  return (
    <div className="space-y-5">
      <Welcome
        user={user}
        text="Book home, health, bills and tutoring services, and follow each one live."
        action={
          <Button to="/dashboard/services">
            <Search className="size-4" aria-hidden="true" /> Book a service
          </Button>
        }
      />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard highlight label="Wallet balance" value={wallet.data ? formatCurrency(wallet.data.wallet.balance) : "-"} icon={Wallet} />
        <StatCard label="Active bookings" value={active.data ?? "-"} icon={CalendarClock} />
        <StatCard label="Completed" value={completed.data ?? "-"} icon={CheckCircle2} />
        <StatCard label="All bookings" value={all.data ?? "-"} icon={ClipboardList} />
      </div>
      {recent.isPending ? (
        <Skeleton className="h-72" />
      ) : (
        <RecentBookings bookings={recent.data?.bookings || []} role="customer" empty="No bookings yet. Find a verified provider to get started." />
      )}
    </div>
  );
}

function ProviderOverview({ user }) {
  const profile = useQuery({ queryKey: queryKeys.myProfile, queryFn: providerService.me });
  const requested = useBookingCount("Requested");
  const active = useBookingCount("Accepted,On the way,In Progress");
  const completed = useBookingCount("Completed");
  const reqParams = { status: ACTIVE_STATUSES.join(","), sort: "scheduled", limit: 6 };
  const upcoming = useQuery({ queryKey: queryKeys.bookings(reqParams), queryFn: () => bookingService.list(reqParams) });
  const p = profile.data;

  return (
    <div className="space-y-5">
      <Welcome user={user} text="New job requests arrive here live. Accept, travel, start and complete them step by step." />

      {profile.isPending ? (
        <Skeleton className="h-16" />
      ) : !p ? (
        <Alert type="info">
          You have not applied yet. <Button to="/dashboard/provider/apply" size="sm" className="ml-2">Upload documents</Button>
        </Alert>
      ) : p.status === "pending" ? (
        <Alert type="info">Your documents are under review. Customers can book you once an admin verifies them.</Alert>
      ) : p.status === "rejected" ? (
        <Alert>
          Application rejected: {p.rejectionReason}. <Button to="/dashboard/provider/apply" size="sm" variant="outline" className="ml-2">Re-apply</Button>
        </Alert>
      ) : (
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-surface p-4 shadow-card">
          <BadgeCheck className="size-6 text-emerald-400" aria-hidden="true" />
          <p className="font-bold text-heading">{p.businessName}</p>
          <Badge status="verified">Verified</Badge>
          <span className="text-sm text-muted">Customers can see and book you.</span>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard highlight label="New requests" value={requested.data ?? "-"} icon={ClipboardList} />
        <StatCard label="Jobs in progress" value={active.data ?? "-"} icon={CalendarClock} />
        <StatCard label="Completed jobs" value={completed.data ?? "-"} icon={CheckCircle2} />
        <StatCard label="Rating" value={p ? `${Number(p.ratingAvg || 0).toFixed(1)} (${formatNumber(p.ratingCount)})` : "-"} icon={Star} />
      </div>

      {upcoming.isPending ? (
        <Skeleton className="h-72" />
      ) : (
        <RecentBookings title="Upcoming and open jobs" bookings={upcoming.data?.bookings || []} role="provider" empty="No open jobs right now. New requests will pop up here." />
      )}
    </div>
  );
}

export default function OverviewPage() {
  const { user } = useAuth();
  if (user.role === "admin")
    return (
      <Suspense fallback={<PageLoader />}>
        <AdminOverview />
      </Suspense>
    );
  if (user.role === "provider") return <ProviderOverview user={user} />;
  return <CustomerOverview user={user} />;
}
