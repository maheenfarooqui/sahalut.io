// Sahulat ke teen roles. Poore backend mein yahi constants use karo (string typo se bacho).
export const ROLES = Object.freeze({
  CUSTOMER: "customer",
  PROVIDER: "provider",
  ADMIN: "admin",
});

export const ALL_ROLES = Object.values(ROLES);

// Signup par khud se chunne wale roles. Admin sirf invite code se.
export const SELF_SIGNUP_ROLES = [ROLES.CUSTOMER, ROLES.PROVIDER];

// Purane data mein role "user" tha, usay customer samjho
export function normalizeRole(role) {
  if (role === "user") return ROLES.CUSTOMER;
  return ALL_ROLES.includes(role) ? role : ROLES.CUSTOMER;
}
