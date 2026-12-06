// Saare react-query keys ek jagah: invalidate karte waqt typo ka masla nahi
export const queryKeys = {
  providers: (params) => ["providers", "list", params],
  provider: (id) => ["providers", "one", id],
  providerReviews: (id) => ["providers", "reviews", id],
  availability: (id, from) => ["providers", "availability", id, from],
  myProfile: ["providers", "me"],
  applications: (params) => ["providers", "applications", params],
  application: (id) => ["providers", "application", id],
  bookings: (params) => ["bookings", "list", params],
  booking: (id) => ["bookings", "one", id],
  receipt: (id) => ["bookings", "receipt", id],
  wallet: ["wallet"],
  transactions: (page) => ["wallet", "transactions", page],
  payments: (params) => ["payments", params],
  notifications: (params) => ["notifications", params],
  dashboard: (params) => ["admin", "dashboard", params],
  users: (params) => ["admin", "users", params],
};
