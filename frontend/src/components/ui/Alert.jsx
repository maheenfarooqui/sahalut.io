import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { cn } from "../../lib/cn";

const styles = {
  error: { box: "border-red-500/30 bg-red-500/10 text-red-300", Icon: AlertCircle },
  success: { box: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300", Icon: CheckCircle2 },
  info: { box: "border-brand-500/30 bg-brand-500/10 text-brand-400", Icon: Info },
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
