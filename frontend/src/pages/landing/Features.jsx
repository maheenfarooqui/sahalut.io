import { BadgeCheck, Bell, LayoutDashboard, Radio, ShieldCheck, Wallet } from "lucide-react";
import { cn } from "../../lib/cn";
import { motion } from "framer-motion";
import { Reveal, Stagger, staggerItem, cardHover } from "../../components/motion/Reveal";

const features = [
  {
    icon: ShieldCheck,
    title: "Three roles, checked on the server",
    text: "Customers book, providers do the work, admins run the marketplace. Every sensitive action is checked by role and ownership on the backend.",
    className: "bg-gradient-to-br from-brand-500/25 via-navy-800 to-navy-950 text-white ring-1 ring-brand-500/30 sm:col-span-2",
    tone: "dark",
  },
  { icon: BadgeCheck, title: "Verified providers", text: "Providers upload CNIC and certificates. Only admin-verified providers get the badge and appear to customers." },
  { icon: Radio, title: "Live booking tracking", text: "Requested, accepted, on the way, in progress, completed. Each step appears instantly and the history can never be edited." },
  { icon: Wallet, title: "Sahulat Wallet", text: "Pay from your balance. A retry never charges twice, and cancelled paid bookings are refunded automatically." },
  { icon: Bell, title: "Notifications", text: "New-job alerts for providers and status updates for customers, saved so you never miss one." },
  {
    icon: LayoutDashboard,
    title: "Admin dashboard",
    text: "Bookings by status, category and area, simulated revenue, fraud flags, filters and CSV export.",
    className: "bg-gradient-to-tr from-brand-100 to-mist-50 ring-1 ring-brand-500/20",
  },
];

export default function Features() {
  return (
    <section id="features" className="bg-surface py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal as="h2" className="max-w-xl text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">
          Everything a household needs, in one trusted place
        </Reveal>

        <Stagger className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text, className, tone }) => {
            const dark = tone === "dark";
            return (
              <motion.article key={title} variants={staggerItem} {...cardHover} className={cn("group p-6 transition-shadow duration-300 hover:shadow-glow", className || "bg-mist-50 ring-1 ring-mist-200")}>
                <span className={cn("grid size-11 place-items-center", dark ? "bg-brand-500 text-black" : "bg-brand-500/15 text-brand-400 ring-1 ring-brand-500/30 transition-colors duration-300 group-hover:bg-brand-500 group-hover:text-black")}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className={cn("mt-5 text-xl font-bold", dark ? "text-white" : "text-heading")}>{title}</h3>
                <p className={cn("mt-2 max-w-md leading-relaxed", dark ? "text-navy-100" : "text-muted")}>{text}</p>
              </motion.article>
            );
          })}
        </Stagger>
      </div>
    </section>
  );
}
