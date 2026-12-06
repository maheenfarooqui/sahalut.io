import { Link } from "react-router-dom";
import { site } from "../../config/site";
import { cn } from "../../lib/cn";

export function LogoMark({ className }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#1b3d66" />
      <path
        d="M20.5 11.2c-1-.9-2.5-1.5-4.2-1.5-2.7 0-4.6 1.4-4.6 3.5 0 2.3 2 3 4.2 3.5 1.6.4 2.3.7 2.3 1.4 0 .7-.8 1.2-2 1.2-1.4 0-2.6-.6-3.4-1.5l-1.8 2c1.2 1.3 3 2 5.1 2 2.9 0 4.9-1.4 4.9-3.8 0-2.3-1.9-3.1-4.3-3.6-1.5-.3-2.2-.6-2.2-1.2 0-.6.7-1 1.7-1 1.1 0 2 .4 2.7 1.1l1.6-2.1Z"
        fill="#f7a21b"
      />
      <circle cx="23" cy="22" r="2" fill="#fff" />
    </svg>
  );
}

export default function Logo({ light = false, to = "/", className }) {
  return (
    <Link to={to} className={cn("inline-flex items-center gap-2.5", className)} aria-label={`${site.name} home`}>
      <LogoMark />
      <span className={cn("text-xl font-extrabold tracking-tight", light ? "text-white" : "text-navy-900")}>{site.name}</span>
    </Link>
  );
}
