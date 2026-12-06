import { cn } from "../../lib/cn";

const tones = {
  navy: "bg-white/10 text-heading ring-1 ring-white/15",
  orange: "bg-brand-500/15 text-brand-400 ring-1 ring-brand-500/30",
  green: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30",
  red: "bg-red-500/15 text-red-300 ring-1 ring-red-500/30",
  grey: "bg-mist-200 text-muted ring-1 ring-white/10",
  sky: "bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30",
  violet: "bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30",
};

// Booking / provider / payment status ke colors
const statusTone = {
  Requested: "grey",
  Accepted: "navy",
  "On the way": "sky",
  "In Progress": "orange",
  Completed: "green",
  Cancelled: "red",
  pending: "orange",
  verified: "green",
  rejected: "red",
  unpaid: "grey",
  paid: "green",
  succeeded: "green",
  refunded: "violet",
  customer: "navy",
  provider: "orange",
  admin: "violet",
};

export default function Badge({ tone = "grey", status, children, className }) {
  const t = status ? statusTone[status] || "grey" : tone;
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold capitalize", tones[t], className)}>
      {children ?? status}
    </span>
  );
}
