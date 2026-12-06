import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CreditCard, MapPin, Phone, Radio, Receipt, Star, Wallet } from "lucide-react";
import toast from "react-hot-toast";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Textarea from "../../components/ui/Textarea";
import Modal from "../../components/ui/Modal";
import Alert from "../../components/ui/Alert";
import Skeleton from "../../components/ui/Skeleton";
import StatusTimeline, { StatusSteps } from "../../components/booking/StatusTimeline";
import { StarInput } from "../../components/common/Stars";
import VerifiedBadge from "../../components/common/VerifiedBadge";
import { QueryError } from "../../components/common/QueryState";
import { bookingService } from "../../services/booking.service";
import { walletService } from "../../services/wallet.service";
import { useAuth } from "../../hooks/useAuth";
import { useSocket } from "../../hooks/useSocket";
import { getErrorMessage } from "../../lib/api";
import { queryKeys } from "../../lib/queryKeys";
import { formatCurrency, formatDate, formatDateTime, newIdempotencyKey } from "../../lib/format";

// Har status button ka text, role ke hisaab se
const ACTION_LABEL = {
  Accepted: "Accept job",
  "On the way": "I'm on the way",
  "In Progress": "Start work",
  Completed: "Mark completed",
  Cancelled: "Cancel booking",
};

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-semibold text-ink">{children}</dd>
    </div>
  );
}

