import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import toast from "react-hot-toast";
import PageHeader from "../../components/common/PageHeader";
import { QueryError } from "../../components/common/QueryState";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Alert from "../../components/ui/Alert";
import Skeleton from "../../components/ui/Skeleton";
import EmptyState from "../../components/ui/EmptyState";
import { providerService } from "../../services/provider.service";
import { getErrorMessage } from "../../lib/api";
import { queryKeys } from "../../lib/queryKeys";
import { addDays, todayPk } from "../../lib/format";
import { cn } from "../../lib/cn";

const ALL_SLOTS = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"];
const dayLabel = (d) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "short", timeZone: "UTC" });

// Ek din ki row: slots on/off, booked slot band nahi kar sakte (customer ki booking hai)
function DayRow({ day, saved, onSave, saving }) {
  const initial = useMemo(() => saved.map((s) => s.slot), [saved]);
  const booked = useMemo(() => new Set(saved.filter((s) => s.booked).map((s) => s.slot)), [saved]);
  const [slots, setSlots] = useState(null);
  const current = slots ?? initial;
  const dirty = slots !== null && [...current].sort().join() !== [...initial].sort().join();

  const toggle = (s) => {
    if (booked.has(s)) return;
    setSlots(current.includes(s) ? current.filter((x) => x !== s) : [...current, s]);
  };

  return (
    <div className="flex flex-col gap-3 border-b border-mist-200 py-4 last:border-0 lg:flex-row lg:items-center">
      <div className="w-48 shrink-0">
        <p className="font-bold text-heading">{dayLabel(day)}</p>
        <p className="text-xs text-muted">{current.length ? `${current.length} slots open` : "Day off"}</p>
      </div>
      <div className="flex flex-1 flex-wrap gap-1.5">
        {ALL_SLOTS.map((s) => {
          const on = current.includes(s);
          const isBooked = booked.has(s);
          return (
            <button
              key={s}
              type="button"
              onClick={() => toggle(s)}
              aria-pressed={on}
              title={isBooked ? "Booked by a customer" : undefined}
              className={cn(
                "h-8 rounded-md border px-2.5 text-xs font-bold",
                isBooked
                  ? "cursor-not-allowed border-brand-500 bg-brand-100 text-brand-700"
                  : on
                    ? "border-navy-800 bg-navy-800 text-white"
                    : "border-mist-300 bg-surface text-muted hover:border-navy-700/40"
              )}
            >
              {s}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setSlots([...booked])} disabled={saving}>
          Day off
        </Button>
        <Button
          size="sm"
          disabled={!dirty}
          loading={saving}
          onClick={() => onSave(day, current, () => setSlots(null))}
        >
          Save
        </Button>
      </div>
    </div>
  );
}

export default function AvailabilityPage() {
  const queryClient = useQueryClient();
  const [from, setFrom] = useState(todayPk());
  const profile = useQuery({ queryKey: queryKeys.myProfile, queryFn: providerService.me });
  const verified = profile.data?.status === "verified";

  // Public availability route sirf verified provider ka calendar deta hai
  const cal = useQuery({
    queryKey: queryKeys.availability(profile.data?._id, from),
    queryFn: () => providerService.availability(profile.data._id, from, 7),
    enabled: verified,
  });

  const save = useMutation({
    mutationFn: ({ date, slots }) => providerService.setAvailability(date, slots),
    onSuccess: (_, { date, done }) => {
      done();
      queryClient.invalidateQueries({ queryKey: ["providers", "availability"] });
      toast.success(`Saved ${dayLabel(date)}`);
    },
    onError: (err) => toast.error(getErrorMessage(err, "Could not save")),
  });

  if (profile.isError) return <QueryError error={profile.error} onRetry={profile.refetch} />;
  if (profile.isPending) return <Skeleton className="h-96" />;

  if (!verified) {
    return (
      <div>
        <PageHeader title="Availability" />
        <Card>
          <EmptyState
            icon={CalendarDays}
            title="Get verified first"
            text="Once an admin verifies your documents you can open time slots for customers."
            action={<Button to="/dashboard/provider/apply">Go to my application</Button>}
          />
        </Card>
      </div>
    );
  }

  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  // Calendar na ho to backend standard hours bhejta hai; yahan sirf booked wale dikhao (baqi abhi save nahi hue)
  const hasCalendar = Boolean(cal.data?.hasCalendar);
  const byDate = Object.fromEntries(
    (cal.data?.days || []).map((d) => [d.date, hasCalendar ? d.slots : d.slots.filter((s) => s.booked)])
  );

  return (
    <div>
      <PageHeader
        title="Availability calendar"
        description="Customers can only book the slots you open. A booked slot cannot be booked twice."
        action={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={from <= todayPk()} onClick={() => setFrom(addDays(from, -7))}>
              Previous week
            </Button>
            <Button size="sm" variant="outline" onClick={() => setFrom(addDays(from, 7))}>
              Next week
            </Button>
          </div>
        }
      />
      {cal.data && !cal.data.hasCalendar && (
        <Alert type="info" className="mb-5">
          You have no calendar yet, so customers can pick any standard hour. Open slots below to control your schedule.
        </Alert>
      )}
      <Card className="px-5">
        {cal.isError ? (
          <div className="py-5">
            <QueryError error={cal.error} onRetry={cal.refetch} />
          </div>
        ) : cal.isPending ? (
          <Skeleton className="my-5 h-80" />
        ) : (
          days.map((d) => (
            <DayRow
              key={`${d}-${(byDate[d] || []).map((s) => s.slot + s.booked).join()}`}
              day={d}
              saved={byDate[d] || []}
              saving={save.isPending && save.variables?.date === d}
              onSave={(date, slots, done) => save.mutate({ date, slots, done })}
            />
          ))
        )}
      </Card>
      <p className="mt-3 text-xs text-muted">
        <span className="mr-1 inline-block size-3 rounded-sm border border-brand-500 bg-brand-100 align-middle" /> Orange = booked by a customer
      </p>
    </div>
  );
}
