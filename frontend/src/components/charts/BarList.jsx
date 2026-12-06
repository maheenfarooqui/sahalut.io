import ChartCard from "./ChartCard";
import { formatCurrency, formatNumber } from "../../lib/format";

// Horizontal bars (area-wise, top services): labels lambe hon to bhi parhne mein aasaan
export default function BarList({ title, rows, money = false, action }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  const fmt = money ? formatCurrency : formatNumber;
  return (
    <ChartCard title={title} action={action}>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">No data for these filters.</p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((r, i) => (
            <li key={r.label}>
              <div className="mb-1 flex justify-between gap-3 text-xs">
                <span className="truncate font-semibold text-ink">{r.label}</span>
                <span className="font-bold text-navy-900">{fmt(r.value)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-mist-100">
                <div className={`h-full rounded-full ${i === 0 ? "bg-brand-500" : "bg-navy-800"}`} style={{ width: `${(r.value / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}
