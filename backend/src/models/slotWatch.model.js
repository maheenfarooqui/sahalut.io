import mongoose from "mongoose";

// Waitlist: customer ne booked slot par "khulne par batana" dabaya.
// Booking cancel ho kar slotKey free ho to in sab ko notification jati hai.
const slotWatchSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    providerProfile: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderProfile", required: true },
    serviceCode: { type: String, required: true },
    area: { type: String, default: "" },
    date: { type: String, required: true }, // YYYY-MM-DD (Karachi)
    slot: { type: String, required: true }, // HH:MM
    slotKey: { type: String, required: true, index: true }, // booking.slotKey jaisa: providerUser|date|slot
    notifiedAt: Date,
    // Slot ka waqt guzar jaye to Mongo khud mita de
    expireAt: { type: Date, required: true },
  },
  { timestamps: true }
);

slotWatchSchema.index({ customer: 1, slotKey: 1 }, { unique: true });
slotWatchSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

const slotWatchModel = mongoose.models.SlotWatch || mongoose.model("SlotWatch", slotWatchSchema);
export default slotWatchModel;
