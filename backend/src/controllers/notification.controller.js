import mongoose from "mongoose";
import notificationModel from "../models/notification.model.js";
import { unreadCount, pushUnreadCount } from "../services/notification.service.js";

// Har query mein user: req.user.id, isliye koi doosre ki notification nahi dekh/badal sakta

// GET /api/notifications?unread=true&page=1&limit=20
export async function listNotifications(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const filter = { user: req.user.id };
  if (req.query.unread === "true") filter.read = false;

  const [notifications, total, unread] = await Promise.all([
    notificationModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    notificationModel.countDocuments(filter),
    unreadCount(req.user.id),
  ]);
  res.json({ notifications, total, unreadCount: unread, page, pages: Math.ceil(total / limit) });
}

// GET /api/notifications/unread-count
export async function getUnreadCount(req, res) {
  res.json({ unreadCount: await unreadCount(req.user.id) });
}

// PATCH /api/notifications/:id/read
export async function markRead(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ID" });
  const notification = await notificationModel.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id },
    { $set: { read: true, readAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!notification) return res.status(404).json({ message: "Notification not found" });
  await pushUnreadCount(req.user.id); // user ke doosre tabs/devices bhi update hon
  res.json({ notification, unreadCount: await unreadCount(req.user.id) });
}

// PATCH /api/notifications/read-all
export async function markAllRead(req, res) {
  const r = await notificationModel.updateMany(
    { user: req.user.id, read: false },
    { $set: { read: true, readAt: new Date() } }
  );
  await pushUnreadCount(req.user.id);
  res.json({ message: "All notifications marked as read", updated: r.modifiedCount, unreadCount: 0 });
}
