import { useState } from "react";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { BadgeCheck, CalendarCheck, Download, FileText, ReceiptText, ShieldAlert, Wallet, X } from "lucide-react";
import toast from "react-hot-toast";
import StatCard from "../../components/ui/StatCard";
import Skeleton from "../../components/ui/Skeleton";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import FilterBar from "../../components/common/FilterBar";
import { QueryError } from "../../components/common/QueryState";
import CountBarChart from "../../components/charts/CountBarChart";
import BarList from "../../components/charts/BarList";
import RevenueAreaChart from "../../components/charts/RevenueAreaChart";
import ChartCard from "../../components/charts/ChartCard";
import { adminService } from "../../services/admin.service";
import { getErrorMessage } from "../../lib/api";
import { queryKeys } from "../../lib/queryKeys";
import { formatCurrency, formatNumber } from "../../lib/format";
import { downloadDashboardPdf } from "../../lib/reportPdf";
import { AREAS, BOOKING_STATUSES, CATEGORIES } from "../../config/catalog";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthLabel = (ym) => {
  const [y, m] = String(ym).split("-");
  return m ? `${MONTHS[Number(m) - 1]} ${y.slice(2)}` : ym;
};
const toRows = (obj = {}) => Object.entries(obj).map(([label, value]) => ({ label, value }));

const EMPTY = { from: "", to: "", category: "", area: "" };

