import mongoose from "mongoose";
import { env } from "../config/env.js";

// Serverless (Vercel) mein connection reuse hona chahiye, warna har request par naya connection banta hai.
const cache = (globalThis.__mongooseCache ||= { conn: null, promise: null });

export default async function connectDb() {
  if (cache.conn) return cache.conn;

  if (!env.mongoUri) {
    throw new Error("MONGO_URI is missing. .env file mein set karo.");
  }

  cache.promise ||= mongoose
    .connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 })
    .then((m) => {
      console.log(`MongoDB connected -> database: "${m.connection.name}"`);
      return m;
    });

  try {
    cache.conn = await cache.promise;
  } catch (err) {
    cache.promise = null; // agli request par dobara try ho
    throw err;
  }
  return cache.conn;
}
