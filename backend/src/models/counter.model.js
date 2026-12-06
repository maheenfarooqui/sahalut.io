import mongoose from "mongoose";

// Atomic sequence counter. Tracking number SH-2026-0001 isi se banta hai.
// $inc atomic hai, isliye do bookings ek saath banein tab bhi number duplicate nahi hoga.
const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true }, // jaise "booking-2026"
    seq: { type: Number, default: 0 },
  },
  { versionKey: false }
);

const Counter = mongoose.models.Counter || mongoose.model("Counter", counterSchema);

export async function nextSequence(name) {
  const doc = await Counter.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );
  return doc.seq;
}

export function formatTrackingNumber(year, seq) {
  return `SH-${year}-${String(seq).padStart(4, "0")}`;
}

export async function nextTrackingNumber(date = new Date()) {
  const year = date.getFullYear();
  return formatTrackingNumber(year, await nextSequence(`booking-${year}`));
}

export default Counter;
