// Sahulat service catalogue - Sahulat Data Pack ki services.csv se (17 services, 4 categories).
// IDs (S001...) data pack wale hi hain, taake imported bookings/providers seedha match karein.
export const SERVICES = Object.freeze([
  { code: "S001", category: "Home Services", name: "AC Repair", minPrice: 2500, maxPrice: 6000 },
  { code: "S002", category: "Home Services", name: "Electrician", minPrice: 800, maxPrice: 3000 },
  { code: "S003", category: "Home Services", name: "Plumber", minPrice: 700, maxPrice: 2800 },
  { code: "S004", category: "Home Services", name: "Deep Cleaning", minPrice: 3000, maxPrice: 9000 },
  { code: "S005", category: "Home Services", name: "Carpenter", minPrice: 1000, maxPrice: 4000 },
  { code: "S006", category: "Home Services", name: "Pest Control", minPrice: 2500, maxPrice: 7000 },
  { code: "S007", category: "Health", name: "GP Consultation", minPrice: 1000, maxPrice: 2500 },
  { code: "S008", category: "Health", name: "Lab Test at Home", minPrice: 1500, maxPrice: 6000 },
  { code: "S009", category: "Health", name: "Physiotherapy Session", minPrice: 2000, maxPrice: 4500 },
  { code: "S010", category: "Health", name: "Dental Check-up", minPrice: 1500, maxPrice: 4000 },
  { code: "S011", category: "Bills & Top-ups", name: "Electricity Bill", minPrice: 2000, maxPrice: 25000 },
  { code: "S012", category: "Bills & Top-ups", name: "Mobile Top-up", minPrice: 100, maxPrice: 2000 },
  { code: "S013", category: "Bills & Top-ups", name: "Internet Bill", minPrice: 2500, maxPrice: 6000 },
  { code: "S014", category: "Bills & Top-ups", name: "Gas Bill", minPrice: 500, maxPrice: 6000 },
  { code: "S015", category: "Education", name: "Home Tutor (Math)", minPrice: 3000, maxPrice: 12000 },
  { code: "S016", category: "Education", name: "Quran Tutor", minPrice: 2500, maxPrice: 8000 },
  { code: "S017", category: "Education", name: "Coding Class", minPrice: 4000, maxPrice: 15000 },
]);

export const SERVICE_CODES = SERVICES.map((s) => s.code);
export const SERVICE_CATEGORIES = [...new Set(SERVICES.map((s) => s.category))];
export const getService = (code) => SERVICES.find((s) => s.code === String(code).toUpperCase());

// Data pack ke Karachi areas
export const AREAS = Object.freeze([
  "Clifton",
  "DHA",
  "FB Area",
  "Gulistan-e-Johar",
  "Gulshan-e-Iqbal",
  "Korangi",
  "Lyari",
  "Malir",
  "Nazimabad",
  "North Nazimabad",
  "PECHS",
  "Saddar",
]);

// Provider verification statuses
// Jis provider ne calendar set nahi kiya, uske liye standard hours (frontend catalog ke DEFAULT_SLOTS jaise)
export const DEFAULT_SLOTS = Object.freeze(["09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00", "18:00"]);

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

// Booking statuses (task paper ke mutabiq)
export const BOOKING_STATUS = Object.freeze({
  REQUESTED: "Requested",
  ACCEPTED: "Accepted",
  ON_THE_WAY: "On the way",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
});
