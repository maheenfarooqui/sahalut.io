import { Server } from "socket.io";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { resolveUser } from "../middlewares/auth.middleware.js";
import bookingModel from "../models/booking.model.js";
import { ROLES } from "../config/roles.js";
import { setIO, rooms } from "./io.js";
import { unreadCount } from "../services/notification.service.js";

function tokenFromHandshake(handshake) {
  if (handshake.auth?.token) return handshake.auth.token;
  const header = handshake.headers?.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  // Browser cookie (same-site frontend)
  const cookie = handshake.headers?.cookie || "";
  const match = cookie.match(/(?:^|;\s*)token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: (origin, cb) => cb(null, env.isAllowedOrigin(origin)), credentials: true },
  });

  // JWT auth: bina valid token ke connection hi reject (client ko "connect_error" milta hai)
  io.use(async (socket, next) => {
    const token = tokenFromHandshake(socket.handshake);
    if (!token) return next(new Error("Unauthorized: token missing"));
    try {
      const user = await resolveUser(token); // DB se: blocked user reject
      if (!user) return next(new Error("Unauthorized: account not found or blocked"));
      socket.data.user = user;
      next();
    } catch {
      next(new Error("Unauthorized: invalid or expired token"));
    }
  });

  io.on("connection", async (socket) => {
    const { user } = socket.data;
    // Har user apne personal room aur role room mein (server khud join karata hai, client nahi chun sakta)
    socket.join(rooms.user(user.id));
    socket.join(rooms.role(user.role));

    socket.emit("connected", { user, unreadCount: await unreadCount(user.id) });

    // Kisi booking ki live tracking: sirf owner (customer/provider) ya admin join kar sakta hai
    socket.on("booking:subscribe", async ({ bookingId } = {}, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      if (!mongoose.isValidObjectId(bookingId)) return reply({ ok: false, message: "Invalid bookingId" });
      const booking = await bookingModel.findById(bookingId).select("customer provider status trackingNumber");
      if (!booking) return reply({ ok: false, message: "Booking not found" });
      const allowed =
        user.role === ROLES.ADMIN ||
        String(booking.customer) === user.id ||
        String(booking.provider) === user.id;
      if (!allowed) return reply({ ok: false, message: "Forbidden" });
      socket.join(rooms.booking(bookingId));
      reply({ ok: true, status: booking.status, trackingNumber: booking.trackingNumber });
    });

    socket.on("booking:unsubscribe", ({ bookingId } = {}, ack) => {
      socket.leave(rooms.booking(bookingId));
      if (typeof ack === "function") ack({ ok: true });
    });
  });

  setIO(io);
  console.log("Socket.IO ready");
  return io;
}
