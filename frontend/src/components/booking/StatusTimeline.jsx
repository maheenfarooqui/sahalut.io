import { Check, X } from "lucide-react";
import { cn } from "../../lib/cn";
import { formatDateTime } from "../../lib/format";

const FLOW = ["Requested", "Accepted", "On the way", "In Progress", "Completed"];

// Upar progress steps, neeche poori history (append-only, backend se jaisi aayi)
export function StatusSteps({ status, history = [] }) {
  const cancelled = status === "Cancelled";
  const reached = new Set(history.map((h) => h.status));
  const currentIdx = FLOW.indexOf(status);
  const isDone = (i) => (cancelled ? reached.has(FLOW[i]) : i <= currentIdx);

  return (
    <ol className="grid grid-cols-5 gap-1" aria-label="Booking progress">
      {FLOW.map((s, i) => {
        const done = isDone(i);
        const current = !cancelled && i === currentIdx;
        return (
          <li key={s} className="flex flex-col items-center text-center" aria-current={current ? "step" : undefined}>
            <div className="flex w-full items-center">
              <span className={cn("h-0.5 flex-1", i === 0 ? "invisible" : done ? "bg-brand-500" : "bg-mist-300")} />
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full text-xs font-extrabold",
                  done ? "bg-navy-800 text-white" : "bg-mist-200 text-muted",
                  current && "ring-4 ring-brand-500/40"
                )}
              >
                {done ? <Check className="size-4" aria-hidden="true" /> : i + 1}
              </span>
              <span className={cn("h-0.5 flex-1", i === FLOW.length - 1 ? "invisible" : isDone(i + 1) ? "bg-brand-500" : "bg-mist-300")} />
            </div>
            <span className={cn("mt-2 text-[11px] font-bold leading-tight sm:text-xs", done ? "text-navy-900" : "text-muted")}>{s}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default function StatusTimeline({ history = [] }) {
  return (
    <ol className="relative ml-2.5 space-y-5 border-l-2 border-mist-200 pl-6">
      {history.map((h, i) => {
        const cancelled = h.status === "Cancelled";
        return (
          <li key={`${h.status}-${h.at}-${i}`} className="relative">
            <span
              className={cn(
                "absolute -left-[35px] top-0.5 grid size-5 place-items-center rounded-full ring-4 ring-white",
                cancelled ? "bg-red-600 text-white" : i === history.length - 1 ? "bg-brand-500 text-navy-950" : "bg-navy-800 text-white"
              )}
            >
              {cancelled ? <X className="size-3" aria-hidden="true" /> : <Check className="size-3" aria-hidden="true" />}
            </span>
            <p className="font-bold text-navy-900">{h.status}</p>
            <p className="text-xs text-muted">
              {formatDateTime(h.at)}
              {h.byRole && <> · by {h.by?.username ? `${h.by.username} (${h.byRole})` : h.byRole}</>}
            </p>
            {h.note && <p className="mt-1 text-sm text-ink">{h.note}</p>}
          </li>
        );
      })}
    </ol>
  );
}
