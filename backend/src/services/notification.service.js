import notificationModel from "../models/notification.model.js";
import { emitTo, rooms } from "../socket/io.js";

export async function unreadCount(userId) {
  return notificationModel.countDocuments({ user: userId, read: false });
}

// Notification save karo + agar user online hai to socket se foran bhejo (unread count ke saath)
export async function notify(userId, { type, title, message, data = {} }) {
  if (!userId) return null;
  const notification = await notificationModel.create({ user: userId, type, title, message, data });
  const count = await unreadCount(userId);
  emitTo(rooms.user(userId), "notification:new", { notification, unreadCount: count });
  return notification;
}

export async function pushUnreadCount(userId) {
  emitTo(rooms.user(userId), "notification:count", { unreadCount: await unreadCount(userId) });
}
