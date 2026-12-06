import { Check, Circle } from "lucide-react";
import { passwordRules } from "../../validations/auth.schema";
import { cn } from "../../lib/cn";

const labels = ["Too weak", "Weak", "Fair", "Good", "Strong"];
const barColors = ["bg-red-500", "bg-red-500", "bg-brand-500", "bg-emerald-500", "bg-emerald-600"];

export default function PasswordChecklist({ value = "" }) {
  const results = passwordRules.map((r) => ({ ...r, ok: r.test(value) }));
  const score = results.filter((r) => r.ok).length;
  const level = Math.max(score - 1, 0);

  if (!value) return null;

  return (
    <div className="mt-3 rounded-md bg-mist-50 p-3.5">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {passwordRules.map((r, i) => (
            <span key={r.id} className={cn("h-1.5 flex-1 rounded-full", i < score ? barColors[level] : "bg-mist-200")} />
          ))}
        </div>
        <span className="w-16 text-right text-xs font-bold text-navy-900" aria-live="polite">
          {labels[level]}
        </span>
      </div>
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {results.map((r) => (
          <li key={r.id} className={cn("flex items-center gap-2 text-xs", r.ok ? "text-emerald-700" : "text-muted")}>
            {r.ok ? <Check className="size-3.5" aria-hidden="true" /> : <Circle className="size-3.5" aria-hidden="true" />}
            {r.label}
            <span className="sr-only">{r.ok ? "(done)" : "(missing)"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