// Accept par final price (service range ke andar), cancel par reason
function StatusModal({ booking, target, onClose, onSubmit, loading, error }) {
  const [price, setPrice] = useState(String(booking.quotedPrice));
  const [reason, setReason] = useState("");
  const isAccept = target === "Accepted";
  const { minPrice, maxPrice } = booking.service;

  const submit = (e) => {
    e.preventDefault();
    if (isAccept) onSubmit({ status: target, quotedPrice: Number(price) });
    else onSubmit({ status: target, reason: reason.trim() });
  };

  return (
    <Modal open onClose={onClose} title={isAccept ? "Accept and confirm price" : "Cancel booking"}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{getErrorMessage(error, "Could not update the booking")}</Alert>}
        {isAccept ? (
          <Input
            label="Final price (PKR)"
            type="number"
            min={minPrice}
            max={maxPrice}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            hint={`Must be between ${formatCurrency(minPrice)} and ${formatCurrency(maxPrice)}. The customer pays this amount.`}
          />
        ) : (
          <>
            <Textarea label="Reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this booking being cancelled?" />
            {booking.paymentStatus === "paid" && <Alert type="info">This booking is paid. The customer gets an automatic refund to their wallet.</Alert>}
          </>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Back
          </Button>
          <Button type="submit" variant={isAccept ? "primary" : "danger"} loading={loading} disabled={!isAccept && reason.trim().length < 3}>
            {isAccept ? "Accept job" : "Cancel booking"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function PayCard({ booking }) {
  const queryClient = useQueryClient();
  const wallet = useQuery({ queryKey: queryKeys.wallet, queryFn: walletService.get });
  // Ek booking ki payment = ek key. Double click ya network retry par server wahi payment wapas deta hai.
  const keyRef = useRef(newIdempotencyKey());

  const pay = useMutation({
    mutationFn: () => walletService.pay(booking._id, keyRef.current),
    onSuccess: (res) => {
      toast.success(res.replayed ? "Already paid. You were not charged again." : `Paid ${formatCurrency(res.payment.amount)}`);
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
    },
  });

  const balance = wallet.data?.wallet.balance ?? 0;
  const short = wallet.data && balance < booking.quotedPrice;

  return (
    <Card className="border-2 border-brand-500 p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-brand-100 text-brand-700">
          <CreditCard className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="font-extrabold text-navy-900">Pay {formatCurrency(booking.quotedPrice)}</p>
          <p className="text-xs text-muted">The provider confirmed the price.</p>
        </div>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
        <Wallet className="size-4" aria-hidden="true" /> Wallet balance:{" "}
        <b className="text-navy-900">{wallet.isPending ? "…" : formatCurrency(balance)}</b>
      </p>
      {pay.isError && <Alert className="mt-3">{getErrorMessage(pay.error, "Payment failed")}</Alert>}
      {short && (
        <Alert type="info" className="mt-3">
          Not enough balance. <Link to="/dashboard/wallet" className="font-bold underline">Add money</Link> first.
        </Alert>
      )}
      <Button className="mt-4 w-full" loading={pay.isPending} disabled={short} onClick={() => pay.mutate()}>
        {pay.isError ? "Try again (same payment)" : "Pay from wallet"}
      </Button>
    </Card>
  );
}

function ReviewCard({ booking }) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [done, setDone] = useState(false);
  const review = useMutation({
    mutationFn: () => bookingService.review(booking._id, { rating, comment }),
    onSuccess: () => {
      setDone(true);
      toast.success("Thanks for your review");
      queryClient.invalidateQueries({ queryKey: ["providers"] });
    },
  });
  const already = review.error?.response?.status === 409;

  if (done || already) {
    return (
      <Card className="p-5">
        <p className="flex items-center gap-2 font-bold text-navy-900">
          <Star className="size-4 fill-brand-500 text-brand-500" aria-hidden="true" /> {already ? "You already reviewed this booking." : "Review submitted. Thank you!"}
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <h3 className="font-bold text-navy-900">Rate this service</h3>
      <div className="mt-3 space-y-3">
        <StarInput value={rating} onChange={setRating} />
        <Textarea aria-label="Comment" rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="How was the service? (optional)" />
        {review.isError && <Alert>{getErrorMessage(review.error)}</Alert>}
        <Button size="sm" loading={review.isPending} onClick={() => review.mutate()}>
          Submit review
        </Button>
      </div>
    </Card>
  );
}

export default function BookingDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { socket, connected } = useSocket();
  const queryClient = useQueryClient();
  const [target, setTarget] = useState(null);
  const [live, setLive] = useState(false);

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: queryKeys.booking(id),
    queryFn: () => bookingService.get(id),
  });

  // Is booking ke room ko join karo (server sirf owner/admin ko allow karta hai)
  useEffect(() => {
    if (!socket || !connected) return;
    socket.emit("booking:subscribe", { bookingId: id }, (res) => setLive(Boolean(res?.ok)));
    const onStatus = (payload) => {
      if (payload._id !== id) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.booking(id) });
      // Customer/provider ko notification ka toast already milta hai; admin ko stored notification nahi jati
      if (user.role === "admin" && payload.by?.username !== user.username) toast(`${payload.trackingNumber}: ${payload.from} → ${payload.to}`, { icon: "📍" });
    };
    socket.on("booking:status", onStatus);
    return () => {
      socket.off("booking:status", onStatus);
      socket.emit("booking:unsubscribe", { bookingId: id });
      setLive(false);
    };
  }, [socket, connected, id, queryClient, user.username]);

  const update = useMutation({
    mutationFn: (payload) => bookingService.updateStatus(id, payload),
    onSuccess: (res) => {
      queryClient.setQueryData(queryKeys.booking(id), { booking: res.booking, allowedNext: res.allowedNext });
      queryClient.invalidateQueries({ queryKey: ["bookings", "list"] });
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      toast.success(`Booking ${res.booking.status}`);
      setTarget(null);
    },
    onError: (err) => {
      if (!target) toast.error(getErrorMessage(err, "Could not update the booking"));
      if (err.response?.status === 409) refetch(); // kisi aur ne pehle badal diya
    },
  });

  if (isError) return <QueryError error={error} onRetry={refetch} />;
  if (isPending) return <Skeleton className="h-[32rem]" />;

  const { booking: b, allowedNext } = data;
  const isCustomer = user.role === "customer";
  const canPay = isCustomer && b.paymentStatus === "unpaid" && b.priceConfirmed && !["Requested", "Cancelled"].includes(b.status);

  const onAction = (status) => {
    if (status === "Accepted" || status === "Cancelled") setTarget(status);
    else update.mutate({ status });
  };

  return (
    <div>
      <Link to="/dashboard/bookings" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-navy-900">
        <ArrowLeft className="size-4" aria-hidden="true" /> Back to bookings
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-muted">Tracking number</p>
          <h2 className="text-3xl font-extrabold tracking-tight text-navy-900">{b.trackingNumber}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge status={b.status} className="text-sm" />
            <Badge status={b.paymentStatus} />
            {live && (
              <Badge tone="green">
                <Radio className="size-3" aria-hidden="true" /> Live tracking
              </Badge>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {b.paymentStatus !== "unpaid" && (
            <Button to={`/dashboard/bookings/${b._id}/receipt`} variant="outline">
              <Receipt className="size-4" aria-hidden="true" /> Receipt
            </Button>
          )}
          {allowedNext
            .filter((s) => s !== "Cancelled")
            .map((s) => (
              <Button key={s} variant="navy" loading={update.isPending && update.variables?.status === s} onClick={() => onAction(s)}>
                {ACTION_LABEL[s] || s}
              </Button>
            ))}
          {allowedNext.includes("Cancelled") && (
            <Button variant="outline" className="text-red-700" onClick={() => onAction("Cancelled")}>
              {user.role === "provider" && b.status === "Requested" ? "Decline" : "Cancel"}
            </Button>
          )}
        </div>
      </div>

      <Card className="mb-5 p-5 sm:p-6">
        <StatusSteps status={b.status} history={b.statusHistory} />
        {b.status === "Cancelled" && (
          <Alert className="mt-5">
            Cancelled by {b.cancelledBy}. {b.cancelReason}
          </Alert>
        )}
        {b.status === "Requested" && isCustomer && (
          <Alert type="info" className="mt-5">Waiting for the provider to accept. You will see the change here the moment it happens.</Alert>
        )}
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <h3 className="font-bold text-navy-900">Booking details</h3>
            <dl className="mt-2 divide-y divide-mist-200">
              <Row label="Service">
                {b.service.name} <span className="font-normal text-muted">({b.service.category})</span>
              </Row>
              <Row label="Scheduled">
                {formatDate(b.scheduledFor)} {b.slot && `at ${b.slot}`}
              </Row>
              <Row label="Area">{b.area}</Row>
              {b.address && <Row label="Address">{b.address}</Row>}
              <Row label="Price">
                {formatCurrency(b.quotedPrice)}{" "}
                <span className="font-normal text-muted">{b.priceConfirmed ? "(confirmed)" : `(estimate, range ${formatCurrency(b.service.minPrice)}–${formatCurrency(b.service.maxPrice)})`}</span>
              </Row>
              <Row label="Booked via">{b.channel}</Row>
              <Row label="Created">{formatDateTime(b.createdAt)}</Row>
            </dl>
            {b.notes && (
              <div className="mt-3 rounded-md bg-mist-50 p-3 text-sm">
                <p className="text-xs font-bold text-muted">Notes</p>
                <p className="mt-1 text-ink">{b.notes}</p>
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <h3 className="font-bold text-navy-900">Status history</h3>
            <p className="mb-4 text-xs text-muted">Saved on the server and never editable. New steps are only added at the end.</p>
            <StatusTimeline history={b.statusHistory} />
          </Card>
        </div>

        <div className="space-y-5">
          {canPay && <PayCard booking={b} />}
          {isCustomer && b.status === "Completed" && <ReviewCard booking={b} />}

          <Card className="p-5 sm:p-6">
            <h3 className="font-bold text-navy-900">Provider</h3>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <p className="text-lg font-extrabold text-navy-900">{b.providerProfile?.businessName}</p>
              {b.providerProfile?.status === "verified" && <VerifiedBadge />}
            </div>
            <p className="text-sm text-muted">@{b.provider?.username}</p>
            {b.provider?.phone && b.status !== "Cancelled" && (
              <p className="mt-2 flex items-center gap-1.5 text-sm text-ink">
                <Phone className="size-4 text-muted" aria-hidden="true" /> {b.provider.phone}
              </p>
            )}
          </Card>

          {!isCustomer && (
            <Card className="p-5 sm:p-6">
              <h3 className="font-bold text-navy-900">Customer</h3>
              <p className="mt-2 text-lg font-extrabold text-navy-900">{b.customer?.username}</p>
              {b.customer?.email && <p className="text-sm text-muted">{b.customer.email}</p>}
              {b.customer?.phone && (
                <p className="mt-2 flex items-center gap-1.5 text-sm text-ink">
                  <Phone className="size-4 text-muted" aria-hidden="true" /> {b.customer.phone}
                </p>
              )}
              <p className="mt-1 flex items-center gap-1.5 text-sm text-ink">
                <MapPin className="size-4 text-muted" aria-hidden="true" /> {b.address ? `${b.address}, ` : ""}
                {b.area}
              </p>
            </Card>
          )}
        </div>
      </div>

      {target && (
        <StatusModal
          booking={b}
          target={target}
          onClose={() => {
            setTarget(null);
            update.reset();
          }}
          onSubmit={(payload) => update.mutate(payload)}
          loading={update.isPending}
          error={update.error}
        />
      )}
    </div>
  );
}
