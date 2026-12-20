import mongoose from "mongoose";
import availabilityModel from "../models/availability.model.js";
import providerProfileModel from "../models/providerProfile.model.js";
import bookingModel from "../models/booking.model.js";
import { DEFAULT_SLOTS, PROVIDER_STATUS } from "../config/catalog.js";
import { bookableProviderUsers } from "../services/providerFilter.js";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SLOT_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const todayPk = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10);
const addDays = (d, n) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 864e5).toISOString().slice(0, 10);

const isFuture = (date, slot) => new Date(`${date}T${slot}:00+05:00`).getTime() > Date.now();
const weekday = (d) => new Date(`${d}T00:00:00Z`).getUTCDay();

// Provider ka calendar har hafte repeat hota hai:
//  1. us date ki apni entry ho to wahi (khali = chhutti)
//  2. warna pichle usi weekday ki sab se nayi entry (pichla Monday -> is Monday)
//  3. provider ne kabhi calendar banaya hi nahi -> standard hours
// Is tarah ek hafta set karne (ya data pack ka purana hafta) se calendar aage khatam nahi hota.
// Returns: (profileId, date) => slots[]
export async function slotResolver(profileIds, maxDate) {
  const ids = profileIds.map((id) => new mongoose.Types.ObjectId(String(id)));
  const [withCalendar, rows] = await Promise.all([
    availabilityModel.distinct("providerProfile", { providerProfile: { $in: ids } }),
    availabilityModel
      .find({ providerProfile: { $in: ids }, date: { $lte: maxDate } })
      .select("providerProfile date slots")
      .sort({ date: -1 })
      .lean(),
  ]);
  const hasCal = new Set(withCalendar.map(String));
  const byProfile = new Map(); // profileId -> { byDate: Map, byWeekday: [rows desc] x7 }
  for (const r of rows) {
    const key = String(r.providerProfile);
    if (!byProfile.has(key)) byProfile.set(key, { byDate: new Map(), byWeekday: Array.from({ length: 7 }, () => []) });
    const e = byProfile.get(key);
    e.byDate.set(r.date, r.slots);
    e.byWeekday[weekday(r.date)].push(r);
  }
  return (profileId, date) => {
    const key = String(profileId);
    if (!hasCal.has(key)) return [...DEFAULT_SLOTS];
    const e = byProfile.get(key);
    if (!e) return [];
    if (e.byDate.has(date)) return [...e.byDate.get(date)].sort();
    const prev = e.byWeekday[weekday(date)].find((r) => r.date < date);
    return prev ? [...prev.slots].sort() : [];
  };
}

// Ek provider ke ek din ke woh slots jo abhi sach mein book ho sakte hain:
// calendar (ya standard hours) - already booked - guzar chuke
export async function freeSlotsOn(providerProfileId, providerUserId, date) {
  const [resolve, booked] = await Promise.all([
    slotResolver([providerProfileId], date),
    bookingModel
      .find({ provider: providerUserId, slotKey: { $gte: `${providerUserId}|${date}|`, $lte: `${providerUserId}|${date}|~` } })
      .select("slot")
      .lean(),
  ]);
  const taken = new Set(booked.map((b) => b.slot));
  return resolve(providerProfileId, date).filter((s) => !taken.has(s) && isFuture(date, s));
}

// Booking banate waqt: slot provider ke (weekly repeat wale) calendar mein hona chahiye.
// Fail par `available` mein sirf khaali slots (booked wale nahi).
export async function checkSlotAvailable(providerProfileId, date, slot, providerUserId) {
  const resolve = await slotResolver([providerProfileId], date);
  const slots = resolve(providerProfileId, date);
  if (slots.includes(slot)) return { ok: true };
  const available = providerUserId ? await freeSlotsOn(providerProfileId, providerUserId, date) : slots;
  return { ok: false, message: `Provider is not available on ${date} at ${slot}`, available };
}

