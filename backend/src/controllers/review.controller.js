import mongoose from "mongoose";
import reviewModel from "../models/review.model.js";
import bookingModel from "../models/booking.model.js";
import providerProfileModel from "../models/providerProfile.model.js";
import { BOOKING_STATUS as S, PROVIDER_STATUS } from "../config/catalog.js";
import { recomputeRating } from "../services/rating.service.js";
import { notify } from "../services/notification.service.js";

// POST /api/bookings/:id/review   (customer, sirf apni Completed booking, ek dafa)  body: { rating, comment }
export async function createReview(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ID" });
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ message: "rating must be a whole number from 1 to 5" });
  }
  const booking = await bookingModel.findById(req.params.id).select("customer provider providerProfile status trackingNumber");
  if (!booking) return res.status(404).json({ message: "Booking not found" });
  if (String(booking.customer) !== req.user.id) return res.status(403).json({ message: "Forbidden. Not your booking." });
  if (booking.status !== S.COMPLETED) return res.status(409).json({ message: "You can review only completed bookings" });

  try {
    const review = await reviewModel.create({
      booking: booking._id,
      customer: req.user.id,
      provider: booking.provider,
      providerProfile: booking.providerProfile,
      rating,
      comment: String(req.body.comment || "").trim().slice(0, 500),
    });
    const rating_ = await recomputeRating(booking.providerProfile);
    await notify(String(booking.provider), {
      type: "review",
      title: `New ${rating}-star review`,
      message: `A customer rated ${booking.trackingNumber} ${rating}/5. Your average is now ${rating_.ratingAvg} (${rating_.ratingCount} reviews).`,
      data: { bookingId: booking._id, trackingNumber: booking.trackingNumber },
    });
    res.status(201).json({ message: "Thanks for your review", review, provider: rating_ });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: "You already reviewed this booking" });
    throw err;
  }
}

// GET /api/providers/:id/reviews?page=   (public; sirf verified provider)
export async function listProviderReviews(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ID" });
  const profile = await providerProfileModel
    .findOne({ _id: req.params.id, status: PROVIDER_STATUS.VERIFIED })
    .select("businessName ratingAvg ratingCount");
  if (!profile) return res.status(404).json({ message: "Provider not found" });

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  const [reviews, distribution] = await Promise.all([
    reviewModel
      .find({ providerProfile: profile._id })
      .select("rating comment createdAt customer")
      .populate("customer", "username") // sirf username, email/phone nahi
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    reviewModel.aggregate([
      { $match: { providerProfile: profile._id } },
      { $group: { _id: "$rating", count: { $sum: 1 } } },
    ]),
  ]);
  res.json({
    provider: profile,
    distribution: Object.fromEntries([5, 4, 3, 2, 1].map((r) => [r, distribution.find((d) => d._id === r)?.count || 0])),
    reviews,
    page,
    pages: Math.ceil(profile.ratingCount / limit),
  });
}
