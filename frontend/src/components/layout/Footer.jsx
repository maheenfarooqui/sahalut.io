import { Link } from "react-router-dom";
import Logo from "./Logo";
import { site } from "../../config/site";

export default function Footer() {
  return (
    <footer className="border-t border-white/10 bg-black text-navy-100">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-xs">
          <Logo light />
          <p className="mt-3 text-sm text-navy-100/80">{site.tagline}</p>
        </div>
        <div className="flex gap-16 text-sm">
          <div>
            <h3 className="font-bold text-white">Sahulat</h3>
            <ul className="mt-3 space-y-2">
              <li><Link to="/#features" className="transition-colors hover:text-brand-400">Features</Link></li>
              <li><Link to="/#how-it-works" className="transition-colors hover:text-brand-400">How it works</Link></li>
              <li><Link to="/track" className="transition-colors hover:text-brand-400">Track a booking</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold text-white">Account</h3>
            <ul className="mt-3 space-y-2">
              <li><Link to="/login" className="transition-colors hover:text-brand-400">Log in</Link></li>
              <li><Link to="/signup" className="transition-colors hover:text-brand-400">Sign up</Link></li>
              <li><a href={`mailto:${site.email}`} className="transition-colors hover:text-brand-400">{site.email}</a></li>
            </ul>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-navy-100/70">
        &copy; {new Date().getFullYear()} {site.name}. FemHack 2026 demo with synthetic data.
      </div>
    </footer>
  );
}
