const raw = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const env = {
  apiUrl: raw.replace(/\/+$/, ""),
  isProd: import.meta.env.PROD,
};

if (env.isProd && !import.meta.env.VITE_API_URL) {
  console.warn("VITE_API_URL is not set. Add it in your hosting environment variables.");
}
