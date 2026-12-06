import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { cn } from "../../lib/cn";

const styles = {
  error: { box: "border-red-200 bg-red-50 text-red-800", Icon: AlertCircle },
  success: { box: "border-emerald-200 bg-emerald-50 text-emerald-800", Icon: CheckCircle2 },
  info: { box: "border-navy-100 bg-navy-100/50 text-navy-900", Icon: Info },
};

export default function Alert({ type = "error", children, className }) {
  const { box, Icon } = styles[type];
  return (
    <div role={type === "error" ? "alert" : "status"} className={cn("flex gap-2.5 rounded-md border px-3.5 py-3 text-sm", box, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
