// Simple in-memory limiter. Local par poori tarah chalta hai.
// Vercel (serverless) par har instance ka apna counter hota hai, isliye wahan yeh "kaafi hadd tak" rokta hai.
export function rateLimit({
  windowMs = 60_000,
  max = 12,
  message = "Too many questions. Please wait a minute and try again.",
} = {}) {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.user?.id || req.ip;
    const entry = hits.get(key);

    if (!entry || entry.reset <= now) {
      hits.set(key, { count: 1, reset: now + windowMs });
    } else if (++entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.reset - now) / 1000)));
      return res.status(429).json({ message });
    }

    // Purani entries saaf karo (memory na barhe)
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
    next();
  };
}

// Login/register par brute-force rokne ke liye: 15 min mein 20 koshishen per IP
export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 20,
  message: "Too many login attempts. Please try again in a few minutes.",
});
