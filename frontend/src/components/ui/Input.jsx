import Field, { controlClass } from "./Field";
import { cn } from "../../lib/cn";

// react-hook-form ka register() seedha chalta hai: <Input {...register("email")} />
export default function Input({ label, error, hint, icon: Icon, endAdornment, className, id, ref, ...props }) {
  return (
    <Field label={label} error={error} hint={hint} id={id} className={className}>
      {(aria) => (
        <div className="relative">
          {Icon && (
            <Icon className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden="true" />
          )}
          <input
            ref={ref}
            {...aria}
            {...props}
            className={controlClass(error, cn("h-11", Icon && "pl-10", endAdornment && "pr-11"))}
          />
          {endAdornment && <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{endAdornment}</div>}
        </div>
      )}
    </Field>
  );
}
