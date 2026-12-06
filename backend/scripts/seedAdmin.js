// Usage: npm run seed:admin   (.env mein ADMIN_USERNAME / ADMIN_EMAIL / ADMIN_PASSWORD set karo)
import "../src/config/env.js";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import connectDb from "../src/db/db.js";
import userModel from "../src/models/user.model.js";

const username = process.env.ADMIN_USERNAME || "admin";
const email = (process.env.ADMIN_EMAIL || "").toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!email || !password) {
  console.error("ADMIN_EMAIL aur ADMIN_PASSWORD .env mein set karo");
  process.exit(1);
}

await connectDb();

const hash = await bcrypt.hash(password, 12);
const user = await userModel.findOneAndUpdate(
  { email },
  { $set: { username, password: hash, role: "admin" } },
  { upsert: true, new: true, setDefaultsOnInsert: true }
);

console.log(`Admin ready: ${user.email} (role: ${user.role})`);
await mongoose.disconnect();
