import { Link } from "react-router-dom";
import { site } from "../../config/site";
import { cn } from "../../lib/cn";

// Logo sirf naam hai (Playfair Display), koi box ya icon nahi
export function Wordmark({ light = false, className }) {
  return (
    <span className={cn("font-display text-2xl font-extrabold italic tracking-tight", light ? "text-white" : "text-heading", className)}>
      {site.name}
      <span className="not-italic text-brand-500">.</span>
    </span>
  );
}

export default function Logo({ light = false, to = "/", className }) {
  return (
    <Link to={to} className={cn("inline-flex items-center", className)} aria-label={`${site.name} home`}>
      <Wordmark light={light} />
    </Link>
  );
}
