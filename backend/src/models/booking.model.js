import mongoose from "mongoose";
import { BOOKING_STATUS, SERVICE_CODES, SERVICE_CATEGORIES } from "../config/catalog.js";
import { ALL_ROLES } from "../config/roles.js";

const STATUSES = Object.values(BOOKING_STATUS);
export const ACTIVE_STATUSES = [
  BOOKING_STATUS.REQUESTED,
  BOOKING_STATUS.ACCEPTED,
  BOOKING_STATUS.ON_THE_WAY,
  BOOKING_STATUS.IN_PROGRESS,
];

// Status history ki ek entry. Ek baar likhi gayi to kabhi edit/delete nahi hogi.
const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    at: { type: Date, default: Date.now, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: "user" }, // import wali entries mein khali
    byRole: { type: String, enum: [...ALL_ROLES, "system"], required: true },
    note: { type: String, default: "" },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    trackingNumber: { type: String, required: true, unique: true }, // SH-2026-0001
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, index: true },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, index: true },
    providerProfile: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderProfile", required: true },

    // Service ki copy (snapshot): baad mein catalogue badle to purani booking na badle
    service: {
      code: { type: String, enum: SERVICE_CODES, required: true },
      name: { type: String, required: true },
      category: { type: String, enum: SERVICE_CATEGORIES, required: true },
      minPrice: Number,
      maxPrice: Number,
    },

    area: { type: String, required: true, trim: true },
    address: { type: String, trim: true, default: "" },
    scheduledFor: { type: Date, required: true }, // din (date)
    slot: { type: String, default: "" }, // "11:00"
    notes: { type: String, trim: true, maxlength: 500, default: "" },
    channel: { type: String, enum: ["App", "Web", "AI Assistant"], default: "App" },

    // Price: customer ko range dikhti hai, provider accept karte waqt final quote deta hai
    quotedPrice: { type: Number, min: 0, required: true },
    priceConfirmed: { type: Boolean, default: false },

    status: { type: String, enum: STATUSES, default: BOOKING_STATUS.REQUESTED, index: true },
    statusHistory: { type: [historySchema], default: [] },
    cancelledBy: { type: String, enum: [...ALL_ROLES, "system", ""], default: "" },
    cancelReason: { type: String, default: "" },
    completedAt: Date,

    // Wallet payment task ke liye
    paymentStatus: { type: String, enum: ["unpaid", "paid", "refunded"], default: "unpaid", index: true },

    // Slot lock: ek provider ka ek slot par ek hi active booking. Cancel par $unset ho jata hai.
    // Unique + sparse index atomic guarantee deta hai (do customers ek saath book karein to ek fail hoga).
    slotKey: { type: String, unique: true, sparse: true },

    legacyId: { type: String, unique: true, sparse: true }, // data pack booking_id (B000001)
  },
  { timestamps: true }
);

bookingSchema.index({ createdAt: -1 });
bookingSchema.index({ status: 1, "service.category": 1, area: 1 }); // admin dashboard filters

// ---------- Status history immutability (database level guard) ----------

// doc.save(): purani entries bilkul waisi hi rehni chahiye, sirf aakhir mein naya add ho sakta hai
bookingSchema.post("init", function () {
  if (!this.isSelected("statusHistory") || !this.statusHistory) return; // list queries history select nahi karti
  this.$locals.originalHistory = JSON.stringify(this.statusHistory.toObject());
  this.$locals.originalHistoryLength = this.statusHistory.length;
});

bookingSchema.pre("save", function () {
  if (this.isNew || !this.isModified("statusHistory")) return;
  if (this.$locals.originalHistory === undefined) {
    throw Object.assign(new Error("Load statusHistory before appending to it"), { status: 400 });
  }
  const len = this.$locals.originalHistoryLength ?? 0;
  const before = JSON.stringify(this.statusHistory.slice(0, len).map((h) => h.toObject()));
  if (this.statusHistory.length < len || before !== this.$locals.originalHistory) {
    throw Object.assign(new Error("Status history is append-only and cannot be edited"), { status: 400 });
  }
});

// Query updates: statusHistory par sirf $push allowed hai ($set / $pull / $unset / $pop mana)
function guardHistoryUpdate() {
  const update = this.getUpdate() || {};
  const touches = (obj) =>
    obj && Object.keys(obj).some((k) => k === "statusHistory" || k.startsWith("statusHistory."));
  const forbidden = ["$set", "$unset", "$pull", "$pullAll", "$pop", "$rename", "$addToSet"];
  if (forbidden.some((op) => touches(update[op])) || touches(update)) {
    throw Object.assign(new Error("Status history is append-only and cannot be edited"), { status: 400 });
  }
}
bookingSchema.pre(["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "findOneAndReplace"], guardHistoryUpdate);

const bookingModel = mongoose.models.Booking || mongoose.model("Booking", bookingSchema);
export default bookingModel;
