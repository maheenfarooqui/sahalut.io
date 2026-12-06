import { cn } from "../../lib/cn";

export default function Card({ className, children, ...props }) {
  return (
    <div className={cn("rounded-lg bg-surface shadow-card transition-shadow duration-300", className)} {...props}>
      {children}
    </div>
  );
}
