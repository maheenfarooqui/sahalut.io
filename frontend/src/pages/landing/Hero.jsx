import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Button from "../../components/ui/Button";
import Typewriter from "../../components/motion/Typewriter";
import HeroPreview from "./HeroPreview";
import { useAuth } from "../../hooks/useAuth";

const WORDS = ["everyday services.", "home repairs.", "doctor visits.", "bill payments.", "home tutoring."];

// Page khulte hi upar se neeche ek ke baad ek aate hain
const fadeUp = (delay) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
});

export default function Hero() {
  const { isAuthenticated } = useAuth();

  return (
    <section className="relative isolate overflow-hidden bg-black">
      {/* Background: grid + chalte hue lime glow blobs */}
      <div aria-hidden="true" className="bg-grid absolute inset-0 -z-10" />
      <motion.div
        aria-hidden="true"
        className="absolute -left-32 top-10 -z-10 size-[28rem] rounded-full bg-brand-500/20 blur-[120px]"
        animate={{ x: [0, 80, 0], y: [0, 40, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        aria-hidden="true"
        className="absolute -right-24 bottom-0 -z-10 size-[24rem] rounded-full bg-emerald-400/15 blur-[120px]"
        animate={{ x: [0, -60, 0], y: [0, -50, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
      />
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div>
          <motion.p {...fadeUp(0)} className="mb-4 inline-flex items-center gap-2 border border-brand-500/30 bg-brand-500/10 px-3 py-1 text-xs font-bold text-brand-400 backdrop-blur">
            <span className="size-1.5 rounded-full bg-brand-500 animate-pulse-glow" aria-hidden="true" />
            Home services · Health · Bills · Tutoring
          </motion.p>
          <motion.h1 {...fadeUp(0.1)} className="max-w-xl text-4xl font-extrabold leading-[1.1] tracking-tight text-heading sm:text-5xl lg:text-6xl">
            One app for
            {/* min-h: typing ke dauran neeche ka content upar neeche na hile */}
            <span className="block min-h-[2.3em] sm:min-h-[1.15em]">
              <Typewriter words={WORDS} className="text-gradient italic" />
            </span>
          </motion.h1>
          <motion.p {...fadeUp(0.2)} className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
            Book a verified plumber, doctor or tutor, pay from your Sahulat Wallet and watch every step live, from request to completion.
          </motion.p>

          <motion.div {...fadeUp(0.3)} className="mt-8 flex flex-wrap gap-3">
            {isAuthenticated ? (
              <Button to="/dashboard" size="lg">
                Open dashboard
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            ) : (
              <>
                <Button to="/signup" size="lg">
                  Create free account
                </Button>
                <Button to="/track" variant="outline" size="lg">
                  Track a booking
                </Button>
              </>
            )}
          </motion.div>

          <motion.p {...fadeUp(0.4)} className="mt-5 text-sm text-muted">
            Are you a professional? Sign up as a provider and get verified.
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0, x: 40, scale: 0.97 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          <HeroPreview />
        </motion.div>
      </div>
    </section>
  );
}
