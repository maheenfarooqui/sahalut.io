import mongoose from "mongoose";

// Simulated Sahulat Wallet. Har user ka ek wallet; balance kabhi negative nahi.
const walletSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, unique: true },
    balance: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: "PKR" },
  },
  { timestamps: true }
);

// Ledger: har paise ki movement ka record (balance kahan se aaya/gaya). Sirf insert, edit nahi.
const walletTransactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, index: true },
    type: { type: String, enum: ["topup", "payment", "refund"], required: true },
    direction: { type: String, enum: ["credit", "debit"], required: true },
    amount: { type: Number, required: true, min: 1 },
    balanceAfter: { type: Number, required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: "Payment" },
    // Same key dobara aaye to dobara charge/credit na ho
    idempotencyKey: { type: String, unique: true, sparse: true },
    description: { type: String, default: "" },
  },
  { timestamps: true }
);
walletTransactionSchema.index({ user: 1, createdAt: -1 });

export const Wallet = mongoose.models.Wallet || mongoose.model("Wallet", walletSchema);
export const WalletTransaction =
  mongoose.models.WalletTransaction || mongoose.model("WalletTransaction", walletTransactionSchema);
