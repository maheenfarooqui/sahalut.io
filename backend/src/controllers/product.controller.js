import mongoose from "mongoose";
import productModel from "../models/product.model.js";
import { uploadFile, deleteFile } from "../services/storage.service.js";

const slugify = (s) =>
  String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export async function fetchProduct(req, res) {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 100, 1), 100);
  const q = String(req.query.q || "").trim();

  const filter = q ? { name: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } } : {};

  const [products, total] = await Promise.all([
    productModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    productModel.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    count: products.length,
    total,
    page,
    pages: Math.ceil(total / limit) || 1,
    products,
  });
}

export async function fetchSingleProduct(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid product ID" });
  }

  const product = await productModel.findById(id);
  if (!product) return res.status(404).json({ message: "Product not found" });

  res.status(200).json({ message: "Product fetched successfully", product });
}

export async function addProduct(req, res) {
  if (!req.file) return res.status(400).json({ message: "Image is required" });

  const { name, price, weight, description, stock } = req.body;
  const slug = slugify(req.body.slug || name || "");

  if (!name || !slug || !weight || !description || price === undefined || price === "" || stock === undefined || stock === "") {
    return res.status(400).json({ message: "All product fields are required" });
  }

  const parsedPrice = Number(price);
  const parsedStock = Number(stock);
  if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    return res.status(400).json({ message: "Price must be a valid non-negative number" });
  }
  if (!Number.isInteger(parsedStock) || parsedStock < 0) {
    return res.status(400).json({ message: "Stock must be a non-negative integer" });
  }

  if (await productModel.findOne({ slug })) {
    return res.status(409).json({ message: "A product with this slug already exists" });
  }

  const uploaded = await uploadFile(req.file.buffer, req.file.originalname, "products");

  try {
    const product = await productModel.create({
      name, slug, price: parsedPrice, weight, description, stock: parsedStock,
      image: uploaded.url,
      imageId: uploaded.fileId,
    });
    res.status(201).json({ message: "Product added successfully", product });
  } catch (err) {
    await deleteFile(uploaded.fileId); // DB fail hua to ImageKit par faltu image na rahe
    throw err;
  }
}

export async function updateProduct(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid product ID" });
  }

  const product = await productModel.findById(id);
  if (!product) return res.status(404).json({ message: "Product not found" });

  const { name, slug, price, weight, description, stock } = req.body;

  if (price !== undefined) {
    const n = Number(price);
    if (price === "" || !Number.isFinite(n) || n < 0) {
      return res.status(400).json({ message: "Price must be a valid non-negative number" });
    }
    product.price = n;
  }

  if (stock !== undefined) {
    const n = Number(stock);
    if (stock === "" || !Number.isInteger(n) || n < 0) {
      return res.status(400).json({ message: "Stock must be a non-negative integer" });
    }
    product.stock = n;
  }

  if (slug !== undefined) {
    const newSlug = slugify(slug);
    if (newSlug && newSlug !== product.slug) {
      if (await productModel.findOne({ slug: newSlug })) {
        return res.status(409).json({ message: "A product with this slug already exists" });
      }
      product.slug = newSlug;
    }
  }

  if (name !== undefined) product.name = name;
  if (weight !== undefined) product.weight = weight;
  if (description !== undefined) product.description = description;

  let oldImageId = null;
  if (req.file) {
    const uploaded = await uploadFile(req.file.buffer, req.file.originalname, "products");
    oldImageId = product.imageId;
    product.image = uploaded.url;
    product.imageId = uploaded.fileId;
  }

  await product.save();
  if (oldImageId) await deleteFile(oldImageId);

  res.status(200).json({ message: "Product updated successfully", product });
}

export async function deleteProduct(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid product ID" });
  }

  const product = await productModel.findByIdAndDelete(id);
  if (!product) return res.status(404).json({ message: "Product not found" });

  await deleteFile(product.imageId);
  res.status(200).json({ message: "Product deleted successfully", product });
}
