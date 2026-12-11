const raw = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const env = {
  apiUrl: raw.replace(/\/+$/, ""),
  isProd: import.meta.env.PROD,
  // Optional: set VITE_DEMO_PASSWORD on the host to show one-click demo logins
  // for the seeded customer@sahulat.test and provider@sahulat.test accounts.
  demoPassword: import.meta.env.VITE_DEMO_PASSWORD || "",
};

if (env.isProd && !import.meta.env.VITE_API_URL) {
  console.warn("VITE_API_URL is not set. Add it in your hosting environment variables.");
}
