import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { ArrowLeft, BellRing, CalendarDays, MapPin } from "lucide-react";
import toast from "react-hot-toast";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Select from "../../components/ui/Select";
import Input from "../../components/ui/Input";
import Textarea from "../../components/ui/Textarea";
import Alert from "../../components/ui/Alert";
import Skeleton from "../../components/ui/Skeleton";
import VerifiedBadge from "../../components/common/VerifiedBadge";
import Stars from "../../components/common/Stars";
import { QueryError } from "../../components/common/QueryState";
import { providerService } from "../../services/provider.service";
import { bookingService } from "../../services/booking.service";
import { useAuth } from "../../hooks/useAuth";
import { getErrorMessage } from "../../lib/api";
import { queryKeys } from "../../lib/queryKeys";
import { addDays, formatCurrency, formatDate, todayPk } from "../../lib/format";
import { getService } from "../../config/catalog";
import { cn } from "../../lib/cn";

const dayLabel = (d) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", timeZone: "UTC" });

// Provider ka calendar: har din ke slots, booked wale disabled (double booking backend bhi rokta hai)
function SlotPicker({ providerId, value, onChange }) {
  const [from, setFrom] = useState(todayPk());
  const { data, isPending, isError, error } = useQuery({
    queryKey: queryKeys.availability(providerId, from),
    queryFn: () => providerService.availability(providerId, from, 7),
  });

  // Backend har din bhejta hai: calendar ke slots (ya standard hours) + booked flag, dono soorton mein
  const days = data?.days || [];
  const noOpenDays = days.every((d) => d.slots.length === 0);

  const now = Date.now();
  const isPast = (date, slot) => new Date(`${date}T${slot}:00+05:00`).getTime() <= now;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">Pick a date and time</p>
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" disabled={from <= todayPk()} onClick={() => setFrom(addDays(from, -7))}>
            Earlier
          </Button>
          <Button size="sm" variant="outline" onClick={() => setFrom(addDays(from, 7))}>
            Later
          </Button>
        </div>
      </div>
      {isError ? (
        <Alert>{getErrorMessage(error, "Could not load the calendar")}</Alert>
      ) : isPending ? (
        <Skeleton className="h-40" />
      ) : noOpenDays ? (
        <Alert type="info">This provider has no open days in this week. Try “Later”.</Alert>
      ) : (
        <div className="space-y-3">
          {!data.hasCalendar && (
            <p className="text-xs text-muted">This provider has not set a calendar, so standard hours are shown.</p>
          )}
          {days.map((d) => (
            <div key={d.date} className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <p className="w-28 shrink-0 pt-1.5 text-sm font-bold text-heading">{dayLabel(d.date)}</p>
              <div className="flex flex-wrap gap-1.5">
                {d.slots.length === 0 && <span className="pt-1.5 text-xs text-muted">Day off</span>}
                {d.slots.map(({ slot, booked }) => {
                  const disabled = booked || isPast(d.date, slot);
                  const selected = value.date === d.date && value.slot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={disabled}
                      onClick={() => onChange({ date: d.date, slot })}
                      aria-pressed={selected}
                      title={booked ? "Already booked" : undefined}
                      className={cn(
                        "h-8 rounded-md border px-2.5 text-xs font-bold transition-colors",
                        selected
                          ? "border-navy-800 bg-navy-800 text-white"
                          : disabled
                            ? "cursor-not-allowed border-mist-200 bg-mist-100 text-muted line-through"
                            : "border-mist-300 bg-surface text-heading hover:border-brand-500"
                      )}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Slot clash (409) ke baad 3 raste: isi provider ka doosra slot, khulne par notify, ya doosra provider
function SlotClashPanel({ clash, onPickSlot }) {
  const { requested, availableSlots = [], alternatives = [], canWaitlist } = clash;
  const waitlist = useMutation({
    mutationFn: () =>
      bookingService.joinWaitlist({
        providerId: requested.providerId,
        serviceCode: requested.serviceCode,
        scheduledFor: requested.date,
        slot: requested.slot,
        area: requested.area,
      }),
    onSuccess: (d) => toast.success(d.message),
  });

  return (
    <div className="space-y-4 rounded-md border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
      <p className="font-bold text-heading">
        {clash.message} ({dayLabel(requested.date)}, {requested.slot}). What would you like to do?
      </p>

      <div>
        <p className="mb-1.5 font-semibold text-heading">1. Pick another time with this provider</p>
        {availableSlots.length ? (
          <div className="flex flex-wrap gap-1.5">
            {availableSlots.map((s) => (
              <Button key={s} size="sm" variant="outline" onClick={() => onPickSlot({ date: requested.date, slot: s })}>
                {s}
              </Button>
            ))}
          </div>
        ) : (
          <p className="text-muted">No other free slots that day. Try another day in the calendar above.</p>
        )}
      </div>

      {canWaitlist && (
        <div>
          <p className="mb-1.5 font-semibold text-heading">2. Wait for this slot</p>
          {waitlist.isSuccess ? (
            <p className="flex items-center gap-1.5 text-emerald-300">
              <BellRing className="size-4" aria-hidden="true" /> You will get a notification if this slot opens up.
            </p>
          ) : (
            <>
              <Button size="sm" variant="outline" loading={waitlist.isPending} onClick={() => waitlist.mutate()}>
                <BellRing className="size-4" aria-hidden="true" /> Notify me if it opens
              </Button>
              {waitlist.isError && <p className="mt-1 text-red-300">{getErrorMessage(waitlist.error)}</p>}
            </>
          )}
        </div>
      )}

      <div>
        <p className="mb-1.5 font-semibold text-heading">{canWaitlist ? "3" : "2"}. Book another provider free at this time</p>
        {alternatives.length ? (
          <ul className="divide-y divide-amber-500/20">
            {alternatives.map((a) => (
              <li key={a._id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <p className="font-bold text-heading">{a.businessName}</p>
                  <Stars value={a.ratingAvg} count={a.ratingCount} />
                  {!a.sameArea && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                      <MapPin className="size-3" aria-hidden="true" /> Not in {requested.area} · serves {a.areas.slice(0, 3).join(", ")}
                      {a.areas.length > 3 ? "…" : ""}
                    </p>
                  )}
                </div>
                <Link
                  to={`/dashboard/services/${a._id}?${new URLSearchParams({
                    service: requested.serviceCode,
                    date: requested.date,
                    slot: requested.slot,
                  })}`}
                  className="rounded-md bg-navy-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-navy-900"
                >
                  Book at {requested.slot}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">No other provider is free at this time.</p>
        )}
      </div>
    </div>
  );
}

// key se provider badalne par form/slot/error sab reset (alternative provider par jaate waqt)
export default function ProviderBookPage() {
  const { providerId } = useParams();
  return <ProviderBook key={providerId} providerId={providerId} />;
}

function ProviderBook({ providerId }) {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Notification / alternative provider link se aaye to wahi slot pehle se select
  const [pick, setPick] = useState({ date: params.get("date") || "", slot: params.get("slot") || "" });

  const provider = useQuery({ queryKey: queryKeys.provider(providerId), queryFn: () => providerService.get(providerId) });
  const reviews = useQuery({ queryKey: queryKeys.providerReviews(providerId), queryFn: () => providerService.reviews(providerId) });

  const p = provider.data;
  const { register, handleSubmit, control, formState: { errors } } = useForm({
    values: p
      ? {
          serviceCode: p.services.includes(params.get("service")) ? params.get("service") : p.services[0],
          area: p.areas.includes(user.area) ? user.area : p.areas[0] || user.area || "",
          address: "",
          notes: "",
        }
      : undefined,
  });
  const serviceCode = useWatch({ control, name: "serviceCode" });
  const service = getService(serviceCode);

  const create = useMutation({
    mutationFn: bookingService.create,
    onSuccess: (booking) => {
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      queryClient.invalidateQueries({ queryKey: ["providers", "availability"] });
      toast.success(`Booking ${booking.trackingNumber} requested`);
      navigate(`/dashboard/bookings/${booking._id}`);
    },
    // Slot clash: calendar refresh karo taake abhi booked hua slot bhi kat jaye
    onError: (err) => {
      if (err.response?.status === 409) queryClient.invalidateQueries({ queryKey: ["providers", "availability"] });
    },
  });
  const clash = create.error?.response?.status === 409 && create.error.response.data?.code === "SLOT_UNAVAILABLE"
    ? create.error.response.data
    : null;
  const pickFromClash = (v) => {
    setPick(v);
    create.reset();
  };

  if (provider.isError) return <QueryError error={provider.error} onRetry={provider.refetch} />;
  if (provider.isPending) return <Skeleton className="h-96" />;

  const onSubmit = (v) => {
    if (!pick.date) {
      toast.error("Pick a date and time slot first");
      return;
    }
    create.mutate({ providerId, ...v, scheduledFor: pick.date, slot: pick.slot, channel: "Web" });
  };

  return (
    <div>
      <Link to="/dashboard/services" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="size-4" aria-hidden="true" /> All providers
      </Link>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="bg-gradient-to-br from-navy-800 to-navy-950 p-6 text-white">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-extrabold">{p.businessName}</h2>
                {p.isVerified && <VerifiedBadge />}
              </div>
              <p className="mt-1 text-sm text-navy-100">@{p.user?.username} · {p.experienceYears || 0} years experience</p>
              <div className="mt-3 [&_span]:text-white">
                <Stars value={p.ratingAvg} count={p.ratingCount} size="lg" />
              </div>
            </div>
            <div className="space-y-4 p-6 text-sm">
              {p.bio && <p className="leading-relaxed text-ink">{p.bio}</p>}
              <div>
                <p className="mb-1.5 font-bold text-heading">Services and price range</p>
                <ul className="divide-y divide-mist-200">
                  {p.services.map((c) => {
                    const s = getService(c);
                    return (
                      <li key={c} className="flex justify-between gap-3 py-1.5">
                        <span>{s?.name || c}</span>
                        <span className="text-muted">
                          {s ? `${formatCurrency(s.minPrice)} – ${formatCurrency(s.maxPrice)}` : ""}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <p className="flex items-start gap-1.5 text-muted">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {p.areas.length ? p.areas.join(", ") : "All areas"}
              </p>
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="font-bold text-heading">Customer reviews</h3>
            {reviews.isPending ? (
              <Skeleton className="mt-3 h-24" />
            ) : reviews.isError ? (
              <p className="mt-2 text-sm text-muted">Reviews could not be loaded.</p>
            ) : (
              <>
                <div className="mt-3 space-y-1">
                  {[5, 4, 3, 2, 1].map((r) => {
                    const count = reviews.data.distribution[r] || 0;
                    const total = reviews.data.provider.ratingCount || 1;
                    return (
                      <div key={r} className="flex items-center gap-2 text-xs">
                        <span className="w-6 font-bold text-heading">{r}★</span>
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-mist-200">
                          <span className="block h-full rounded-full bg-brand-500" style={{ width: `${(count / total) * 100}%` }} />
                        </span>
                        <span className="w-8 text-right text-muted">{count}</span>
                      </div>
                    );
                  })}
                </div>
                <ul className="mt-4 divide-y divide-mist-200">
                  {reviews.data.reviews.length === 0 && <li className="py-2 text-sm text-muted">No reviews yet.</li>}
                  {reviews.data.reviews.map((r) => (
                    <li key={r._id} className="py-3">
                      <div className="flex items-center justify-between gap-2">
                        <Stars value={r.rating} />
                        <span className="text-xs text-muted">{formatDate(r.createdAt)}</span>
                      </div>
                      {r.comment && <p className="mt-1 text-sm text-ink">{r.comment}</p>}
                      <p className="mt-0.5 text-xs text-muted">{r.customer?.username || "Customer"}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
        </div>

        <Card className="p-6">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-heading">
            <CalendarDays className="size-5 text-brand-600" aria-hidden="true" /> Request a booking
          </h3>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-5">
            {clash ? (
              <SlotClashPanel clash={clash} onPickSlot={pickFromClash} />
            ) : (
              create.isError && <Alert>{getErrorMessage(create.error, "Could not create the booking")}</Alert>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              <Select label="Service" {...register("serviceCode", { required: true })}>
                {p.services.map((c) => (
                  <option key={c} value={c}>
                    {getService(c)?.name || c}
                  </option>
                ))}
              </Select>
              <Select label="Area" error={errors.area && "Choose an area"} {...register("area", { required: true })}>
                <option value="">Select area</option>
                {(p.areas.length ? p.areas : []).map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </Select>
            </div>

            {service && (
              <Alert type="info">
                Estimated price {formatCurrency(service.minPrice)} – {formatCurrency(service.maxPrice)}. The provider confirms the final
                price when accepting. You pay from your wallet only after that.
              </Alert>
            )}

            <SlotPicker providerId={providerId} value={pick} onChange={setPick} />

            <Input label="Address" placeholder="House 12, Street 4" {...register("address")} />
            <Textarea label="Notes for the provider (optional)" rows={3} maxLength={500} placeholder="Describe the problem" {...register("notes")} />

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-mist-50 p-4">
              <p className="text-sm">
                {pick.date ? (
                  <>
                    <b className="text-heading">{dayLabel(pick.date)}</b> at <b className="text-heading">{pick.slot}</b>
                  </>
                ) : (
                  <span className="text-muted">No slot selected yet</span>
                )}
              </p>
              <Button type="submit" size="lg" loading={create.isPending}>
                {create.isPending ? "Requesting" : "Request booking"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
