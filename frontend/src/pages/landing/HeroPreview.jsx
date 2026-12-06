import { motion } from "framer-motion";

// Sirf dikhane ke liye illustration (screen readers ke liye hidden). Asli data dashboard mein hai.
const steps = ["Requested", "Accepted", "On the way", "In Progress", "Completed"];

export default function HeroPreview() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-xl">
      <motion.div
        className="absolute -right-6 -top-8 size-44 bg-brand-500 shadow-[0_0_80px_rgb(200_245_60/0.5)] sm:-right-10 sm:size-56"
        animate={{ y: [0, -14, 0], rotate: [0, 4, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      />

      <motion.div whileHover={{ y: -6 }} transition={{ type: "spring", stiffness: 250, damping: 20 }} className="relative flex overflow-hidden bg-mist-50/90 shadow-lift ring-1 ring-white/10 backdrop-blur">
        <div className="hidden w-28 shrink-0 bg-navy-800 p-4 sm:block">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-navy-950">
            <span className="size-7 rounded-full bg-brand-500" />
          </div>
          <p className="mt-3 text-center text-[10px] font-extrabold tracking-wide text-white">CUSTOMER</p>
          <div className="mt-5 space-y-2.5 border-t border-white/10 pt-4">
            {["Overview", "Book", "Bookings", "Wallet"].map((n, i) => (
              <p key={n} className={i === 2 ? "text-[11px] font-semibold text-brand-500" : "text-[11px] font-semibold text-navy-100"}>
                {n}
              </p>
            ))}
          </div>
        </div>

        <div className="min-w-0 flex-1 p-4 sm:p-5">
          <p className="text-[10px] font-semibold text-muted">Tracking number</p>
          <div className="flex items-center justify-between">
            <p className="text-lg font-extrabold text-heading">SH-2026-0042</p>
            <span className="rounded-full bg-brand-500/15 px-2 py-0.5 text-[10px] font-bold text-brand-400"><span className="inline-block animate-pulse">●</span> Live</span>
          </div>

          <div className="mt-3 rounded-md bg-surface p-3 shadow-card">
            <div className="flex items-center">
              {steps.map((s, i) => (
                <div key={s} className="flex flex-1 items-center">
                  <span className={`grid size-5 shrink-0 place-items-center rounded-full text-[9px] font-bold ${i <= 2 ? "bg-brand-500 text-black" : "bg-mist-200 text-muted"} ${i === 2 ? "ring-4 ring-brand-500/40" : ""}`}>
                    {i + 1}
                  </span>
                  {i < steps.length - 1 && <span className={`h-0.5 flex-1 ${i < 2 ? "bg-brand-500" : "bg-mist-300"}`} />}
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] font-bold text-heading">Your provider is on the way</p>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="rounded-md bg-gradient-to-br from-brand-500/30 via-navy-800 to-navy-950 p-3 text-white ring-1 ring-brand-500/30">
              <p className="text-[10px] font-semibold text-navy-100">Wallet</p>
              <p className="mt-2 text-lg font-extrabold">Rs 22,700</p>
            </div>
            <div className="rounded-md bg-surface p-3 shadow-card">
              <p className="text-[10px] font-semibold text-muted">Plumber · DHA</p>
              <p className="mt-1 text-[11px] font-bold text-heading">Ali Plumbing ✓</p>
              <p className="text-[10px] text-brand-500">★★★★★ 4.8</p>
            </div>
          </div>

          <div className="mt-3 rounded-md bg-surface p-3 shadow-card">
            <p className="text-[10px] font-semibold text-muted">🔔 Notification</p>
            <p className="text-[11px] font-bold text-heading">Payment successful. Receipt RC-2026-0042</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
