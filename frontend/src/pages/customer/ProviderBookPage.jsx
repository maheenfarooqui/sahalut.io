import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { ArrowLeft, CalendarDays, MapPin } from "lucide-react";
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
import { DEFAULT_SLOTS, getService } from "../../config/catalog";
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

  // Calendar nahi hai to agle 7 din default slots (backend sirf conflict check karega)
  const days = useMemo(() => {
    if (!data) return [];
    if (data.hasCalendar) return data.days;
    return Array.from({ length: 7 }, (_, i) => ({
      date: addDays(from, i),
      slots: DEFAULT_SLOTS.map((slot) => ({ slot, booked: false })),
    }));
  }, [data, from]);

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
      ) : days.length === 0 ? (
        <Alert type="info">This provider has no open days in this week. Try “Later”.</Alert>
      ) : (
        <div className="space-y-3">
          {!data.hasCalendar && (
            <p className="text-xs text-muted">This provider has not set a calendar, so standard hours are shown.</p>
          )}
          {days.map((d) => (
            <div key={d.date} className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <p className="w-28 shrink-0 pt-1.5 text-sm font-bold text-navy-900">{dayLabel(d.date)}</p>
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
                            : "border-mist-300 bg-white text-navy-900 hover:border-brand-500"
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

export default function ProviderBookPage() {
  const { providerId } = useParams();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [pick, setPick] = useState({ date: "", slot: "" });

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
  });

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
      <Link to="/dashboard/services" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-navy-900">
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
                <p className="mb-1.5 font-bold text-navy-900">Services and price range</p>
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
            <h3 className="font-bold text-navy-900">Customer reviews</h3>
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
                        <span className="w-6 font-bold text-navy-900">{r}★</span>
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
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-navy-900">
            <CalendarDays className="size-5 text-brand-600" aria-hidden="true" /> Request a booking
          </h3>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-5">
            {create.isError && <Alert>{getErrorMessage(create.error, "Could not create the booking")}</Alert>}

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
                    <b className="text-navy-900">{dayLabel(pick.date)}</b> at <b className="text-navy-900">{pick.slot}</b>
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
