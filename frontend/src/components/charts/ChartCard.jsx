import Card from "../ui/Card";
import { cn } from "../../lib/cn";

export default function ChartCard({ title, action, children, className }) {
  return (
    <Card className={cn("flex h-full flex-col", className)}>
      <div className="flex items-center justify-between gap-3 px-5 pt-5">
        <h2 className="text-base font-bold text-navy-900">{title}</h2>
        {action}
      </div>
      <div className="flex-1 p-5 pt-3">{children}</div>
    </Card>
  );
}

// Chart ko card ki bachi hui jagah mein fit karta hai (minHeight se kam nahi hota)
export function ChartFill({ minHeight = 240, children, ...props }) {
  return (
    <div className="relative h-full" style={{ minHeight }} {...props}>
      <div className="absolute inset-0">{children}</div>
    </div>
  );
}
