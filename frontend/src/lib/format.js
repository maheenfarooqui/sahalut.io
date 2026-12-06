const currency = new Intl.NumberFormat("en-PK", {
  style: "currency",
  currency: "PKR",
  maximumFractionDigits: 0,
});

export const formatCurrency = (n = 0) => currency.format(Number(n) || 0);
export const formatNumber = (n = 0) => new Intl.NumberFormat("en-PK").format(Number(n) || 0);

// Backend Pakistan time (UTC+5) mein slot save karta hai, isliye dates bhi Asia/Karachi mein dikhao
const TZ = "Asia/Karachi";

export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ })
    : "";

export const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: TZ,
      })
    : "";

export const timeAgo = (value) => {
  const s = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return formatDate(value);
};

// Aaj ki date (Pakistan time) YYYY-MM-DD
export const todayPk = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10);
export const addDays = (d, n) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 864e5).toISOString().slice(0, 10);

export const newIdempotencyKey = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
