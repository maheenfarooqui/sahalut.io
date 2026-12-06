import { useState } from "react";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { CreditCard, Download, ShieldAlert } from "lucide-react";
import toast from "react-hot-toast";
import PageHeader from "../../components/common/PageHeader";
import FilterBar from "../../components/common/FilterBar";
import Pagination from "../../components/common/Pagination";
import { QueryError } from "../../components/common/QueryState";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Select from "../../components/ui/Select";
import Skeleton from "../../components/ui/Skeleton";
import StatCard from "../../components/ui/StatCard";
import EmptyState from "../../components/ui/EmptyState";
import { walletService } from "../../services/wallet.service";
import { adminService } from "../../services/admin.service";
import { getErrorMessage } from "../../lib/api";
import { queryKeys } from "../../lib/queryKeys";
import { formatCurrency, formatDateTime, formatNumber } from "../../lib/format";

const METHODS = ["Sahulat Wallet", "JazzCash", "Easypaisa", "Raast", "Card", "Cash on Service"];

export default function PaymentsAdminPage() {
  const [filters, setFilters] = useState({ status: "", method: "", flagged: "" });
  const [page, setPage] = useState(1);
  const set = (k, v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };

  const params = { ...filters, page, limit: 20 };
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: queryKeys.payments(params),
    queryFn: () => walletService.payments(params),
    placeholderData: keepPreviousData,
  });

  const csv = useMutation({
    mutationFn: () => adminService.downloadCsv("payments", { flagged: filters.flagged }),
    onSuccess: () => toast.success("CSV downloaded"),
    onError: (err) => toast.error(getErrorMessage(err, "Export failed")),
  });

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Simulated payments from the data pack and the Sahulat Wallet. Filter fraud-flagged payments for review."
        action={
          <Button variant="outline" loading={csv.isPending} onClick={() => csv.mutate()}>
            <Download className="size-4" aria-hidden="true" /> Export CSV
          </Button>
        }
      />

      <div className="mb-5 grid gap-5 sm:grid-cols-2">
        <StatCard highlight label="Succeeded amount (this filter)" value={data ? formatCurrency(data.totalAmount) : "-"} icon={CreditCard} />
        <StatCard label="Payments (this filter)" value={data ? formatNumber(data.total) : "-"} icon={ShieldAlert} />
      </div>

      <FilterBar className="lg:grid-cols-3">
        <Select aria-label="Status" value={filters.status} onChange={(e) => set("status", e.target.value)}>
          <option value="">All statuses</option>
          <option value="succeeded">Succeeded</option>
          <option value="refunded">Refunded</option>
        </Select>
        <Select aria-label="Method" value={filters.method} onChange={(e) => set("method", e.target.value)}>
          <option value="">All methods</option>
          {METHODS.map((m) => <option key={m}>{m}</option>)}
        </Select>
        <Select aria-label="Fraud flag" value={filters.flagged} onChange={(e) => set("flagged", e.target.value)}>
          <option value="">All payments</option>
          <option value="true">Fraud-flagged only</option>
        </Select>
      </FilterBar>

      {isError ? (
        <QueryError error={error} onRetry={refetch} />
      ) : isPending ? (
        <Skeleton className="h-80" />
      ) : data.payments.length === 0 ? (
        <Card><EmptyState icon={CreditCard} title="No payments" text="Nothing matches these filters." /></Card>
      ) : (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-mist-200 text-xs font-bold text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">Receipt</th>
                  <th scope="col" className="px-5 py-3.5">Booking</th>
                  <th scope="col" className="px-5 py-3.5">Service / area</th>
                  <th scope="col" className="px-5 py-3.5">Method</th>
                  <th scope="col" className="px-5 py-3.5">Amount</th>
                  <th scope="col" className="px-5 py-3.5">Paid</th>
                  <th scope="col" className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist-200">
                {data.payments.map((p) => (
                  <tr key={p._id} className={p.isFlaggedFraud ? "bg-red-50/60" : "hover:bg-mist-50"}>
                    <td className="px-5 py-4 font-bold text-navy-900">{p.receiptNumber}</td>
                    <td className="px-5 py-4 text-muted">{p.snapshot?.trackingNumber}</td>
                    <td className="px-5 py-4">
                      <p className="text-ink">{p.snapshot?.serviceName}</p>
                      <p className="text-xs text-muted">{p.snapshot?.category} · {p.snapshot?.area}</p>
                    </td>
                    <td className="px-5 py-4 text-muted">{p.method}</td>
                    <td className="px-5 py-4 font-bold text-navy-900">{formatCurrency(p.amount)}</td>
                    <td className="px-5 py-4 text-muted">{formatDateTime(p.paidAt)}</td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-1">
                        <Badge status={p.status} />
                        {p.isFlaggedFraud && <Badge tone="red">fraud flag</Badge>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>
      )}
    </div>
  );
}
