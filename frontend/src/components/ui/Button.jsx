import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { cn } from "../../lib/cn";

const variants = {
  primary: "btn-shine bg-brand-500 text-black hover:bg-brand-400 hover:shadow-glow",
  navy: "border border-mist-300 bg-navy-800 text-white hover:border-brand-500/60 hover:bg-mist-200",
  light: "btn-shine bg-white text-black hover:bg-brand-400",
  outline: "border border-mist-300 bg-transparent text-ink hover:border-brand-500 hover:text-brand-400",
  ghost: "text-ink hover:bg-mist-200 hover:text-brand-400",
  danger: "bg-red-600 text-white hover:bg-red-700",
};

const sizes = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-base",
};

export default function Button({
  to,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className,
  children,
  type = "button",
  ...props
}) {
  const classes = cn(
    "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-all duration-300 active:scale-[0.97]",
    "disabled:cursor-not-allowed disabled:opacity-60",
    variants[variant],
    sizes[size],
    className
  );

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={classes} {...props}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
