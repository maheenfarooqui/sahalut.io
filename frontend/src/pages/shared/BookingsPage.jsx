import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ClipboardList, Search } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import FilterBar from "../../components/common/FilterBar";
import Pagination from "../../components/common/Pagination";
import { QueryError } from "../../components/common/QueryState";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Skeleton from "../../components/ui/Skeleton";
import EmptyState from "../../components/ui/EmptyState";
import { bookingService } from "../../services/booking.service";
import { useAuth } from "../../hooks/useAuth";
import { useDebounce } from "../../hooks/useDebounce";
import { queryKeys } from "../../lib/queryKeys";
import { formatCurrency, formatDate } from "../../lib/format";
import { ACTIVE_STATUSES, AREAS, BOOKING_STATUSES, CATEGORIES } from "../../config/catalog";

const copy = {
  customer: { title: "My bookings", text: "Every service you have booked. Open one to track it live." },
  provider: { title: "My jobs", text: "Jobs customers booked with you. New requests appear here live." },
  admin: { title: "All bookings", text: "Search by tracking number and filter by status, category, area or date." },
};

export default function BookingsPage() {
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const debouncedQ = useDebounce(q);

  const get = (k) => params.get(k) || "";
  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: true });
  };

  const filters = {
    status: get("status"),
    category: get("category"),
    area: get("area"),
    from: get("from"),
    to: get("to"),
    q: debouncedQ,
    page: Number(get("page")) || 1,
    limit: 15,
  };

  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: queryKeys.bookings(filters),
    queryFn: () => bookingService.list(filters),
    placeholderData: keepPreviousData,
  });

  return (
    <div>
      <PageHeader
        title={copy[user.role].title}
        description={copy[user.role].text}
        action={user.role === "customer" && <Button to="/dashboard/services">Book a service</Button>}
      />

      <FilterBar className={isAdmin ? "lg:grid-cols-6" : "lg:grid-cols-3"}>
        <Input aria-label="Search by tracking number" placeholder="SH-2026-0001" icon={Search} value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="Status" value={filters.status} onChange={(e) => set("status", e.target.value)}>
          <option value="">All statuses</option>
          <option value={ACTIVE_STATUSES.join(",")}>Active (not finished)</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <Select aria-label="Category" value={filters.category} onChange={(e) => set("category", e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        {isAdmin && (
          <>
            <Select aria-label="Area" value={filters.area} onChange={(e) => set("area", e.target.value)}>
              <option value="">All areas</option>
              {AREAS.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </Select>
            <Input aria-label="Scheduled from" type="date" value={filters.from} onChange={(e) => set("from", e.target.value)} />
            <Input aria-label="Scheduled to" type="date" value={filters.to} onChange={(e) => set("to", e.target.value)} />
          </>
        )}
      </FilterBar>

      {isError ? (
        <QueryError error={error} onRetry={refetch} />
      ) : isPending ? (
        <Skeleton className="h-80" />
      ) : data.bookings.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="No bookings found"
            text={user.role === "customer" ? "Book your first service in a few taps." : "Nothing matches these filters yet."}
            action={user.role === "customer" && <Button to="/dashboard/services">Find a provider</Button>}
          />
        </Card>
      ) : (
        <>
          <Card className={`overflow-x-auto ${isFetching ? "opacity-70" : ""}`}>
            <table className="w-full min-w-[780px] text-left text-sm">
              <caption className="sr-only">{copy[user.role].title}</caption>
              <thead className="border-b border-mist-200 text-xs font-bold text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">Tracking</th>
                  <th scope="col" className="px-5 py-3.5">Service</th>
                  <th scope="col" className="px-5 py-3.5">{user.role === "customer" ? "Provider" : user.role === "provider" ? "Customer" : "Customer / provider"}</th>
                  <th scope="col" className="px-5 py-3.5">Scheduled</th>
                  <th scope="col" className="px-5 py-3.5">Price</th>
                  <th scope="col" className="px-5 py-3.5">Status</th>
                  <th scope="col" className="px-5 py-3.5"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist-200">
                {data.bookings.map((b) => (
                  <tr key={b._id} className="align-top hover:bg-mist-50">
                    <td className="px-5 py-4 font-bold text-navy-900">{b.trackingNumber}</td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-ink">{b.service?.name}</p>
                      <p className="text-xs text-muted">{b.service?.category} · {b.area}</p>
                    </td>
                    <td className="px-5 py-4">
                      {user.role !== "provider" && <p className="font-semibold text-ink">{b.providerProfile?.businessName}</p>}
                      {user.role !== "customer" && <p className={user.role === "admin" ? "text-xs text-muted" : "font-semibold text-ink"}>{b.customer?.username}</p>}
                    </td>
                    <td className="px-5 py-4 text-muted">
                      {formatDate(b.scheduledFor)}
                      {b.slot && <span className="block text-xs">{b.slot}</span>}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-bold text-navy-900">{formatCurrency(b.quotedPrice)}</p>
                      <Badge status={b.paymentStatus} className="mt-1" />
                    </td>
                    <td className="px-5 py-4">
                      <Badge status={b.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link to={`/dashboard/bookings/${b._id}`} className="font-bold text-navy-800 hover:underline">
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={(p) => set("page", String(p))} />
        </>
      )}
    </div>
  );
}
