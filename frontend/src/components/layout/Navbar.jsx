import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import Logo from "./Logo";
import Button from "../ui/Button";
import { useAuth } from "../../hooks/useAuth";

const links = [
  { href: "/#services", label: "Services" },
  { href: "/#features", label: "Features" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/track", label: "Track booking" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { isAuthenticated, status } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <Link key={l.href} to={l.href} className="link-underline text-sm font-semibold text-muted transition-colors hover:text-brand-400">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {status === "loading" ? null : isAuthenticated ? (
            <Button to="/dashboard" size="sm">
              Open dashboard
            </Button>
          ) : (
            <>
              <Button to="/login" variant="ghost" size="sm">
                Log in
              </Button>
              <Button to="/signup" size="sm">
                Sign up
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          className="grid size-10 place-items-center rounded-md text-heading hover:bg-mist-100 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X className="size-6" aria-hidden="true" /> : <Menu className="size-6" aria-hidden="true" />}
        </button>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-mist-200 bg-surface px-4 pb-5 pt-3 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col">
            {links.map((l) => (
              <Link
                key={l.href}
                to={l.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-3 font-semibold text-ink hover:bg-mist-100"
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex gap-2">
            {isAuthenticated ? (
              <Button to="/dashboard" className="flex-1" onClick={() => setOpen(false)}>
                Open dashboard
              </Button>
            ) : (
              <>
                <Button to="/login" variant="outline" className="flex-1" onClick={() => setOpen(false)}>
                  Log in
                </Button>
                <Button to="/signup" className="flex-1" onClick={() => setOpen(false)}>
                  Sign up
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
