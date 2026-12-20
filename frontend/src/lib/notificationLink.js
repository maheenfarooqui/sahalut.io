// Notification par click karke kahan jana hai
export function notificationLink(n) {
  const d = n?.data || {};
  if (n?.type === "slot_open" && d.providerProfileId) {
    const q = new URLSearchParams({ service: d.serviceCode || "", date: d.date || "", slot: d.slot || "" });
    return `/dashboard/services/${d.providerProfileId}?${q}`;
  }
  return d.bookingId ? `/dashboard/bookings/${d.bookingId}` : null;
}
