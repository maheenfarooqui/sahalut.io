import { cn } from "../../lib/cn";

// highlight=true: navy wala bada card (screenshot ke "Earning" card jaisa)
export default function StatCard({ label, value, icon: Icon, highlight = false }) {
  return (
    <div
      className={cn(
        "rounded-lg p-5",
        highlight ? "bg-gradient-to-br from-navy-800 to-navy-950 text-white shadow-lift" : "bg-white text-ink shadow-card"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className={cn("text-sm font-semibold", highlight ? "text-navy-100" : "text-muted")}>{label}</p>
        {Icon && (
          <span
            className={cn(
              "grid size-8 place-items-center rounded-full",
              highlight ? "bg-white text-navy-900" : "bg-brand-100 text-brand-700"
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-4 text-3xl font-extrabold tracking-tight">{value}</p>
    </div>
  );
}
