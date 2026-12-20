import mongoose from "mongoose";
import bookingModel, { ACTIVE_STATUSES } from "../models/booking.model.js";
import providerProfileModel from "../models/providerProfile.model.js";
import { nextTrackingNumber } from "../models/counter.model.js";
import { AREAS, BOOKING_STATUS as S, PROVIDER_STATUS, getService } from "../config/catalog.js";
import { ROLES } from "../config/roles.js";
import { appEvents, EVENTS } from "../services/events.js";
import slotWatchModel from "../models/slotWatch.model.js";
import { checkSlotAvailable, findAlternativeProviders, freeSlotsOn } from "./availability.controller.js";

// ---------------------------------------------------------------
// State machine: [current status][next status] = kaun se roles yeh kar sakte hain
// ---------------------------------------------------------------
export const TRANSITIONS = Object.freeze({
  [S.REQUESTED]: {
    [S.ACCEPTED]: [ROLES.PROVIDER],
    [S.CANCELLED]: [ROLES.CUSTOMER, ROLES.PROVIDER, ROLES.ADMIN], // provider ka cancel = decline
  },
  [S.ACCEPTED]: {
    [S.ON_THE_WAY]: [ROLES.PROVIDER],
    [S.CANCELLED]: [ROLES.CUSTOMER, ROLES.PROVIDER, ROLES.ADMIN],
  },
  [S.ON_THE_WAY]: {
    [S.IN_PROGRESS]: [ROLES.PROVIDER],
    [S.CANCELLED]: [ROLES.ADMIN],
  },
  [S.IN_PROGRESS]: {
    [S.COMPLETED]: [ROLES.PROVIDER],
    [S.CANCELLED]: [ROLES.ADMIN],
  },
  [S.COMPLETED]: {},
  [S.CANCELLED]: {},
});

const SLOT_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const canonicalArea = (a) => AREAS.find((x) => x.toLowerCase() === String(a || "").trim().toLowerCase());

// Pakistan time (UTC+5) mein date + slot ko Date banao
function slotToDate(dateStr, slot) {
  return new Date(`${dateStr}T${slot || "00:00"}:00+05:00`);
}

