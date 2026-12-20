import express from "express";
import {
  createBooking,
  joinSlotWaitlist,
  listBookings,
  getBooking,
  getBookingHistory,
  trackBooking,
  updateBookingStatus,
} from "../controllers/booking.controller.js";
import { verifyToken, customerOnly } from "../middlewares/auth.middleware.js";
import { createReview } from "../controllers/review.controller.js";

const router = express.Router();

// Public: tracking number se limited info (QR receipt page)
router.get("/track/:trackingNumber", trackBooking);

// Sirf customer booking bana sakta hai
router.post("/", verifyToken, customerOnly, createBooking);
// Booked slot khulne par notification (slot clash ke 409 ke baad)
router.post("/waitlist", verifyToken, customerOnly, joinSlotWaitlist);

// Teeno roles; controller role ke hisaab se scope aur ownership check karta hai
router.get("/", verifyToken, listBookings);
router.get("/:id", verifyToken, getBooking);
router.get("/:id/history", verifyToken, getBookingHistory);
router.patch("/:id/status", verifyToken, updateBookingStatus);
router.post("/:id/review", verifyToken, customerOnly, createReview);

// History edit/delete ka koi route nahi hai (by design)

export default router;
