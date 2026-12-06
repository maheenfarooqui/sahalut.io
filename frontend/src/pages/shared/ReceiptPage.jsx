import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Skeleton from "../../components/ui/Skeleton";
import { LogoMark } from "../../components/layout/Logo";
import { QueryError } from "../../components/common/QueryState";
import { walletService } from "../../services/wallet.service";
import { queryKeys } from "../../lib/queryKeys";
import { formatCurrency, formatDate, formatDateTime } from "../../lib/format";
import { site } from "../../config/site";

function Line({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <span className="text-muted">{label}</span>
      <span className="text-right font-semibold text-ink">{children}</span>
    </div>
  );
}

// QR code backend banata hai (data URL); scan karne par public /track/:tn page khulta hai
export default function ReceiptPage() {
  const { id } = useParams();
  const { data: r, isPending, isError, error, refetch } = useQuery({
    queryKey: queryKeys.receipt(id),
    queryFn: () => walletService.receipt(id),
  });

  if (isError) return <QueryError error={error} onRetry={refetch} />;
  if (isPending) return <Skeleton className="mx-auto h-[36rem] max-w-2xl" />;

  // Same frontend par track page khole (backend ka CLIENT_URL kisi aur domain ka ho to bhi)
  const trackPath = `/track/${r.booking.trackingNumber}`;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <Link to={`/dashboard/bookings/${id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-navy-900">
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to booking
        </Link>
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden="true" /> Print / save PDF
        </Button>
      </div>

      <Card className="overflow-hidden print:shadow-none">
        <div className="flex items-center justify-between gap-4 bg-gradient-to-br from-navy-800 to-navy-950 p-6 text-white">
          <div className="flex items-center gap-3">
            <LogoMark className="size-10" />
            <div>
              <p className="text-lg font-extrabold">{site.name} receipt</p>
              <p className="text-xs text-navy-100">{r.receiptNumber}</p>
            </div>
          </div>
          <Badge status={r.status} className="text-sm" />
        </div>

        <div className="grid gap-6 p-6 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <p className="text-sm text-muted">Amount paid</p>
            <p className="text-4xl font-extrabold tracking-tight text-navy-900">{formatCurrency(r.amount)}</p>
            <div className="mt-4 divide-y divide-mist-200">
              <Line label="Paid on">{formatDateTime(r.paidAt)}</Line>
              {r.refundedAt && <Line label="Refunded on">{formatDateTime(r.refundedAt)}</Line>}
              <Line label="Method">{r.method}</Line>
              <Line label="Tracking number">{r.booking.trackingNumber}</Line>
              <Line label="Service">
                {r.booking.service} ({r.booking.category})
              </Line>
              <Line label="Scheduled">
                {formatDate(r.booking.scheduledFor)} {r.booking.slot}
              </Line>
              <Line label="Area">{r.booking.area}</Line>
              <Line label="Provider">{r.provider}</Line>
              <Line label="Customer">{r.customer?.name}</Line>
              <Line label="Booking status">
                <Badge status={r.booking.status} />
              </Line>
            </div>
          </div>

          <div className="flex flex-col items-center text-center sm:w-48">
            <img src={r.qrCode} alt={`QR code to track booking ${r.booking.trackingNumber}`} className="size-44 rounded-md ring-1 ring-mist-200" />
            <p className="mt-2 text-xs text-muted">Scan to track this booking. The page shows no personal details.</p>
            <Link to={trackPath} className="mt-2 text-xs font-bold text-navy-800 hover:underline print:hidden">
              Open tracking page
            </Link>
          </div>
        </div>
        <p className="border-t border-mist-200 px-6 py-4 text-xs text-muted">
          Simulated payment for the {site.name} demo. {r.status === "refunded" && "This amount was returned to the customer's wallet."}
        </p>
      </Card>
    </div>
  );
}
