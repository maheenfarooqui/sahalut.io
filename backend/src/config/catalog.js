// Sahulat service categories (home + health). Bookings aur admin dashboard bhi yahi list use karenge.
export const SERVICE_CATEGORIES = Object.freeze([
  "plumbing",
  "electrician",
  "cleaning",
  "ac-repair",
  "carpentry",
  "painting",
  "appliance-repair",
  "pest-control",
  "doctor",
  "nurse",
  "physiotherapy",
  "lab-test",
  "tutoring",
]);

// Provider verification statuses
export const PROVIDER_STATUS = Object.freeze({
  PENDING: "pending",
  VERIFIED: "verified",
  REJECTED: "rejected",
});

// Application ke saath kaun se documents aate hain (multer field names)
export const DOCUMENT_TYPES = Object.freeze({
  cnicFront: { label: "CNIC front", required: true },
  cnicBack: { label: "CNIC back", required: true },
  certificate: { label: "Skill / license certificate", required: false },
});
