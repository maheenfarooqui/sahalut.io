import { env } from "./config/env.js"; // sabse pehle (dotenv load)
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import passport from "./config/passport.js";
import connectDb from "./db/db.js";
import { notFound, errorHandler } from "./middlewares/error.middleware.js";

import authRoute from "./routes/auth.route.js";
import postRoute from "./routes/post.route.js";
import productRoute from "./routes/product.route.js";
import cartRoute from "./routes/cart.route.js";
import orderRoute from "./routes/order.route.js";
import contactRoute from "./routes/contact.route.js";
import chatRoute from "./routes/chat.route.js";
import providerRoute from "./routes/provider.route.js";
import bookingRoute from "./routes/booking.route.js";
import notificationRoute from "./routes/notification.route.js";
import walletRoute from "./routes/wallet.route.js";
import paymentRoute from "./routes/payment.route.js";
import adminRoute from "./routes/admin.route.js";
import "./services/eventHandlers.js"; // events -> notifications + sockets
import "./services/refund.listener.js"; // cancelled + paid -> auto refund

const app = express();

app.set("trust proxy", 1); // Vercel/Render proxy ke peeche secure cookie ke liye

app.use(
  cors({
    origin(origin, cb) {
      // origin undefined = Postman / server-to-server
      if (!origin || env.clientUrls.includes(origin)) return cb(null, true);
      cb(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(passport.initialize());

app.get("/", (req, res) => res.json({ ok: true, message: "API is running" }));
app.get("/api/health", (req, res) => res.json({ ok: true }));

// Har request se pehle DB connected hona chahiye (serverless mein zaroori)
app.use(async (req, res, next) => {
  try {
    await connectDb();
    next();
  } catch (err) {
    next(err);
  }
});

app.use("/api/users", authRoute);
app.use("/api/posts", postRoute);
app.use("/api/products", productRoute);
app.use("/api/cart", cartRoute);
app.use("/api/orders", orderRoute);
app.use("/api/contact", contactRoute);
app.use("/api/chat", chatRoute);
app.use("/api/providers", providerRoute);
app.use("/api/bookings", bookingRoute);
app.use("/api/notifications", notificationRoute);
app.use("/api/wallet", walletRoute);
app.use("/api/payments", paymentRoute);
app.use("/api/admin", adminRoute);

app.use(notFound);
app.use(errorHandler);

export default app;
