import { useId } from "react";
import { cn } from "../../lib/cn";

// Label + error + hint ka common wrapper. children ko ek function de kar id/aria props milte hain.
export default function Field({ label, error, hint, id, className, children }) {
  const autoId = useId();
  const fieldId = id || autoId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={fieldId} className="mb-1.5 block text-sm font-semibold text-ink">
          {label}
        </label>
      )}
      {children({ id: fieldId, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })}
      {error ? (
        <p id={`${fieldId}-error`} className="mt-1.5 text-sm text-red-400">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const controlClass = (error, extra) =>
  cn(
    "w-full rounded-md border bg-mist-50 px-3.5 text-[15px] text-ink placeholder:text-muted/70",
    "transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/60",
    error ? "border-red-500" : "border-mist-300 hover:border-mist-300 hover:border-brand-500/40 focus:border-brand-500",
    extra
  );