function pagination(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

function canSee(user, booking) {
  if (user.role === ROLES.ADMIN) return true;
  const id = (v) => String(v?._id ?? v);
  return id(booking.customer) === user.id || id(booking.provider) === user.id;
}

const POPULATE = [
  { path: "customer", select: "username email phone area" },
  { path: "provider", select: "username phone avatar" },
  { path: "providerProfile", select: "businessName status ratingAvg" },
  { path: "statusHistory.by", select: "username role" },
];

// ================= Slot clash (409) =================

const SLOT_TAKEN_MSG = "This slot was just booked by someone else.";

// Slot clash par customer ko 3 raste: (1) isi provider ke doosre khaali slots,
// (2) slot khulne par notification (waitlist), (3) isi area ke doosre free providers (achi rating pehle)
async function slotConflict(res, { profile, service, area, date, slot, message = SLOT_TAKEN_MSG, availableSlots }) {
  const providerUserId = String(profile.user._id ?? profile.user);
  const [freeSlots, alternatives] = await Promise.all([
    availableSlots ?? freeSlotsOn(profile._id, providerUserId, date),
    findAlternativeProviders({ excludeProfileId: profile._id, serviceCode: service.code, area, date, slot }),
  ]);
  return res.status(409).json({
    code: "SLOT_UNAVAILABLE",
    message,
    requested: { providerId: profile._id, serviceCode: service.code, area, date, slot },
    availableSlots: freeSlots,
    alternatives,
    // Waitlist sirf tab jab slot booked ho (calendar mein hi na ho to khulega nahi)
    canWaitlist: message === SLOT_TAKEN_MSG,
  });
}

// ================= Create =================

// POST /api/bookings   (customer)
// body: { providerId (ProviderProfile _id), serviceCode, scheduledFor: "2026-12-08", slot: "11:00", area, address, notes }
export async function createBooking(req, res) {
  const { providerId, serviceCode, scheduledFor, slot = "", address = "", notes = "", channel } = req.body;
  const errors = [];

  const service = serviceCode ? getService(serviceCode) : null;
  if (!service) errors.push("Valid serviceCode is required (e.g. S003)");
  if (!mongoose.isValidObjectId(providerId)) errors.push("Valid providerId is required");
  if (!DATE_RE.test(String(scheduledFor || ""))) errors.push("scheduledFor must be YYYY-MM-DD");
  if (!SLOT_RE.test(String(slot))) errors.push('slot must be HH:MM (e.g. "11:00")');
  const area = canonicalArea(req.body.area);
  if (!area) errors.push(`area must be one of: ${AREAS.join(", ")}`);
  if (errors.length) return res.status(400).json({ message: errors.join("; "), errors });

  const when = slotToDate(scheduledFor, slot);
  if (Number.isNaN(when.getTime())) return res.status(400).json({ message: "Invalid date" });
  if (when <= new Date()) return res.status(400).json({ message: "Booking time must be in the future" });

  // Sirf verified provider, jo yeh service deta ho aur is area mein kaam karta ho
  const profile = await providerProfileModel.findById(providerId).populate("user", "isActive role");
  if (!profile || profile.status !== PROVIDER_STATUS.VERIFIED || !profile.user?.isActive) {
    return res.status(400).json({ message: "Provider not found or not verified" });
  }
  if (!profile.services.includes(service.code)) {
    return res.status(400).json({ message: `This provider does not offer ${service.name}` });
  }
  if (profile.areas.length && !profile.areas.some((a) => a.toLowerCase() === area.toLowerCase())) {
    return res.status(400).json({ message: `This provider does not serve ${area}` });
  }

  // Provider ke calendar ke mutabiq slot khula hai?
  const providerUserId = String(profile.user._id);
  const conflict = { profile, service, area, date: scheduledFor, slot };
  const avail = await checkSlotAvailable(profile._id, scheduledFor, slot, providerUserId);
  if (!avail.ok) return slotConflict(res, { ...conflict, message: avail.message, availableSlots: avail.available });

  const slotKey = `${providerUserId}|${scheduledFor}|${slot}`;

  // Pehle check (taake tracking number zaya na ho). Asli guarantee neeche unique index deta hai.
  if (await bookingModel.exists({ slotKey })) return slotConflict(res, conflict);
  const trackingNumber = await nextTrackingNumber();

  try {
    const booking = await bookingModel.create({
      trackingNumber,
      customer: req.user.id,
      provider: providerUserId,
      providerProfile: profile._id,
      service: {
        code: service.code,
        name: service.name,
        category: service.category,
        minPrice: service.minPrice,
        maxPrice: service.maxPrice,
      },
      area,
      address: String(address).trim(),
      scheduledFor: when,
      slot,
      notes: String(notes).trim(),
      channel: ["App", "Web", "AI Assistant"].includes(channel) ? channel : "App",
      quotedPrice: service.minPrice, // estimate; provider accept par final quote deta hai
      status: S.REQUESTED,
      statusHistory: [{ status: S.REQUESTED, by: req.user.id, byRole: req.user.role, note: "Booking created" }],
      slotKey,
    });

    appEvents.emit(EVENTS.BOOKING_CREATED, { booking });
    await booking.populate(POPULATE);
    res.status(201).json({ message: "Booking requested", booking });
  } catch (err) {
    // Do customers ek hi waqt: jo DB mein pehle pohncha woh jeeta, doosre ko options
    if (err.code === 11000 && err.keyPattern?.slotKey) return slotConflict(res, conflict);
    throw err;
  }
}

// POST /api/bookings/waitlist   (customer)
// body: { providerId, serviceCode, scheduledFor, slot, area }  -> slot khulne par notification
export async function joinSlotWaitlist(req, res) {
  const { providerId, scheduledFor, slot } = req.body;
  const service = req.body.serviceCode ? getService(req.body.serviceCode) : null;
  if (!service || !mongoose.isValidObjectId(providerId) || !DATE_RE.test(String(scheduledFor || "")) || !SLOT_RE.test(String(slot))) {
    return res.status(400).json({ message: "providerId, serviceCode, scheduledFor (YYYY-MM-DD) and slot (HH:MM) are required" });
  }
  const when = slotToDate(scheduledFor, slot);
  if (when <= new Date()) return res.status(400).json({ message: "This slot is already in the past" });

  const profile = await providerProfileModel.findOne({ _id: providerId, status: PROVIDER_STATUS.VERIFIED }).select("user");
  if (!profile) return res.status(404).json({ message: "Provider not found" });

  const slotKey = `${profile.user}|${scheduledFor}|${slot}`;
  if (!(await bookingModel.exists({ slotKey }))) {
    return res.status(409).json({ message: "This slot is free right now. Book it directly." });
  }

  await slotWatchModel.updateOne(
    { customer: req.user.id, slotKey },
    {
      $set: {
        provider: profile.user,
        providerProfile: profile._id,
        serviceCode: service.code,
        area: canonicalArea(req.body.area) || "",
        date: scheduledFor,
        slot,
        expireAt: when,
      },
      $unset: { notifiedAt: "" },
    },
    { upsert: true }
  );
  res.status(201).json({ message: "We will notify you if this slot opens up" });
}

// ================= Read =================

// GET /api/bookings?status=&category=&service=&area=&q=&from=&to=&page=&limit=
// Role ke hisaab se scope: customer -> apni, provider -> apne jobs, admin -> sab
export async function listBookings(req, res) {
  const { page, limit, skip } = pagination(req.query);
  const filter = {};
  if (req.user.role === ROLES.CUSTOMER) filter.customer = req.user.id;
  if (req.user.role === ROLES.PROVIDER) filter.provider = req.user.id;

  const { status, category, service, area, q, from, to } = req.query;
  if (status) filter.status = { $in: String(status).split(",") };
  if (category) filter["service.category"] = category;
  if (service) filter["service.code"] = String(service).toUpperCase();
  if (area) filter.area = canonicalArea(area) || area;
  if (q) filter.trackingNumber = new RegExp(escapeRegex(String(q).trim()), "i");
  if (from || to) {
    filter.scheduledFor = {};
    if (from) filter.scheduledFor.$gte = new Date(from);
    if (to) filter.scheduledFor.$lte = new Date(`${to}T23:59:59+05:00`);
  }

  const sort = req.query.sort === "scheduled" ? { scheduledFor: 1 } : { createdAt: -1 };

  const [bookings, total] = await Promise.all([
    bookingModel
      .find(filter)
      .select("-statusHistory -slotKey")
      .populate(POPULATE.slice(0, 3))
      .sort(sort)
      .skip(skip)
      .limit(limit),
    bookingModel.countDocuments(filter),
  ]);
  res.json({ bookings, total, page, pages: Math.ceil(total / limit) });
}

// GET /api/bookings/:id   (customer/provider sirf apni, admin sab)
export async function getBooking(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ID" });
  const booking = await bookingModel.findById(req.params.id).select("-slotKey").populate(POPULATE);
  if (!booking) return res.status(404).json({ message: "Booking not found" });
  if (!canSee(req.user, booking)) {
    return res.status(403).json({ message: "Forbidden. You do not own this booking." });
  }
  res.json({ booking, allowedNext: allowedNextStatuses(booking, req.user) });
}

// GET /api/bookings/:id/history   (sirf status history)
export async function getBookingHistory(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ID" });
  const booking = await bookingModel
    .findById(req.params.id)
    .select("trackingNumber customer provider status statusHistory")
    .populate("statusHistory.by", "username role");
  if (!booking) return res.status(404).json({ message: "Booking not found" });
  if (!canSee(req.user, booking)) return res.status(403).json({ message: "Forbidden" });
  res.json({ trackingNumber: booking.trackingNumber, status: booking.status, history: booking.statusHistory });
}

// GET /api/bookings/track/:trackingNumber   (PUBLIC, limited info - QR receipt page ke liye)
export async function trackBooking(req, res) {
  const booking = await bookingModel
    .findOne({ trackingNumber: String(req.params.trackingNumber).toUpperCase() })
    .populate("providerProfile", "businessName");
  if (!booking) return res.status(404).json({ message: "Booking not found" });
  // Koi personal info (naam, phone, address, price) nahi
  res.json({
    trackingNumber: booking.trackingNumber,
    service: booking.service.name,
    category: booking.service.category,
    area: booking.area,
    scheduledFor: booking.scheduledFor,
    slot: booking.slot,
    provider: booking.providerProfile?.businessName || "",
    status: booking.status,
    timeline: booking.statusHistory.map((h) => ({ status: h.status, at: h.at })),
  });
}

function allowedNextStatuses(booking, user) {
  if (!canSee(user, booking)) return [];
  return Object.entries(TRANSITIONS[booking.status] || {})
    .filter(([, roles]) => roles.includes(user.role))
    .map(([status]) => status);
}

// ================= Status change =================

// PATCH /api/bookings/:id/status
// body: { status, note?, reason? (cancel par zaroori), quotedPrice? (accept par, service range ke andar) }
export async function updateBookingStatus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ID" });
  const to = String(req.body.status || "").trim();
  if (!Object.values(S).includes(to)) {
    return res.status(400).json({ message: `status must be one of: ${Object.values(S).join(", ")}` });
  }

  const booking = await bookingModel.findById(req.params.id);
  if (!booking) return res.status(404).json({ message: "Booking not found" });

  // Ownership: customer/provider sirf apni booking
  const { role, id: userId } = req.user;
  if (role === ROLES.CUSTOMER && String(booking.customer) !== userId) {
    return res.status(403).json({ message: "Forbidden. Not your booking." });
  }
  if (role === ROLES.PROVIDER && String(booking.provider) !== userId) {
    return res.status(403).json({ message: "Forbidden. This job is not assigned to you." });
  }

  const from = booking.status;
  const allowedRoles = TRANSITIONS[from]?.[to];
  if (!allowedRoles) {
    return res.status(409).json({ message: `Cannot change status from "${from}" to "${to}"` });
  }
  if (!allowedRoles.includes(role)) {
    return res.status(403).json({ message: `A ${role} cannot move a booking from "${from}" to "${to}"` });
  }

  const set = { status: to };
  const unset = {};
  let note = String(req.body.note || "").trim();

  if (to === S.ACCEPTED && req.body.quotedPrice !== undefined) {
    const price = Number(req.body.quotedPrice);
    const { minPrice, maxPrice } = booking.service;
    if (!Number.isFinite(price) || price < minPrice || price > maxPrice) {
      return res.status(400).json({ message: `quotedPrice must be between ${minPrice} and ${maxPrice} PKR` });
    }
    set.quotedPrice = price;
  }
  if (to === S.ACCEPTED) {
    set.priceConfirmed = true;
    note ||= `Quote confirmed: PKR ${set.quotedPrice ?? booking.quotedPrice}`;
  }

  if (to === S.CANCELLED) {
    const reason = String(req.body.reason || "").trim();
    if (reason.length < 3) return res.status(400).json({ message: "A cancellation reason is required" });
    set.cancelledBy = role;
    set.cancelReason = reason;
    unset.slotKey = ""; // slot dobara free
    // Policy: slot se 2 ghante se kam pehle customer cancel kare to late (home services par PKR 200 fee)
    const hoursLeft = (booking.scheduledFor - Date.now()) / 36e5;
    const late = role === ROLES.CUSTOMER && booking.slot && hoursLeft < 2;
    const fee = late && booking.service.category === "Home Services" ? " (late cancellation, PKR 200 fee)" : late ? " (late cancellation)" : "";
    note = `${reason}${fee}`;
  }

  if (to === S.COMPLETED) set.completedAt = new Date();

  const entry = { status: to, at: new Date(), by: userId, byRole: role, note };

  // Atomic: sirf tab update ho jab status abhi bhi "from" ho (do log ek saath badlein to ek fail)
  const updated = await bookingModel
    .findOneAndUpdate(
      { _id: booking._id, status: from },
      { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}), $push: { statusHistory: entry } },
      { returnDocument: "after" }
    )
    .select("-slotKey")
    .populate(POPULATE);

  if (!updated) {
    return res.status(409).json({ message: "Booking was just updated by someone else. Refresh and try again." });
  }

  // TODO (wallet task): paid booking cancel ho to refund
  appEvents.emit(EVENTS.BOOKING_STATUS_CHANGED, { booking: updated, from, to, by: req.user });
  res.json({ message: `Booking ${to}`, booking: updated, allowedNext: allowedNextStatuses(updated, req.user) });
}
