import { cn } from "../../lib/cn";

const tones = {
  navy: "bg-navy-100 text-navy-900",
  orange: "bg-brand-100 text-brand-700",
  green: "bg-emerald-100 text-emerald-800",
  red: "bg-red-100 text-red-700",
  grey: "bg-mist-200 text-muted",
  sky: "bg-sky-100 text-sky-800",
  violet: "bg-violet-100 text-violet-800",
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
