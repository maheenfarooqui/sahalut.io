import { BadgeCheck } from "lucide-react";
import { cn } from "../../lib/cn";

// Customers ko sirf verified providers dikhte hain; badge backend ke isVerified se aata hai
export default function VerifiedBadge({ className }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-300", className)}
      title="Documents checked by Sahulat admin"
    >
      <BadgeCheck className="size-3.5" aria-hidden="true" />
      Verified
    </span>
  );
}
