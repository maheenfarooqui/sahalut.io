import { motion } from "framer-motion";

// Scroll trigger: element screen mein aate hi neeche se fade-in (sirf ek dafa)
export function Reveal({ children, delay = 0, y = 32, className, as = "div" }) {
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Tag>
  );
}

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.05 } },
};
export const staggerItem = {
  hidden: { opacity: 0, y: 36 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } },
};

// Cards ki list: scroll par ek ke baad ek aate hain
export function Stagger({ children, className, as = "div" }) {
  const Tag = motion[as];
  return (
    <Tag className={className} variants={container} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.15 }}>
      {children}
    </Tag>
  );
}

// Card par hover karo to halka sa upar uthta hai
export const cardHover = {
  whileHover: { y: -6, transition: { type: "spring", stiffness: 300, damping: 20 } },
  whileTap: { scale: 0.99 },
};
