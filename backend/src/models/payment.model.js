import mongoose from "mongoose";
import { SERVICE_CATEGORIES } from "../config/catalog.js";

export const PAYMENT_METHODS = ["Sahulat Wallet", "JazzCash", "Easypaisa", "Raast", "Card", "Cash on Service"];

const paymentSchema = new mongoose.Schema(
  {
    receiptNumber: { type: String, required: true, unique: true }, // RC-2026-0001
    // Ek booking ki ek hi payment (unique) -> double charge database level par bhi impossible
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true, unique: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, index: true },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    status: { type: String, enum: ["succeeded", "refunded"], default: "succeeded", index: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
    paidAt: { type: Date, default: Date.now, index: true },
    refundedAt: Date,
    walletTransaction: { type: mongoose.Schema.Types.ObjectId, ref: "WalletTransaction" },

    // Booking ki copy: receipt aur dashboard (revenue by category/area) ke liye join nahi chahiye
    snapshot: {
      trackingNumber: String,
      serviceCode: String,
      serviceName: String,
      category: { type: String, enum: SERVICE_CATEGORIES },
      area: String,
    },

    isFlaggedFraud: { type: Boolean, default: false }, // data pack label
    legacyId: { type: String, unique: true, sparse: true }, // data pack payment_id
  },
  { timestamps: true }
);
paymentSchema.index({ status: 1, "snapshot.category": 1, "snapshot.area": 1 });

const paymentModel = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
export default paymentModel;
