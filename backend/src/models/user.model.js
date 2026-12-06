import mongoose from "mongoose";
import { ALL_ROLES, ROLES, normalizeRole } from "../config/roles.js";

const cartItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    quantity: { type: Number, required: true, min: 1, default: 1 },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    username: { type: String, unique: true, required: true, trim: true },
    email: { type: String, unique: true, required: true, lowercase: true, trim: true },
    // Google se aane wale users ka password nahi hota
    password: {
      type: String,
      select: false,
      required: function () {
        return !this.googleId;
      },
    },
    googleId: { type: String, unique: true, sparse: true },
    avatar: { type: String, default: "" },
    // Sahulat roles: customer (booking karta hai), provider (service deta hai), admin (marketplace chalata hai)
    role: { type: String, enum: ALL_ROLES, default: ROLES.CUSTOMER, index: true },
    fullName: { type: String, trim: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    area: { type: String, trim: true, default: "" }, // admin dashboard mein area-wise filter ke liye
    // Admin kisi account ko block kar sake. Blocked user ka purana token bhi kaam nahi karega.
    isActive: { type: Boolean, default: true },
    externalId: { type: String, unique: true, sparse: true }, // data pack id (C00001 / P0001)
    cart: { type: [cartItemSchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Purane documents (role: "user") ko save se pehle customer bana do, warna enum validation fail hogi
userSchema.pre("validate", function () {
  if (this.role) this.role = normalizeRole(this.role);
});

const userModel = mongoose.models.user || mongoose.model("user", userSchema);
export default userModel;
