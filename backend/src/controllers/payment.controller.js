import mongoose from "mongoose";
import QRCode from "qrcode";
import paymentModel, { PAYMENT_METHODS } from "../models/payment.model.js";
import bookingModel from "../models/booking.model.js";
import { payBooking, PaymentError } from "../services/wallet.service.js";
import { readIdempotencyKey } from "./wallet.controller.js";
import { env } from "../config/env.js";
import { ROLES } from "../config/roles.js";

const castIds = (f) =>
  Object.fromEntries(
    ["customer", "provider"].filter((k) => f[k]).map((k) => [k, new mongoose.Types.ObjectId(String(f[k]))])
  );

const trackUrl = (tn) => new URL(`/track/${tn}`, env.clientUrl).toString();

// POST /api/payments/bookings/:id/pay   header: Idempotency-Key: <uuid>
// Same key ke saath retry -> wahi payment (200, replayed: true). Kabhi double charge nahi.
export async function payForBooking(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ID" });
  const key = readIdempotencyKey(req);
  if (!key) {
    return res.status(400).json({ message: "Idempotency-Key header is required (8-100 chars, e.g. a UUID)" });
  }

  try {
    const { payment, walletBalance, replayed } = await payBooking(req.user, req.params.id, key);
    res.status(replayed ? 200 : 201).json({
      message: replayed ? "Payment already processed (replayed, not charged again)" : "Payment successful",
      replayed,
      payment,
      walletBalance,
      receiptUrl: `/api/payments/bookings/${req.params.id}/receipt`,
    });
  } catch (err) {
    if (err instanceof PaymentError) {
      return res.status(err.status).json({ message: err.message, ...(err.payment ? { payment: err.payment } : {}) });
    }
    throw err;
  }
}

// GET /api/payments/bookings/:id/receipt   (customer/provider of booking, ya admin)
export async function getReceipt(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ID" });
  const booking = await bookingModel
    .findById(req.params.id)
    .select("-statusHistory -slotKey")
    .populate("customer", "username fullName email phone")
    .populate("providerProfile", "businessName");
  if (!booking) return res.status(404).json({ message: "Booking not found" });

  const isOwner = [String(booking.customer?._id), String(booking.provider)].includes(req.user.id);
  if (!isOwner && req.user.role !== ROLES.ADMIN) return res.status(403).json({ message: "Forbidden" });

  const payment = await paymentModel.findOne({ booking: booking._id });
  if (!payment) return res.status(404).json({ message: "No payment for this booking yet" });

  const url = trackUrl(booking.trackingNumber);
  res.json({
    receipt: {
      receiptNumber: payment.receiptNumber,
      status: payment.status, // succeeded | refunded
      paidAt: payment.paidAt,
      refundedAt: payment.refundedAt,
      method: payment.method,
      amount: payment.amount,
      currency: "PKR",
      booking: {
        id: booking._id,
        trackingNumber: booking.trackingNumber,
        service: booking.service.name,
        category: booking.service.category,
        area: booking.area,
        scheduledFor: booking.scheduledFor,
        slot: booking.slot,
        status: booking.status,
      },
      customer: { name: booking.customer?.fullName || booking.customer?.username, email: booking.customer?.email },
      provider: booking.providerProfile?.businessName,
      // QR scan karne par public tracking page (limited info) khulta hai
      trackingUrl: url,
      qrCode: await QRCode.toDataURL(url, { margin: 1, width: 220 }),
    },
  });
}

// GET /api/payments?status=&method=&flagged=true&page=   customer -> apni, provider -> apni earnings, admin -> sab
export async function listPayments(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const filter = {};
  if (req.user.role === ROLES.CUSTOMER) filter.customer = req.user.id;
  if (req.user.role === ROLES.PROVIDER) filter.provider = req.user.id;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.method && PAYMENT_METHODS.includes(req.query.method)) filter.method = req.query.method;
  if (req.query.flagged === "true" && req.user.role === ROLES.ADMIN) filter.isFlaggedFraud = true;

  const [payments, total, sum] = await Promise.all([
    paymentModel.find(filter).sort({ paidAt: -1 }).skip((page - 1) * limit).limit(limit),
    paymentModel.countDocuments(filter),
    paymentModel.aggregate([
      // aggregate mein Mongoose string ko ObjectId nahi banata, isliye khud cast
      { $match: { ...filter, ...castIds(filter), status: "succeeded" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
  ]);
  res.json({ payments, total, totalAmount: sum[0]?.total || 0, page, pages: Math.ceil(total / limit) });
}
