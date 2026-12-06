import { motion } from "framer-motion";
import { Reveal, Stagger, staggerItem } from "../../components/motion/Reveal";

const steps = [
  { title: "Pick a verified provider", text: "Filter by service, area and rating, then choose a free time slot." },
  { title: "Provider accepts", text: "They confirm the final price. You pay from your Sahulat Wallet and get a QR receipt." },
  { title: "Track it live", text: "See when they are on the way, when work starts and when it is done. Then leave a review." },
];

export default function Steps() {
  return (
    <section id="how-it-works" className="bg-mist-100 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal as="h2" className="text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">
          How it works
        </Reveal>

        <Stagger as="ol" className="mt-12 grid gap-8 md:grid-cols-3">
          {steps.map((s, i) => (
            <motion.li key={s.title} variants={staggerItem} className="relative">
              <motion.span whileHover={{ rotate: 8, scale: 1.08 }} className="relative z-10 grid size-12 place-items-center bg-brand-500 text-lg font-extrabold text-black ring-8 ring-mist-100 animate-pulse-glow">
                {i + 1}
              </motion.span>
              {i < steps.length - 1 && (
                <span aria-hidden="true" className="absolute left-14 top-6 hidden h-0.5 w-[calc(100%-3.5rem)] bg-gradient-to-r from-brand-500/70 to-transparent md:block" />
              )}
              <h3 className="mt-5 text-xl font-bold text-heading">{s.title}</h3>
              <p className="mt-2 max-w-xs leading-relaxed text-muted">{s.text}</p>
            </motion.li>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
