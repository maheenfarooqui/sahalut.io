import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    image: { type: String, required: true, trim: true },
    imageId: { type: String, default: "" }, // ImageKit fileId (delete/replace ke liye)
    weight: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: { validator: Number.isInteger, message: "Stock must be a whole number" },
    },
  },
  { timestamps: true }
);

productSchema.index({ name: "text", description: "text" });

const Product = mongoose.models.Product || mongoose.model("Product", productSchema);
export default Product;
