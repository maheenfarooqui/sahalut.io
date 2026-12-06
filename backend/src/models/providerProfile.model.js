import mongoose from "mongoose";
import {
  SERVICE_CODES,
  SERVICE_CATEGORIES,
  PROVIDER_STATUS,
  DOCUMENT_TYPES,
  getService,
} from "../config/catalog.js";

const documentSchema = new mongoose.Schema(
  {
    type: { type: String, enum: Object.keys(DOCUMENT_TYPES), required: true },
    url: { type: String, required: true },
    fileId: { type: String, required: true }, // storage se delete karne ke liye
    originalName: String,
    mimeType: String,
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

// Har verify/reject/re-apply ka record. Sirf push hota hai, kabhi edit nahi (audit trail).
const reviewEventSchema = new mongoose.Schema(
  {
    status: { type: String, enum: Object.values(PROVIDER_STATUS), required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    reason: { type: String, default: "" },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const providerProfileSchema = new mongoose.Schema(
  {
    // Ek provider user ka ek hi profile
    user: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, unique: true },
    businessName: { type: String, required: true, trim: true, maxlength: 100 },
    bio: { type: String, trim: true, maxlength: 1000, default: "" },
    // Kaun si services deta hai (data pack codes: S001...)
    services: {
      type: [{ type: String, enum: SERVICE_CODES }],
      validate: { validator: (v) => v.length > 0, message: "At least one service is required" },
    },
    // services se khud banti hai (Home Services, Health...), filter ke liye
    categories: { type: [{ type: String, enum: SERVICE_CATEGORIES }], default: [] },
    externalId: { type: String, unique: true, sparse: true }, // data pack provider_id (P0001)
    areas: { type: [{ type: String, trim: true }], default: [] }, // jin areas mein service dete hain
    experienceYears: { type: Number, min: 0, max: 60, default: 0 },
    hourlyRate: { type: Number, min: 0, default: 0 }, // PKR

    documents: { type: [documentSchema], default: [] },

    status: {
      type: String,
      enum: Object.values(PROVIDER_STATUS),
      default: PROVIDER_STATUS.PENDING,
      index: true,
    },
    rejectionReason: { type: String, default: "" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "user" },
    reviewedAt: Date,
    reviewHistory: { type: [reviewEventSchema], default: [] },

    // Reviews feature (stretch) ke liye pehle se jagah
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        delete ret.__v;
        delete ret.id;
        return ret;
      },
    },
  }
);

// Customers ko "Verified" badge isi se dikhta hai
providerProfileSchema.virtual("isVerified").get(function () {
  return this.status === PROVIDER_STATUS.VERIFIED;
});

providerProfileSchema.pre("validate", function () {
  if (this.isModified("services")) {
    this.categories = [...new Set(this.services.map((c) => getService(c)?.category).filter(Boolean))];
  }
});

// MongoDB do array fields ka ek compound index nahi banata, isliye alag alag
providerProfileSchema.index({ status: 1, services: 1 });
providerProfileSchema.index({ status: 1, categories: 1 });
providerProfileSchema.index({ status: 1, areas: 1 });

const providerProfileModel =
  mongoose.models.ProviderProfile || mongoose.model("ProviderProfile", providerProfileSchema);
export default providerProfileModel;
