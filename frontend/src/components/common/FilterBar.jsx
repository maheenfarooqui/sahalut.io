import { cn } from "../../lib/cn";

// Filters ke liye chhota card: andar Select/Input daalo
export default function FilterBar({ children, className }) {
  return (
    <div className={cn("mb-5 grid gap-3 rounded-lg bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4", className)}>{children}</div>
  );
}
