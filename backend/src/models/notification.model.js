import mongoose from "mongoose";

// Har notification MongoDB mein save hoti hai (offline user baad mein dekh sake).
// Socket sirf "live" delivery hai; source of truth yeh collection hai.
const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    type: {
      type: String,
      enum: ["booking_created", "booking_status", "payment", "refund", "provider_review", "review", "system"],
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    data: {
      bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
      trackingNumber: String,
      status: String,
    },
    read: { type: Boolean, default: false },
    readAt: Date,
  },
  { timestamps: true }
);

// Unread count aur list dono ke liye
notificationSchema.index({ user: 1, read: 1, createdAt: -1 });

const notificationModel =
  mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
export default notificationModel;
