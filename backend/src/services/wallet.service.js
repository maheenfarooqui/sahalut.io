import mongoose from "mongoose";
import { Wallet, WalletTransaction } from "../models/wallet.model.js";
import paymentModel from "../models/payment.model.js";
import bookingModel from "../models/booking.model.js";
import { nextSequence } from "../models/counter.model.js";
import { BOOKING_STATUS as S } from "../config/catalog.js";
import { appEvents, EVENTS } from "./events.js";

const MAX_TOPUP = 100000;

export class PaymentError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    Object.assign(this, extra);
  }
}

export async function getOrCreateWallet(userId) {
  return Wallet.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId, balance: 0 } },
    { upsert: true, returnDocument: "after" }
  );
}

async function nextReceiptNumber() {
  const year = new Date().getFullYear();
  return `RC-${year}-${String(await nextSequence(`receipt-${year}`)).padStart(4, "0")}`;
}

// ---------------- Top-up (simulated) ----------------
export async function topUp(userId, amount, idempotencyKey) {
  amount = Number(amount);
  if (!Number.isInteger(amount) || amount < 1 || amount > MAX_TOPUP) {
    throw new PaymentError(400, `amount must be a whole number between 1 and ${MAX_TOPUP} PKR`);
  }

  // Same key pehle use ho chuki: wahi result wapas (dobara credit nahi)
  const previous = await WalletTransaction.findOne({ idempotencyKey: `topup:${userId}:${idempotencyKey}` });
  if (previous) return { transaction: previous, replayed: true };

  await getOrCreateWallet(userId);
  const session = await mongoose.startSession();
  try {
    let transaction;
    await session.withTransaction(async () => {
      const wallet = await Wallet.findOneAndUpdate(
        { user: userId },
        { $inc: { balance: amount } },
        { session, returnDocument: "after" }
      );
      [transaction] = await WalletTransaction.create(
        [{
          user: userId,
          type: "topup",
          direction: "credit",
          amount,
          balanceAfter: wallet.balance,
          idempotencyKey: `topup:${userId}:${idempotencyKey}`,
          description: "Wallet top-up (simulated)",
        }],
        { session }
      );
    });
    return { transaction, replayed: false };
  } catch (err) {
    if (err.code === 11000) {
      const tx = await WalletTransaction.findOne({ idempotencyKey: `topup:${userId}:${idempotencyKey}` });
      if (tx) return { transaction: tx, replayed: true };
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

// ---------------- Pay a booking from wallet (idempotent) ----------------
// Teen layer ki hifazat double charge ke khilaf:
//  1) Idempotency-Key: same key dobara aaye to pehli payment hi wapas milti hai
//  2) Booking par atomic shart paymentStatus: "unpaid" (doosri key se bhi dobara pay nahi)
//  3) Payment.booking aur idempotencyKey par unique index (DB level guarantee)
// Sab kuch ek MongoDB transaction mein: ya poora hoga ya kuch nahi (aadha paisa nahi katega).
export async function payBooking(user, bookingId, idempotencyKey) {
  const replay = async () => {
    const existing = await paymentModel.findOne({ idempotencyKey });
    if (!existing) return null;
    if (String(existing.booking) !== String(bookingId) || String(existing.customer) !== user.id) {
      throw new PaymentError(422, "This Idempotency-Key was already used for a different payment");
    }
    const wallet = await getOrCreateWallet(user.id);
    return { payment: existing, walletBalance: wallet.balance, replayed: true };
  };

  const previous = await replay();
  if (previous) return previous;

  const booking = await bookingModel.findById(bookingId).select("-statusHistory");
  if (!booking) throw new PaymentError(404, "Booking not found");
  if (String(booking.customer) !== user.id) throw new PaymentError(403, "Forbidden. Not your booking.");
  if (booking.paymentStatus !== "unpaid") {
    const paid = await paymentModel.findOne({ booking: booking._id }).select("receiptNumber amount status");
    throw new PaymentError(409, `Booking is already ${booking.paymentStatus}`, { payment: paid });
  }
  if (booking.status === S.CANCELLED) throw new PaymentError(409, "Cannot pay for a cancelled booking");
  if (!booking.priceConfirmed || booking.status === S.REQUESTED) {
    throw new PaymentError(409, "Wait until the provider accepts and confirms the price");
  }

  const amount = booking.quotedPrice;
  await getOrCreateWallet(user.id);
  const receiptNumber = await nextReceiptNumber();
  const session = await mongoose.startSession();

  try {
    let payment, wallet;
    await session.withTransaction(async () => {
      // Balance kaafi ho tabhi katega (atomic shart)
      wallet = await Wallet.findOneAndUpdate(
        { user: user.id, balance: { $gte: amount } },
        { $inc: { balance: -amount } },
        { session, returnDocument: "after" }
      );
      if (!wallet) {
        const current = await Wallet.findOne({ user: user.id }).session(session);
        throw new PaymentError(402, `Insufficient wallet balance. Need PKR ${amount}, have PKR ${current?.balance ?? 0}`);
      }

      const updated = await bookingModel.findOneAndUpdate(
        { _id: booking._id, paymentStatus: "unpaid", status: { $ne: S.CANCELLED } },
        { $set: { paymentStatus: "paid" } },
        { session }
      );
      if (!updated) throw new PaymentError(409, "Booking is already paid");

      const paymentId = new mongoose.Types.ObjectId();
      const [tx] = await WalletTransaction.create(
        [{
          user: user.id,
          type: "payment",
          direction: "debit",
          amount,
          balanceAfter: wallet.balance,
          booking: booking._id,
          payment: paymentId,
          idempotencyKey: `pay:${idempotencyKey}`,
          description: `Payment for ${booking.trackingNumber}`,
        }],
        { session }
      );
      [payment] = await paymentModel.create(
        [{
          _id: paymentId,
          receiptNumber,
          booking: booking._id,
          customer: user.id,
          provider: booking.provider,
          amount,
          method: "Sahulat Wallet",
          idempotencyKey,
          walletTransaction: tx._id,
          snapshot: {
            trackingNumber: booking.trackingNumber,
            serviceCode: booking.service.code,
            serviceName: booking.service.name,
            category: booking.service.category,
            area: booking.area,
          },
        }],
        { session }
      );
    });

    appEvents.emit(EVENTS.PAYMENT_SUCCEEDED, { payment, booking });
    return { payment, walletBalance: wallet.balance, replayed: false };
  } catch (err) {
    // Parallel retry (same key) jeet nahi saka: jo payment bani woh wapas do
    if (err.code === 11000 || err.status === 409) {
      const again = await replay();
      if (again) return again;
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

// ---------------- Refund (booking cancel hone par) ----------------
// Idempotent: Payment status "succeeded" -> "refunded" atomic hai, dobara chale to kuch nahi hota.
export async function refundBooking(bookingId) {
  const session = await mongoose.startSession();
  try {
    let payment, booking;
    await session.withTransaction(async () => {
      payment = await paymentModel.findOneAndUpdate(
        { booking: bookingId, status: "succeeded", method: "Sahulat Wallet" },
        { $set: { status: "refunded", refundedAt: new Date() } },
        { session, returnDocument: "after" }
      );
      if (!payment) return; // pehle hi refund ho chuka ya wallet payment nahi

      const wallet = await Wallet.findOneAndUpdate(
        { user: payment.customer },
        { $inc: { balance: payment.amount }, $setOnInsert: { user: payment.customer } },
        { session, upsert: true, returnDocument: "after" }
      );
      await WalletTransaction.create(
        [{
          user: payment.customer,
          type: "refund",
          direction: "credit",
          amount: payment.amount,
          balanceAfter: wallet.balance,
          booking: bookingId,
          payment: payment._id,
          idempotencyKey: `refund:${payment._id}`,
          description: `Refund for cancelled ${payment.snapshot?.trackingNumber}`,
        }],
        { session }
      );
      booking = await bookingModel.findOneAndUpdate(
        { _id: bookingId },
        { $set: { paymentStatus: "refunded" } },
        { session, returnDocument: "after" }
      );
    });
    if (payment && booking) appEvents.emit(EVENTS.PAYMENT_REFUNDED, { payment, booking });
    return payment;
  } finally {
    await session.endSession();
  }
}