export default function AdminOverview() {
  const [filters, setFilters] = useState(EMPTY);
  const set = (k, v) => setFilters((f) => ({ ...f, [k]: v }));
  const active = Object.values(filters).some(Boolean);

  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: queryKeys.dashboard(filters),
    queryFn: () => adminService.dashboard(filters),
    placeholderData: keepPreviousData,
  });

  const csv = useMutation({
    mutationFn: (kind) => adminService.downloadCsv(kind, filters),
    onSuccess: () => toast.success("CSV downloaded"),
    onError: (err) => toast.error(getErrorMessage(err, "Export failed")),
  });

  // PDF wahi dashboard data se banta hai jo screen par hai (same filters)
  const pdf = useMutation({
    mutationFn: () => downloadDashboardPdf(data, filters),
    onSuccess: () => toast.success("PDF report downloaded"),
    onError: () => toast.error("Could not create the PDF"),
  });

  const exportButtons = (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" disabled={!data || isFetching} loading={pdf.isPending} onClick={() => pdf.mutate()}>
        <FileText className="size-4" aria-hidden="true" /> Report PDF
      </Button>
      <Button size="sm" variant="outline" loading={csv.isPending && csv.variables === "bookings"} onClick={() => csv.mutate("bookings")}>
        <Download className="size-4" aria-hidden="true" /> Bookings CSV
      </Button>
      <Button size="sm" variant="outline" loading={csv.isPending && csv.variables === "payments"} onClick={() => csv.mutate("payments")}>
        <Download className="size-4" aria-hidden="true" /> Payments CSV
      </Button>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-heading">Marketplace overview</h2>
          <p className="mt-1 text-sm text-muted">Live numbers from MongoDB. Revenue is simulated (sum of succeeded payments).</p>
        </div>
        {exportButtons}
      </div>

      <FilterBar className="mb-0 lg:grid-cols-5">
        <Input label="From" type="date" value={filters.from} onChange={(e) => set("from", e.target.value)} />
        <Input label="To" type="date" value={filters.to} onChange={(e) => set("to", e.target.value)} />
        <Select label="Category" value={filters.category} onChange={(e) => set("category", e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
        <Select label="Area" value={filters.area} onChange={(e) => set("area", e.target.value)}>
          <option value="">All areas</option>
          {AREAS.map((a) => <option key={a}>{a}</option>)}
        </Select>
        <div className="flex items-end">
          <Button variant="ghost" className="w-full" disabled={!active} onClick={() => setFilters(EMPTY)}>
            <X className="size-4" aria-hidden="true" /> Clear filters
          </Button>
        </div>
      </FilterBar>

      {isError ? (
        <QueryError error={error} onRetry={refetch} />
      ) : isPending ? (
        <div className="space-y-5" aria-busy="true" aria-label="Loading dashboard">
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}</div>
          <div className="grid gap-5 xl:grid-cols-2"><Skeleton className="h-80" /><Skeleton className="h-80" /></div>
        </div>
      ) : (
        <div className={`space-y-5 ${isFetching ? "opacity-70 transition-opacity" : ""}`}>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard highlight label="Revenue (simulated)" value={formatCurrency(data.revenue.total)} icon={Wallet} />
            <StatCard label="Bookings" value={formatNumber(data.bookings.total)} icon={CalendarCheck} />
            <StatCard label="Average ticket" value={formatCurrency(data.revenue.averageTicket)} icon={ReceiptText} />
            <StatCard label="Fraud-flagged payments" value={formatNumber(data.revenue.flaggedFraud.count)} icon={ShieldAlert} />
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <CountBarChart title="Bookings by status" data={BOOKING_STATUSES.map((s) => ({ label: s, value: data.bookings.byStatus[s] || 0 }))} />
            <CountBarChart title="Bookings by category" data={toRows(data.bookings.byCategory)} />
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <RevenueAreaChart title="Revenue by month" data={data.revenue.byMonth.map((r) => ({ month: monthLabel(r.label), revenue: r.revenue }))} />
            <BarList title="Bookings by area" rows={toRows(data.bookings.byArea).sort((a, b) => b.value - a.value)} />
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <CountBarChart title="Bookings by month" data={data.bookings.byMonth.map((r) => ({ label: monthLabel(r.label), value: r.count }))} highlightMax={false} minHeight={220} />
            <BarList title="Top services" rows={data.bookings.topServices.map((r) => ({ label: r.label, value: r.count }))} />
            <BarList title="Revenue by category" money rows={data.revenue.byCategory.map((r) => ({ label: r.label, value: r.revenue }))} />
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <ChartCard title="Top providers (completed jobs)">
              <ol className="divide-y divide-mist-200 text-sm">
                {data.bookings.topProviders.length === 0 && <li className="py-3 text-muted">No completed jobs yet.</li>}
                {data.bookings.topProviders.map((p, i) => (
                  <li key={p._id} className="flex items-center justify-between gap-3 py-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy-800 text-xs font-bold text-white">{i + 1}</span>
                      <span className="truncate font-semibold text-ink">{p.businessName}</span>
                    </span>
                    <span className="text-xs text-muted">{p.completed} jobs · ★ {Number(p.ratingAvg || 0).toFixed(1)}</span>
                  </li>
                ))}
              </ol>
            </ChartCard>
            <BarList title="Revenue by payment method" money rows={data.revenue.byMethod.map((r) => ({ label: r.label, value: r.revenue }))} />
            <Card className="p-5">
              <h2 className="text-base font-bold text-heading">Users and providers</h2>
              <dl className="mt-3 divide-y divide-mist-200 text-sm">
                <div className="flex justify-between py-2"><dt className="text-muted">Customers</dt><dd className="font-bold">{formatNumber(data.users.customers)}</dd></div>
                {["verified", "pending", "rejected"].map((s) => (
                  <div key={s} className="flex justify-between py-2">
                    <dt><Badge status={s}>{s} providers</Badge></dt>
                    <dd className="font-bold">{formatNumber(data.users.providers[s] || 0)}</dd>
                  </div>
                ))}
                <div className="flex justify-between py-2"><dt className="text-muted">Refunded</dt><dd className="font-bold">{formatCurrency(data.revenue.refunded.amount)} ({data.revenue.refunded.count})</dd></div>
                <div className="flex justify-between py-2"><dt className="text-muted">Fraud-flagged amount</dt><dd className="font-bold text-red-300">{formatCurrency(data.revenue.flaggedFraud.amount)}</dd></div>
              </dl>
              <Button to="/dashboard/admin/providers" size="sm" variant="navy" className="mt-4 w-full">
                <BadgeCheck className="size-4" aria-hidden="true" /> Review pending providers
              </Button>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
