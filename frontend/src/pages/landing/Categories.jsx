import { motion } from "framer-motion";
import { Reveal, Stagger, staggerItem, cardHover } from "../../components/motion/Reveal";
import { BookOpen, HeartPulse, Home, Receipt } from "lucide-react";
import { CATEGORIES, SERVICES } from "../../config/catalog";
import { formatCurrency } from "../../lib/format";

const ICONS = { "Home Services": Home, Health: HeartPulse, "Bills & Top-ups": Receipt, Education: BookOpen };

export default function Categories() {
  return (
    <section id="services" className="bg-mist-50 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal>
          <h2 className="text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">17 services across Karachi</h2>
          <p className="mt-3 max-w-xl text-muted">Prices are ranges. Your provider confirms the final amount before you pay.</p>
        </Reveal>
        <Stagger className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORIES.map((c) => {
            const Icon = ICONS[c] || Home;
            return (
              <motion.article key={c} variants={staggerItem} {...cardHover} className="group bg-surface p-5 shadow-card ring-1 ring-mist-200 transition-shadow duration-300 hover:shadow-glow">
                <span className="grid size-11 place-items-center rounded-full bg-brand-500/15 text-brand-400 ring-1 ring-brand-500/30 transition-transform duration-500 group-hover:rotate-[360deg] group-hover:bg-brand-500 group-hover:text-black">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-bold text-heading">{c}</h3>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {SERVICES.filter((s) => s.category === c).map((s) => (
                    <li key={s.code} className="flex justify-between gap-2">
                      <span className="text-ink">{s.name}</span>
                      <span className="whitespace-nowrap text-xs text-muted">from {formatCurrency(s.minPrice)}</span>
                    </li>
                  ))}
                </ul>
              </motion.article>
            );
          })}
        </Stagger>
      </div>
    </section>
  );
}
