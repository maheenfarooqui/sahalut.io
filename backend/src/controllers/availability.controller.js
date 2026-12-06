import mongoose from "mongoose";
import availabilityModel from "../models/availability.model.js";
import providerProfileModel from "../models/providerProfile.model.js";
import bookingModel from "../models/booking.model.js";
import { PROVIDER_STATUS } from "../config/catalog.js";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SLOT_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const todayPk = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10);
const addDays = (d, n) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 864e5).toISOString().slice(0, 10);

// Booking banate waqt: agar provider ne calendar set kiya hai to slot usi mein hona chahiye
export async function checkSlotAvailable(providerProfileId, date, slot) {
  const hasCalendar = await availabilityModel.exists({ providerProfile: providerProfileId });
  if (!hasCalendar) return { ok: true }; // calendar nahi banaya: koi bhi slot (sirf conflict check)
  const day = await availabilityModel.findOne({ providerProfile: providerProfileId, date });
  if (!day || !day.slots.includes(slot)) {
    return { ok: false, message: `Provider is not available on ${date} at ${slot}`, available: day?.slots || [] };
  }
  return { ok: true };
}

// GET /api/providers/:id/availability?from=2026-12-06&days=7   (public)
// Har din ke slots + kaun sa already booked hai
export async function getAvailability(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ID" });
  const profile = await providerProfileModel.findOne({ _id: req.params.id, status: PROVIDER_STATUS.VERIFIED }).select("user businessName");
  if (!profile) return res.status(404).json({ message: "Provider not found" });

  const from = DATE_RE.test(req.query.from || "") ? req.query.from : todayPk();
  const days = Math.min(31, Math.max(1, Number(req.query.days) || 7));
  const to = addDays(from, days - 1);

  const [calendar, booked] = await Promise.all([
    availabilityModel.find({ providerProfile: profile._id, date: { $gte: from, $lte: to } }).sort({ date: 1 }).lean(),
    bookingModel
      .find({ provider: profile.user, slotKey: { $regex: `^${profile.user}\\|` } })
      .select("slotKey")
      .lean(),
  ]);
  const bookedSet = new Set(booked.map((b) => b.slotKey.split("|").slice(1).join("|"))); // "date|slot"

  res.json({
    provider: { _id: profile._id, businessName: profile.businessName },
    from,
    to,
    hasCalendar: calendar.length > 0,
    days: calendar.map((d) => ({
      date: d.date,
      slots: d.slots.sort().map((slot) => ({ slot, booked: bookedSet.has(`${d.date}|${slot}`) })),
    })),
  });
}

// PUT /api/providers/me/availability   body: { date: "2026-12-08", slots: ["09:00","11:00"] }  (khali slots = us din chhutti)
export async function setMyAvailability(req, res) {
  const { date } = req.body;
  const slots = [...new Set(Array.isArray(req.body.slots) ? req.body.slots.map(String) : [])];
  if (!DATE_RE.test(date || "")) return res.status(400).json({ message: "date must be YYYY-MM-DD" });
  if (date < todayPk()) return res.status(400).json({ message: "Cannot set availability for a past date" });
  const bad = slots.filter((s) => !SLOT_RE.test(s));
  if (bad.length) return res.status(400).json({ message: `Invalid slots: ${bad.join(", ")} (use HH:MM)` });

  const profile = await providerProfileModel.findOne({ user: req.user.id }).select("_id");
  if (!profile) return res.status(404).json({ message: "Apply as a provider first" });

  const day = await availabilityModel.findOneAndUpdate(
    { providerProfile: profile._id, date },
    { $set: { slots: slots.sort() } },
    { upsert: true, returnDocument: "after", runValidators: true }
  );
  res.json({ message: "Availability saved", availability: day });
}
