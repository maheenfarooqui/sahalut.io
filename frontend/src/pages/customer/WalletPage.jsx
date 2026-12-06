import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Plus, Wallet } from "lucide-react";
import toast from "react-hot-toast";
import PageHeader from "../../components/common/PageHeader";
import Pagination from "../../components/common/Pagination";
import { QueryError } from "../../components/common/QueryState";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import Skeleton from "../../components/ui/Skeleton";
import EmptyState from "../../components/ui/EmptyState";
import { walletService } from "../../services/wallet.service";
import { getErrorMessage } from "../../lib/api";
import { queryKeys } from "../../lib/queryKeys";
import { formatCurrency, formatDateTime, newIdempotencyKey } from "../../lib/format";
import { cn } from "../../lib/cn";

const QUICK = [1000, 2500, 5000, 10000];

function TopUpModal({ open, onClose }) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("2500");
  // Ek top-up attempt = ek key. Network fail par "Try again" wahi key bhejta hai, is liye double credit nahi hota.
  const keyRef = useRef(newIdempotencyKey());

  const mutation = useMutation({
    mutationFn: () => walletService.topUp(Number(amount), keyRef.current),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      toast.success(`Wallet topped up. New balance ${formatCurrency(res.balance)}`);
      keyRef.current = newIdempotencyKey(); // agla top-up naya attempt
      onClose();
    },
  });

  const changeAmount = (v) => {
    setAmount(v);
    keyRef.current = newIdempotencyKey(); // amount badla to naya attempt
  };

  return (
    <Modal open={open} onClose={onClose} title="Add money to wallet">
      <div className="space-y-4">
        <Alert type="info">This is a simulated top-up for the demo. No real money is used.</Alert>
        {mutation.isError && <Alert>{getErrorMessage(mutation.error, "Top-up failed")}</Alert>}
        <div className="flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => changeAmount(String(q))}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm font-bold",
                Number(amount) === q ? "border-navy-800 bg-navy-800 text-white" : "border-mist-300 text-heading hover:border-brand-500"
              )}
            >
              {formatCurrency(q)}
            </button>
          ))}
        </div>
        <Input label="Amount (PKR)" type="number" min={1} max={100000} value={amount} onChange={(e) => changeAmount(e.target.value)} hint="Between 1 and 100,000" />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={mutation.isPending} disabled={!(Number(amount) >= 1)} onClick={() => mutation.mutate()}>
            {mutation.isError ? "Try again" : "Add money"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

const typeLabel = { topup: "Top-up", payment: "Payment", refund: "Refund" };

export default function WalletPage() {
  const [page, setPage] = useState(1);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const wallet = useQuery({ queryKey: queryKeys.wallet, queryFn: walletService.get });
  const tx = useQuery({ queryKey: queryKeys.transactions(page), queryFn: () => walletService.transactions(page) });

  return (
    <div>
      <PageHeader
        title="Sahulat Wallet"
        description="Pay for bookings from your balance. Every payment uses an idempotency key, so a retry never charges you twice."
        action={
          <Button onClick={() => setTopUpOpen(true)}>
            <Plus className="size-4" aria-hidden="true" /> Add money
          </Button>
        }
      />

      <div className="mb-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="rounded-lg bg-gradient-to-br from-navy-800 to-navy-950 p-6 text-white shadow-lift">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-navy-100">Available balance</p>
            <span className="grid size-9 place-items-center rounded-full bg-surface text-heading">
              <Wallet className="size-4" aria-hidden="true" />
            </span>
          </div>
          {wallet.isPending ? (
            <Skeleton className="mt-4 h-10 w-40 bg-white/20" />
          ) : wallet.isError ? (
            <p className="mt-4 text-sm text-red-200">{getErrorMessage(wallet.error)}</p>
          ) : (
            <p className="mt-4 text-4xl font-extrabold tracking-tight">{formatCurrency(wallet.data.wallet.balance)}</p>
          )}
          <p className="mt-2 text-xs text-navy-100/80">Simulated balance · PKR</p>
        </div>
        <Card className="p-6">
          <h3 className="font-bold text-heading">How paying works</h3>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-muted">
            <li>Request a booking. The provider accepts and confirms the final price.</li>
            <li>
              Open the booking and press <b className="text-heading">Pay from wallet</b>.
            </li>
            <li>You get a receipt with a QR code. If the booking is cancelled later, the money comes back here automatically.</li>
          </ol>
          <Button to="/dashboard/bookings" variant="outline" size="sm" className="mt-4">
            Go to my bookings
          </Button>
        </Card>
      </div>

      <Card>
        <h3 className="px-5 pt-5 font-bold text-heading">Transactions</h3>
        {tx.isError ? (
          <div className="p-5">
            <QueryError error={tx.error} onRetry={tx.refetch} />
          </div>
        ) : tx.isPending ? (
          <Skeleton className="m-5 h-40" />
        ) : tx.data.transactions.length === 0 ? (
          <EmptyState icon={Wallet} title="No transactions yet" text="Add money to get started." />
        ) : (
          <ul className="mt-2 divide-y divide-mist-200">
            {tx.data.transactions.map((t) => {
              const credit = t.direction === "credit";
              return (
                <li key={t._id} className="flex items-center gap-4 px-5 py-3.5">
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", credit ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300")}>
                    {credit ? <ArrowDownLeft className="size-4" aria-hidden="true" /> : <ArrowUpRight className="size-4" aria-hidden="true" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-semibold text-ink">
                      {typeLabel[t.type] || t.type}
                      <Badge tone={t.type === "refund" ? "violet" : credit ? "green" : "grey"}>{t.direction}</Badge>
                    </p>
                    <p className="truncate text-xs text-muted">
                      {t.description || ""} · {formatDateTime(t.createdAt)}
                      {t.booking && (
                        <>
                          {" · "}
                          <Link to={`/dashboard/bookings/${t.booking}`} className="font-semibold text-brand-400 hover:underline">
                            booking
                          </Link>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={cn("font-extrabold", credit ? "text-emerald-300" : "text-heading")}>
                      {credit ? "+" : "−"}
                      {formatCurrency(t.amount)}
                    </p>
                    <p className="text-xs text-muted">Balance {formatCurrency(t.balanceAfter)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="px-5 pb-5">{tx.data && <Pagination page={tx.data.page} pages={tx.data.pages} total={tx.data.total} onChange={setPage} />}</div>
      </Card>

      {topUpOpen && <TopUpModal open onClose={() => setTopUpOpen(false)} />}
    </div>
  );
}
