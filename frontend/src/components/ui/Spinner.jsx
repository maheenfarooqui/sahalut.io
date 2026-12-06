import { Loader2 } from "lucide-react";
import { cn } from "../../lib/cn";
import { Wordmark } from "../layout/Logo";
import { site } from "../../config/site";

export default function Spinner({ className, label = "Loading" }) {
  return <Loader2 role="status" aria-label={label} className={cn("size-6 animate-spin text-navy-800", className)} />;
}

// Page load hote waqt brand naam + neeche chalti hui line
export function PageLoader({ label, fullScreen = false }) {
  return (
    <div
      role="status"
      aria-label={label || `Loading ${site.name}`}
      className={cn("grid place-items-center", fullScreen ? "min-h-screen" : "min-h-[50vh]")}
    >
      <div className="flex flex-col items-center gap-3">
        <Wordmark className="animate-pulse text-4xl" />
        <span className="relative h-1 w-32 overflow-hidden bg-navy-900/10">
          <span className="absolute inset-y-0 left-0 w-1/3 animate-[loader-slide_1.1s_ease-in-out_infinite] bg-brand-500" />
        </span>
        {label && <p className="text-sm text-muted">{label}</p>}
      </div>
    </div>
  );
}
