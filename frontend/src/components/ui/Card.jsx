import { cn } from "../../lib/cn";

export default function Card({ className, children, ...props }) {
  return (
    <div className={cn("rounded-lg bg-white shadow-card", className)} {...props}>
      {children}
    </div>
  );
}
