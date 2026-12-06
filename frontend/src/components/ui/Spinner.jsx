import { Loader2 } from "lucide-react";
import { cn } from "../../lib/cn";
import { LogoMark } from "../layout/Logo";
import { site } from "../../config/site";

export default function Spinner({ className, label = "Loading" }) {
  return <Loader2 role="status" aria-label={label} className={cn("size-6 animate-spin text-navy-800", className)} />;
}

// Page load hote waqt brand logo + ghoomta ring
export function PageLoader({ label, fullScreen = false }) {
  return (
    <div
      role="status"
      aria-label={label || `Loading ${site.name}`}
      className={cn("grid place-items-center", fullScreen ? "min-h-screen" : "min-h-[50vh]")}
    >
      <div className="flex flex-col items-center gap-4">
        <div className="relative grid size-20 place-items-center">
          <span className="absolute inset-0 animate-spin rounded-full border-4 border-navy-900/10 border-t-brand-500" />
          <LogoMark className="size-12 animate-pulse" />
        </div>
        <p className="text-lg font-extrabold tracking-tight text-navy-900">{site.name}</p>
        {label && <p className="-mt-3 text-sm text-muted">{label}</p>}
      </div>
    </div>
  );
}