// Doosre verified providers jo yehi service isi area mein dete hain aur isi date+slot par free hain.
// Rating ke hisaab se best pehle.
// Pehle isi area wale; kam hon to baqi jagah doosre areas ke providers (sameArea: false) se bharo.
export async function findAlternativeProviders({ excludeProfileId, serviceCode, area, date, slot, limit = 3 }) {
  const base = { _id: { $ne: excludeProfileId }, status: PROVIDER_STATUS.VERIFIED, user: await bookableProviderUsers(), services: serviceCode };
  const inArea = { $or: [{ areas: { $size: 0 } }, { areas: { $regex: `^${area.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } }] };
  const query = (filter) =>
    providerProfileModel
      .find(filter)
      .sort({ ratingAvg: -1, ratingCount: -1 })
      .limit(30)
      .populate("user", "username avatar isActive")
      .select("user businessName ratingAvg ratingCount experienceYears areas")
      .lean();
  const [near, far] = await Promise.all([query({ ...base, ...inArea }), query({ ...base, $nor: [inArea] })]);
  const candidates = [...near.map((c) => ({ ...c, sameArea: true })), ...far.map((c) => ({ ...c, sameArea: false }))];
  const active = candidates.filter((c) => c.user?.isActive);
  if (!active.length) return [];

  const ids = active.map((c) => c._id);
  const [resolve, booked] = await Promise.all([
    slotResolver(ids, date),
    bookingModel
      .find({ slotKey: { $in: active.map((c) => `${c.user._id}|${date}|${slot}`) } })
      .select("slotKey")
      .lean(),
  ]);
  const bookedKeys = new Set(booked.map((b) => b.slotKey));

  return active
    .filter((c) => {
      if (bookedKeys.has(`${c.user._id}|${date}|${slot}`)) return false;
      return resolve(c._id, date).includes(slot);
    })
    .slice(0, limit)
    .map((c) => ({
      _id: c._id,
      businessName: c.businessName,
      username: c.user.username,
      avatar: c.user.avatar,
      ratingAvg: c.ratingAvg,
      ratingCount: c.ratingCount,
      experienceYears: c.experienceYears,
      areas: c.areas,
      sameArea: c.sameArea,
    }));
}

// GET /api/providers/:id/availability?from=2026-12-06&days=7   (public)
// Har din ke slots + kaun sa already booked hai
export async function getAvailability(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ID" });
  const profile = await providerProfileModel.findOne({ _id: req.params.id, status: PROVIDER_STATUS.VERIFIED }).select("user businessName");
  if (!profile) return res.status(404).json({ message: "Provider not found" });

  const from = DATE_RE.test(req.query.from || "") ? req.query.from : todayPk();
  const days_ = Math.min(31, Math.max(1, Number(req.query.days) || 7));
  const to = addDays(from, days_ - 1);

  // Wahi resolver jo booking check karta hai, taake UI aur backend kabhi alag na hon
  const [hasCalendar, resolve, booked] = await Promise.all([
    availabilityModel.exists({ providerProfile: profile._id }),
    slotResolver([profile._id], to),
    bookingModel
      .find({ provider: profile.user, slotKey: { $gte: `${profile.user}|${from}`, $lte: `${profile.user}|${to}|~` } })
      .select("slotKey")
      .lean(),
  ]);
  const bookedSet = new Set(booked.map((b) => b.slotKey.split("|").slice(1).join("|"))); // "date|slot"

  // Har din: apni entry / pichle hafte ka same din / standard hours. Booked flag har soorat mein.
  const days = Array.from({ length: days_ }, (_, i) => {
    const date = addDays(from, i);
    return { date, slots: resolve(profile._id, date).map((slot) => ({ slot, booked: bookedSet.has(`${date}|${slot}`) })) };
  });

  res.json({
    provider: { _id: profile._id, businessName: profile.businessName },
    from,
    to,
    hasCalendar: Boolean(hasCalendar),
    days,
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
