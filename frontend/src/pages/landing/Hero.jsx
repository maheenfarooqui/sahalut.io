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
    <section className="overflow-hidden bg-gradient-to-b from-mist-200 to-mist-100">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div>
          <motion.p {...fadeUp(0)} className="mb-4 inline-flex bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700">
            Home services · Health · Bills · Tutoring
          </motion.p>
          <motion.h1 {...fadeUp(0.1)} className="max-w-xl text-4xl font-extrabold leading-[1.1] tracking-tight text-navy-900 sm:text-5xl lg:text-6xl">
            One app for
            {/* min-h: typing ke dauran neeche ka content upar neeche na hile */}
            <span className="block min-h-[2.3em] text-brand-600 sm:min-h-[1.15em]">
              <Typewriter words={WORDS} className="italic" />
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
