import mongoose from "mongoose";

// Provider ka calendar: kis din kaun se slots khule hain
const availabilitySchema = new mongoose.Schema(
  {
    providerProfile: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderProfile", required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // Karachi date
    slots: { type: [{ type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/ }], default: [] },
  },
  { timestamps: true }
);
availabilitySchema.index({ providerProfile: 1, date: 1 }, { unique: true });

const availabilityModel = mongoose.models.Availability || mongoose.model("Availability", availabilitySchema);
export default availabilityModel;
