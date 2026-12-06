import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  Bell,
  CalendarDays,
  ClipboardList,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import Logo from "./Logo";
import NotificationBell from "./NotificationBell";
import Badge from "../ui/Badge";
import { useAuth } from "../../hooks/useAuth";
import { useSocket } from "../../hooks/useSocket";
import { cn } from "../../lib/cn";

// Har role ko sirf apne links dikhte hain (asli check backend par hota hai)
const navItems = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/dashboard/services", label: "Book a service", icon: Search, roles: ["customer"] },
  { to: "/dashboard/bookings", label: "My bookings", icon: ClipboardList, roles: ["customer"] },
  { to: "/dashboard/wallet", label: "Wallet", icon: Wallet, roles: ["customer"] },
  { to: "/dashboard/bookings", label: "My jobs", icon: ClipboardList, roles: ["provider"] },
  { to: "/dashboard/provider/apply", label: "Profile & documents", icon: FileText, roles: ["provider"] },
  { to: "/dashboard/provider/availability", label: "Availability", icon: CalendarDays, roles: ["provider"] },
  { to: "/dashboard/bookings", label: "All bookings", icon: ClipboardList, roles: ["admin"] },
  { to: "/dashboard/admin/providers", label: "Provider verification", icon: BadgeCheck, roles: ["admin"] },
  { to: "/dashboard/admin/payments", label: "Payments", icon: CreditCard, roles: ["admin"] },
  { to: "/dashboard/admin/users", label: "Users", icon: Users, roles: ["admin"] },
  { to: "/dashboard/notifications", label: "Notifications", icon: Bell },
];

const titles = { customer: "Customer", provider: "Provider", admin: "Admin" };

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const items = navItems.filter((i) => !i.roles || i.roles.includes(user.role));

  const handleLogout = async () => {
    await logout();
    toast.success("You have been logged out");
    navigate("/login", { replace: true });
  };

  return (
    <div className="flex h-full flex-col px-5 py-7 text-white">
      <div className="flex flex-col items-center text-center">
        <div className="grid size-24 place-items-center overflow-hidden rounded-full bg-navy-950 ring-4 ring-brand-500/40 shadow-[0_0_40px_rgb(200_245_60/0.25)]">
          {user.avatar ? (
            <img src={user.avatar} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
          ) : (
            <span className="grid size-16 place-items-center rounded-full bg-surface text-brand-400">
              <User className="size-9" aria-hidden="true" />
            </span>
          )}
        </div>
        <p className="mt-4 max-w-full truncate text-xl font-extrabold uppercase tracking-wide">{user.username}</p>
        <p className="mt-1 max-w-full truncate text-xs text-navy-100/80">{user.email}</p>
        <Badge tone="orange" className="mt-3">
          {user.role}
        </Badge>
      </div>

      <nav aria-label="Dashboard" className="mt-8 flex-1">
        <ul className="divide-y divide-white/10 border-y border-white/10">
          {items.map(({ to, label, icon: Icon, end }) => (
            <li key={`${to}-${label}`}>
              <NavLink
                to={to}
                end={end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-4 border-l-2 px-3 py-3.5 text-[15px] font-semibold transition-all duration-300",
                    isActive ? "border-brand-500 bg-brand-500/10 text-brand-400" : "border-transparent text-navy-100 hover:translate-x-1 hover:bg-white/5 hover:text-white"
                  )
                }
              >
                <Icon className="size-[18px]" aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <button
        type="button"
        onClick={handleLogout}
        className="mt-6 flex items-center gap-4 rounded-md px-3 py-3 text-[15px] font-semibold text-navy-100 hover:bg-white/5 hover:text-white"
      >
        <LogOut className="size-[18px]" aria-hidden="true" />
        Log out
      </button>
    </div>
  );
}

function LiveDot() {
  const { connected } = useSocket();
  return (
    <span
      className={cn(
        "hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold sm:inline-flex",
        connected ? "bg-emerald-500/15 text-emerald-300" : "bg-mist-200 text-muted"
      )}
      title={connected ? "Live updates are on (Socket.IO connected)" : "Live updates are off. Data still loads normally."}
    >
      <span className={cn("size-2 rounded-full", connected ? "animate-pulse bg-emerald-600" : "bg-muted")} />
      {connected ? "Live" : "Offline"}
    </span>
  );
}

export default function DashboardLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Page badalne par mobile drawer band
  useEffect(() => setDrawerOpen(false), [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e) => e.key === "Escape" && setDrawerOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div className="min-h-screen bg-black lg:p-6">
      <div className="mx-auto flex min-h-screen max-w-[1440px] overflow-hidden bg-mist-50 shadow-lift ring-1 ring-white/10 lg:min-h-[calc(100vh-3rem)] lg:rounded-xl">
        {/* Desktop sidebar */}
        <aside className="hidden w-72 shrink-0 border-r border-white/10 bg-navy-800 lg:block print:hidden">
          <div className="sticky top-0 h-screen max-h-[calc(100vh-3rem)] overflow-y-auto">
            <SidebarContent />
          </div>
        </aside>

        {/* Mobile drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] overflow-y-auto bg-navy-800" aria-label="Menu">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="absolute right-3 top-3 grid size-9 place-items-center rounded-md text-white hover:bg-white/10"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
              <SidebarContent onNavigate={() => setDrawerOpen(false)} />
            </aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between gap-4 border-b border-mist-200 bg-surface/60 px-5 py-4 sm:px-8 print:hidden">
            <div className="flex items-center gap-3">
              <Logo className="lg:hidden" />
              <h1 className="text-xl font-bold text-heading">Dashboard {titles[user.role]}</h1>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <LiveDot />
              <Link to="/" className="hidden text-sm font-semibold text-muted hover:text-heading md:block">
                View website
              </Link>
              <NotificationBell />
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open menu"
                className="grid size-10 place-items-center rounded-md text-heading hover:bg-mist-200 lg:hidden"
              >
                <Menu className="size-6" aria-hidden="true" />
              </button>
            </div>
          </header>

          <main className="flex-1 p-5 sm:p-8">
            {/* Page badalne par halka fade + slide */}
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </main>
        </div>
      </div>
    </div>
  );
}
