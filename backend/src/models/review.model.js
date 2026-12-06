import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true, unique: true }, // ek booking = ek review
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    providerProfile: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderProfile", required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 500, default: "" },
    legacyId: { type: String, unique: true, sparse: true },
  },
  { timestamps: true }
);

const reviewModel = mongoose.models.Review || mongoose.model("Review", reviewSchema);
export default reviewModel;
