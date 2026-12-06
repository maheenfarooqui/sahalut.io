import { Star } from "lucide-react";
import { cn } from "../../lib/cn";

export default function Stars({ value = 0, count, size = "sm", className }) {
  const px = size === "lg" ? "size-5" : "size-3.5";
  return (
    <span className={cn("inline-flex items-center gap-1", className)} aria-label={`Rated ${Number(value).toFixed(1)} out of 5`}>
      <span className="flex" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={cn(px, i <= Math.round(value) ? "fill-brand-500 text-brand-500" : "text-mist-300")} />
        ))}
      </span>
      <span className="text-xs font-bold text-navy-900">{Number(value).toFixed(1)}</span>
      {count !== undefined && <span className="text-xs text-muted">({count})</span>}
    </span>
  );
}

// Review form ke liye clickable stars
export function StarInput({ value, onChange }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${i} star${i > 1 ? "s" : ""}`}
          onClick={() => onChange(i)}
          className="rounded p-0.5 hover:bg-mist-100"
        >
          <Star className={cn("size-7", i <= value ? "fill-brand-500 text-brand-500" : "text-mist-300")} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
